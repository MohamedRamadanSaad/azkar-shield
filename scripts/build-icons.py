#!/usr/bin/env python3
"""
App icon: an emerald shield with a gold rim line and a gold crescent on ivory.
The app's sapphire sits inside the crescent, and a road of light rises from it
to a star at the top of the shield (the way to the heavens).

Writes the SVG sources to assets/icon-source/ and renders every PNG the app
uses (needs `rsvg-convert`):
  assets/icon.png                      1024  full icon (iOS, store)
  assets/android-icon-foreground.png   1024  adaptive foreground, inside the safe zone
  assets/android-icon-background.png   1024  adaptive background
  assets/android-icon-monochrome.png   1024  Android 13 themed icon
  assets/splash-icon.png               1024  splash (transparent)
  assets/notification-icon.png           96  status-bar icon (white on transparent)
  assets/favicon.png                     48  web

Run:  python3 scripts/build-icons.py
"""
import math
import os
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'assets')
SRC = os.path.join(ASSETS, 'icon-source')

# Everything is drawn in a 512 x 512 box and rendered at 1024.
BOX = 512
SHIELD_CENTRE = (256, 260)  # middle of the shield's bounding box

# Same sapphire as the app (src/data/icons.ts), viewBox 0 0 24 24.
GEM_OUTLINE = 'M12 21 3 8.5 7 3h10l4 5.5z'
GEM_FACETS = (
    ('7,3 8.5,3 12,8.5 3,8.5', '#A9CDFF'),      # crown, left
    ('8.5,3 15.5,3 12,8.5', '#D3E5FF'),         # crown, table
    ('15.5,3 17,3 21,8.5 12,8.5', '#6FA8FF'),   # crown, right
    ('3,8.5 7.5,8.5 12,21', '#4A8DFF'),         # pavilion, left
    ('7.5,8.5 16.5,8.5 12,21', '#2468EC'),      # pavilion, middle
    ('16.5,8.5 21,8.5 12,21', '#0F47BF'),       # pavilion, right
)
GEM_EDGE = '#EAF3FF'
GEM_GLOW = '#9CC6FF'

IVORY = {'top': '#FFFDF7', 'bottom': '#F1E9D6'}
EMERALD = {'left_top': '#20B586', 'left_bottom': '#0E7C5B', 'right_top': '#129169', 'right_bottom': '#075640'}
GOLD = {'light': '#FBE9B0', 'base': '#E8BE5A', 'deep': '#B8842A'}
ROAD = {'near': '#F6DC93', 'mid': '#FFF1C4', 'far': '#FFFFFF', 'line': '#0C7556'}
STAR = '#FFF6D8'

# Layout (box units).
# Crescent and gem enlarged (Mohamed, 15 Dec, design ب): the gem was too small to see on the phone.
CRESCENT = {'cx': 250, 'cy': 279, 'outer': 94, 'inner': 78, 'offset': 31, 'tilt': 30}
GEM_WIDTH = 78
GEM_SHIFT = (4, -2)        # from the middle of the crescent's hollow
STAR_AT = (256, 131)
ROAD_WIDTH = (44, 2.6)     # at the gem, at the star
ROAD_BEND = (14, -30)


def fmt(v: float) -> str:
    return ('%.1f' % v).rstrip('0').rstrip('.')


def shield(scale: float = 1.0, right_half: bool = False) -> str:
    """The shield outline, scaled about (256, 262); or only its right half (the darker facet)."""
    def p(x: float, y: float) -> str:
        return f'{fmt((x - 256) * scale + 256)} {fmt((y - 262) * scale + 262)}'
    right = (f'M{p(256, 84)} C{p(296, 108)} {p(346, 128)} {p(394, 130)} L{p(394, 252)} '
             f'C{p(394, 344)} {p(338, 402)} {p(256, 436)} ')
    if right_half:
        return right + 'Z'
    return (right + f'C{p(174, 402)} {p(118, 344)} {p(118, 252)} L{p(118, 130)} '
            f'C{p(166, 128)} {p(216, 108)} {p(256, 84)} Z')


