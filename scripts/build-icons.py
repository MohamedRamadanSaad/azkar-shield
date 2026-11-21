#!/usr/bin/env python3
"""
App icon: a golden shield with a glowing blue sapphire inside.

Writes the SVG sources to assets/icon-source/ and renders every PNG the app
uses (needs `rsvg-convert`):
  assets/icon.png                      1024  full icon (iOS, store)
  assets/android-icon-foreground.png   1024  adaptive foreground, inside the safe zone
  assets/android-icon-background.png   1024  adaptive background
  assets/android-icon-monochrome.png   1024  Android 13 themed icon
  assets/splash-icon.png               1024  splash (transparent)
  assets/favicon.png                     48  web

Run:  python3 scripts/build-icons.py
"""
import os
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'assets')
SRC = os.path.join(ASSETS, 'icon-source')

# Same shapes as the app (src/widget/svg.ts, src/data/icons.ts).
SHIELD = 'M60 6 L108 22 V58 C108 92 86 116 60 128 C34 116 12 92 12 58 V22 Z'
GEM = 'M12 21 3 8.5 7 3h10l4 5.5z'
FACETS = 'M3 8.5h18M8.5 3 12 8.5 15.5 3M7.5 8.5 12 21l4.5-12.5'

GOLD = {'light': '#FBE7A6', 'base': '#E9C35A', 'deep': '#B9801A', 'edge': '#8A5A0C'}
BLUE = {'light': '#D6E8FF', 'base': '#2F7BFF', 'deep': '#0A3699', 'glow': '#5AA2FF'}
BG = {'top': '#0E8A63', 'bottom': '#053D2B'}

DEFS = f'''
  <defs>
    <radialGradient id="bg" cx="50%" cy="35%" r="75%">
      <stop offset="0" stop-color="{BG['top']}"/>
      <stop offset="1" stop-color="{BG['bottom']}"/>
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="{GOLD['light']}"/>
      <stop offset="0.45" stop-color="{GOLD['base']}"/>
      <stop offset="1" stop-color="{GOLD['deep']}"/>
    </linearGradient>
    <linearGradient id="inner" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#16244C"/>
      <stop offset="1" stop-color="#070F26"/>
    </linearGradient>
    <linearGradient id="gem" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="{BLUE['light']}"/>
      <stop offset="0.35" stop-color="{BLUE['base']}"/>
      <stop offset="1" stop-color="{BLUE['deep']}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="{BLUE['glow']}" stop-opacity="0.85"/>
      <stop offset="0.55" stop-color="{BLUE['glow']}" stop-opacity="0.25"/>
      <stop offset="1" stop-color="{BLUE['glow']}" stop-opacity="0"/>
    </radialGradient>
    <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity="0.35"/>
    </filter>
  </defs>'''


def emblem(scale: float, cy: float = 512) -> str:
    """Shield + sapphire, centred on (512, cy). Shield units: 96 x 122."""
    inner = 'translate(60 66) scale(0.8) translate(-60 -66)'
    gem = 'translate(60 64) scale(2.15) translate(-12 -12)'
    sparkle = 'M0 -5 L1.2 -1.2 L5 0 L1.2 1.2 L0 5 L-1.2 1.2 L-5 0 L-1.2 -1.2 Z'
    return f'''
  <g transform="translate(512 {cy}) scale({scale}) translate(-60 -67)">
    <path d="{SHIELD}" fill="url(#gold)" stroke="{GOLD['edge']}" stroke-width="1.6" stroke-linejoin="round" filter="url(#shadow)"/>
    <path d="{SHIELD}" fill="none" stroke="{GOLD['light']}" stroke-opacity="0.7" stroke-width="1" transform="translate(60 67) scale(0.93) translate(-60 -67)"/>
    <path d="{SHIELD}" fill="url(#inner)" stroke="{GOLD['deep']}" stroke-width="1.4" transform="{inner}"/>
    <circle cx="60" cy="64" r="34" fill="url(#glow)"/>
    <g transform="{gem}">
      <path d="{GEM}" fill="url(#gem)" stroke="{BLUE['light']}" stroke-width="0.7" stroke-linejoin="round"/>
      <path d="{FACETS}" fill="none" stroke="{BLUE['light']}" stroke-opacity="0.75" stroke-width="0.5" stroke-linejoin="round"/>
      <path d="M7 3h5l-3.5 5.5H3z" fill="#FFFFFF" fill-opacity="0.35"/>
    </g>
    <path d="{sparkle}" fill="#FFFFFF" transform="translate(76 46) scale(0.9)"/>
    <path d="{sparkle}" fill="#FFFFFF" fill-opacity="0.8" transform="translate(44 84) scale(0.55)"/>
  </g>'''


def mono_emblem(scale: float) -> str:
    """Single-colour silhouette for the Android themed icon."""
    gem = 'translate(60 64) scale(2.15) translate(-12 -12)'
    inner = 'translate(60 66) scale(0.8) translate(-60 -66)'
    return f'''
  <g transform="translate(512 512) scale({scale}) translate(-60 -67)" fill="#FFFFFF">
    <path d="{SHIELD}"/>
    <path d="{SHIELD}" fill="#000000" transform="{inner}"/>
    <g transform="{gem}"><path d="{GEM}"/></g>
  </g>'''


def svg(body: str, background: bool) -> str:
    bg = '<rect width="1024" height="1024" fill="url(#bg)"/>' if background else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">{DEFS}\n  {bg}{body}\n</svg>\n'


def mask_svg(body: str) -> str:
    # Black cut-out becomes transparent: render white-on-black then use luminance as alpha.
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs><mask id="m"><rect width="1024" height="1024" fill="#000"/>{body}</mask></defs><rect width="1024" height="1024" fill="#FFFFFF" mask="url(#m)"/></svg>\n'


FILES = {
    # Full icon: the shield fills ~76% of the height.
    'icon': (svg(emblem(6.4), True), 1024),
    # Adaptive foreground: keep the emblem inside the 66% safe circle.
    'android-icon-foreground': (svg(emblem(4.1), False), 1024),
    'android-icon-background': (svg('', True), 1024),
    'android-icon-monochrome': (mask_svg(mono_emblem(4.1)), 1024),
    'splash-icon': (svg(emblem(6.0), False), 1024),
    'favicon': (svg(emblem(7.2), True), 48),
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