def crescent_geometry():
    """The crescent path, and the middle of its hollow (where the sapphire sits)."""
    c = CRESCENT
    th = math.radians(c['tilt'])
    ux, uy = math.cos(th), -math.sin(th)          # the way the crescent opens
    R, r, d = c['outer'], c['inner'], c['offset']
    ix, iy = c['cx'] + d * ux, c['cy'] + d * uy   # centre of the inner circle
    a = (R * R - r * r + d * d) / (2 * d)
    h = math.sqrt(R * R - a * a)
    px, py = c['cx'] + a * ux, c['cy'] + a * uy
    x1, y1 = px - h * uy, py + h * ux             # the two horn tips
    x2, y2 = px + h * uy, py - h * ux
    path = (f'M{fmt(x1)} {fmt(y1)} A{R} {R} 0 1 1 {fmt(x2)} {fmt(y2)} '
            f'A{r} {r} 0 {1 if d < a else 0} 0 {fmt(x1)} {fmt(y1)} Z')
    inner_edge = (ix - r * ux, iy - r * uy)
    mouth = (c['cx'] + R * ux, c['cy'] + R * uy)
    hollow = ((inner_edge[0] + mouth[0]) / 2, (inner_edge[1] + mouth[1]) / 2)
    return path, hollow


def bezier(p0, p1, p2, p3, t):
    mt = 1 - t
    x = mt ** 3 * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t ** 3 * p3[0]
    y = mt ** 3 * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t ** 3 * p3[1]
    dx = 3 * mt * mt * (p1[0] - p0[0]) + 6 * mt * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0])
    dy = 3 * mt * mt * (p1[1] - p0[1]) + 6 * mt * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1])
    return x, y, dx, dy


def road_width(t: float, widths=ROAD_WIDTH) -> float:
    near, far = widths
    return far + (near - far) * (1 - t) ** 1.1


def road_band(ctrl, widths=ROAD_WIDTH, steps: int = 48) -> str:
    """A band along the curve that narrows with distance, like a road seen in perspective."""
    left, right = [], []
    for i in range(steps + 1):
        t = i / steps
        x, y, dx, dy = bezier(*ctrl, t)
        length = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / length, dx / length
        half = road_width(t, widths) / 2
        left.append((x + nx * half, y + ny * half))
        right.append((x - nx * half, y - ny * half))
    return 'M' + ' L'.join(f'{fmt(x)} {fmt(y)}' for x, y in left + right[::-1]) + ' Z'


def road_dashes(ctrl) -> str:
    """The centre line: dashes that get shorter and thinner with distance."""
    near = ROAD_WIDTH[0]
    out, seg = '', []
    travelled, want, drawing = 0.0, near * 0.75, False
    last = bezier(*ctrl, 0)
    for i in range(1, 401):
        t = i / 400
        x, y, _, _ = point = bezier(*ctrl, t)
        travelled += math.hypot(x - last[0], y - last[1])
        last = point
        w = road_width(t)
        if drawing:
            seg.append((x, y, w))
        if travelled >= want:
            if drawing and len(seg) > 1:
                mid = seg[len(seg) // 2][2]
                out += ('<path d="M' + ' L'.join(f'{fmt(a)} {fmt(b)}' for a, b, _ in seg) + '" fill="none" '
                        f'stroke="{ROAD["line"]}" stroke-opacity="0.75" stroke-width="{fmt(max(0.9, mid * 0.13))}" '
                        'stroke-linecap="round"/>')
            drawing = not drawing
            seg = []
            travelled = 0.0
            want = max(2.5, near * (0.42 if drawing else 0.36) * (w / near) ** 1.15)
    return out


def sparkle(cx: float, cy: float, radius: float) -> str:
    """A four-point star with concave sides."""
    return (f'M{fmt(cx)} {fmt(cy - radius)} Q{fmt(cx)} {fmt(cy)} {fmt(cx + radius)} {fmt(cy)} '
            f'Q{fmt(cx)} {fmt(cy)} {fmt(cx)} {fmt(cy + radius)} Q{fmt(cx)} {fmt(cy)} {fmt(cx - radius)} {fmt(cy)} '
            f'Q{fmt(cx)} {fmt(cy)} {fmt(cx)} {fmt(cy - radius)} Z')


CRESCENT_PATH, HOLLOW = crescent_geometry()
GEM_AT = (HOLLOW[0] + GEM_SHIFT[0], HOLLOW[1] + GEM_SHIFT[1])
GEM_SCALE = GEM_WIDTH / 18.0
GEM_TOP = GEM_AT[1] - 9 * GEM_SCALE   # the gem's table
_span = GEM_TOP - STAR_AT[1]
_start = (GEM_AT[0], GEM_AT[1] - GEM_WIDTH * 0.12)   # the road starts behind the gem
ROAD_CURVE = (
    _start,
    (_start[0] + ROAD_BEND[0], GEM_TOP - _span * 0.40),
    (STAR_AT[0] - ROAD_BEND[1], STAR_AT[1] + _span * 0.34),
    (STAR_AT[0], STAR_AT[1] + 3),
)
GEM_TRANSFORM = f'translate({fmt(GEM_AT[0])} {fmt(GEM_AT[1])}) scale({GEM_SCALE:.4f}) translate(-12 -12)'

DEFS = f'''
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="{IVORY['top']}"/><stop offset="1" stop-color="{IVORY['bottom']}"/>
    </linearGradient>
    <linearGradient id="gold" x1="0.1" y1="0" x2="0.9" y2="1">
      <stop offset="0" stop-color="{GOLD['light']}"/><stop offset="0.45" stop-color="{GOLD['base']}"/><stop offset="1" stop-color="{GOLD['deep']}"/>
    </linearGradient>
    <linearGradient id="left" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="{EMERALD['left_top']}"/><stop offset="1" stop-color="{EMERALD['left_bottom']}"/>
    </linearGradient>
    <linearGradient id="right" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="{EMERALD['right_top']}"/><stop offset="1" stop-color="{EMERALD['right_bottom']}"/>
    </linearGradient>
    <linearGradient id="road" gradientUnits="userSpaceOnUse" x1="0" y1="{fmt(GEM_TOP)}" x2="0" y2="{fmt(STAR_AT[1])}">
      <stop offset="0" stop-color="{ROAD['near']}"/><stop offset="0.5" stop-color="{ROAD['mid']}"/><stop offset="1" stop-color="{ROAD['far']}"/>
    </linearGradient>
    <radialGradient id="starglow" gradientUnits="userSpaceOnUse" cx="{fmt(STAR_AT[0])}" cy="{fmt(STAR_AT[1])}" r="46">
      <stop offset="0" stop-color="{STAR}" stop-opacity="0.5"/><stop offset="1" stop-color="{STAR}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="gemglow" gradientUnits="userSpaceOnUse" cx="{fmt(GEM_AT[0])}" cy="{fmt(GEM_AT[1])}" r="{fmt(GEM_WIDTH * 0.95)}">
      <stop offset="0" stop-color="{GEM_GLOW}" stop-opacity="0.55"/><stop offset="1" stop-color="{GEM_GLOW}" stop-opacity="0"/>
    </radialGradient>
    <filter id="shieldshadow" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#3B3210" flood-opacity="0.28"/>
    </filter>
    <filter id="crescentshadow" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#04382A" flood-opacity="0.45"/>
    </filter>
    <filter id="gemshadow" x="-50%" y="-50%" width="200%" height="200%">
      <feDropShadow dx="0" dy="2" stdDeviation="3.2" flood-color="#082B63" flood-opacity="0.6"/>
    </filter>
    <filter id="soft" x="-80%" y="-30%" width="260%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
  </defs>'''


def placed(body: str, scale: float) -> str:
    """Scale the emblem about the shield's centre and put that centre in the middle of the box."""
    if scale == 1.0:
        return body
    cx, cy = SHIELD_CENTRE
    return f'<g transform="translate({BOX / 2:g} {BOX / 2:g}) scale({scale}) translate({-cx} {-cy})">{body}</g>'


def emblem(scale: float = 1.0) -> str:
    """Shield, rim line, crescent, road, stars and sapphire."""
    band = road_band(ROAD_CURVE)
    sx, sy = STAR_AT
    gem = ''.join(f'<polygon points="{pts}" fill="{fill}"/>' for pts, fill in GEM_FACETS)
    body = f'''
    <g filter="url(#shieldshadow)"><path d="{shield()}" fill="url(#left)" stroke="url(#left)" stroke-width="10" stroke-linejoin="round"/></g>
    <path d="{shield(right_half=True)}" fill="url(#right)" stroke="url(#right)" stroke-width="10" stroke-linejoin="round"/>
    <path d="{shield(0.87)}" fill="none" stroke="url(#gold)" stroke-width="5" stroke-linejoin="round"/>
    <g filter="url(#crescentshadow)"><path d="{CRESCENT_PATH}" fill="url(#gold)"/></g>
    <path d="{band}" fill="#FFFFFF" fill-opacity="0.5" filter="url(#soft)"/>
    <path d="{band}" fill="url(#road)"/>
    {road_dashes(ROAD_CURVE)}
    <circle cx="{sx}" cy="{sy}" r="46" fill="url(#starglow)"/>
    <path d="{sparkle(sx, sy - 2, 12)}" fill="{STAR}"/>
    <path d="{sparkle(sx - 44, sy + 22, 7)}" fill="{STAR}" fill-opacity="0.85"/>
    <path d="{sparkle(sx + 46, sy + 16, 6)}" fill="{STAR}" fill-opacity="0.75"/>
    <circle cx="{fmt(GEM_AT[0])}" cy="{fmt(GEM_AT[1])}" r="{fmt(GEM_WIDTH * 0.95)}" fill="url(#gemglow)"/>
    <g filter="url(#gemshadow)"><g transform="{GEM_TRANSFORM}">{gem}
      <path d="{GEM_OUTLINE}" fill="none" stroke="{GEM_EDGE}" stroke-width="0.55" stroke-linejoin="round"/>
      <path d="M3 8.5h18" fill="none" stroke="{GEM_EDGE}" stroke-opacity="0.7" stroke-width="0.38"/>
    </g></g>'''
    return placed(body, scale)


# Without the road the crescent sits a little low, so the one-colour icons lift it to the middle.
PLAIN_SHIFT = 'translate(4 -17)'


def mono_emblem(scale: float) -> str:
    """Themed icon: the shield as a ring, with the crescent and the sapphire inside."""
    body = f'''
    <path d="{shield(0.955)}" fill="none" stroke="#FFFFFF" stroke-width="20" stroke-linejoin="round"/>
    <g transform="{PLAIN_SHIFT}">
      <path d="{CRESCENT_PATH}" fill="#FFFFFF"/>
      <g transform="{GEM_TRANSFORM}"><path d="{GEM_OUTLINE}" fill="#FFFFFF"/></g>
    </g>'''
    return placed(body, scale)


def status_emblem(scale: float) -> str:
    """Status-bar icon: a solid shield with the crescent and the sapphire cut out (Android draws it white)."""
    body = f'''
    <path d="{shield()}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="10" stroke-linejoin="round"/>
    <g transform="{PLAIN_SHIFT}">
      <path d="{CRESCENT_PATH}" fill="#000000"/>
      <g transform="{GEM_TRANSFORM}"><path d="{GEM_OUTLINE}" fill="#000000"/></g>
    </g>'''
    return placed(body, scale)


def svg(body: str, background: bool) -> str:
    bg = f'<rect width="{BOX}" height="{BOX}" fill="url(#bg)"/>' if background else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 {BOX} {BOX}">'
            f'{DEFS}\n  {bg}{body}\n</svg>\n')


def mask_svg(body: str) -> str:
    # Black cut-out becomes transparent: draw white on black, then use the luminance as alpha.
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 {BOX} {BOX}">'
            f'<defs><mask id="m"><rect width="{BOX}" height="{BOX}" fill="#000"/>{body}</mask></defs>'
            f'<rect width="{BOX}" height="{BOX}" fill="#FFFFFF" mask="url(#m)"/></svg>\n')


# The launcher shows the middle 72 of the 108 dp layers and only promises the middle 66. The shield
# was drawn at 0.7 and looked small beside other apps (Mohamed, 15 Dec); at 0.85 it fills the icon,
# its sides inside the safe circle and only its top corners reaching toward the edge of the circle.
FILES = {
    'icon': (svg(emblem(), True), 1024),
    'android-icon-foreground': (svg(emblem(0.85), False), 1024),
    'android-icon-background': (svg('', True), 1024),
    'android-icon-monochrome': (mask_svg(mono_emblem(0.85)), 1024),
    'splash-icon': (svg(emblem(0.94), False), 1024),
    'notification-icon': (mask_svg(status_emblem(1.36)), 96),
    'favicon': (svg(emblem(1.12), True), 48),
}


def main() -> None:
    os.makedirs(SRC, exist_ok=True)
    for name, (content, size) in FILES.items():
        src = os.path.join(SRC, f'{name}.svg')
        with open(src, 'w', encoding='utf-8') as f:
            f.write(content)
        out = os.path.join(ASSETS, f'{name}.png')
        subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size), '-o', out, src], check=True)
        print(f'{out} ({size}px)')


if __name__ == '__main__':
    main()
