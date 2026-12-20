#!/usr/bin/env python3
"""
«أرقام الآيات أشكالها صغيرة أوي، كبّرهم درجتين وخليها بولد» (Mohamed, 20 Dec): proof, without a phone,
of how the native word view (modules/quran-text, QuranWordView.NumberSpan) draws an ayah number.

The Complex's font draws U+06DD and its digits as ONE glyph: the medallion (uni06DD) with the digits
(a000…a009) as components. The view draws it NUMBER_SCALE times the word's size, in the room of the sign
and one more no-break space (1595 + 450 = 1.282 × 1595 units), centred on the circle's centre; then the
same glyph again in Android's synthetic bold (Skia: the outline grows by size/64 on each side at 36 px and
more), clipped to the inside of the circle (a superellipse, DIGITS_* in QuranWordView.kt). So the digits
are bold and the circle keeps its regular rings (the bold fills them in: Quran review, 12 Dec).

Checks (the script fails on any of them), for every number of the mushaf (1 to 286):
  1. the glyph of «۝» + digits is the medallion with the digits as components, as the view assumes;
  2. the bold digits lie inside the clip (no digit half bold), and the bold rings reach into the clip by
     at most a hair (under 0.4% of the clip's area: a fraction of a pixel on a phone);
  3. the room: 1.282 × the glyph's advance is the glyph's advance + one no-break space.
And draws pages 1, 2, 3, 50, 582, 604 before and after, laid out as MushafPage lays them out (the widest
line sets the size; each number on a line adds one no-break space of width).

  python3 scripts/quran/ayah-number.py [out.png]
"""
import ctypes
import json
import re
import sqlite3
import sys
from pathlib import Path

import freetype
import numpy as np
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
FONT = ROOT / 'assets/fonts/KFGQPC-Hafs-V30.ttf'
DB = ROOT / 'assets/quran/quran.db'
VIEW = (ROOT / 'modules/quran-text/android/src/main/java/expo/modules/qurantext/QuranWordView.kt').read_text()
PAGES = [1, 2, 3, 50, 582, 604]
NBSP = '\u00A0'
SIGN = '\u06DD'
AR = '٠١٢٣٤٥٦٧٨٩'


def const(name):
    return float(re.search(rf'const val {name} = ([0-9.]+)', VIEW).group(1))


SCALE = const('NUMBER_SCALE')
CENTRE = const('NUMBER_CENTRE_EM')
CX, CY, RX, RY, P = (const(n) for n in ('DIGITS_CX', 'DIGITS_CY', 'DIGITS_RX', 'DIGITS_RY', 'DIGITS_P'))

TT = TTFont(FONT)
ORDER = TT.getGlyphOrder()
UPEM = TT['head'].unitsPerEm
HB = hb.Font(hb.Face(FONT.read_bytes()))
FT = freetype.Face(str(FONT))


def shape(text):
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(HB, buf, {})
    return [(i.codepoint, p.x_advance, p.x_offset, p.y_offset) for i, p in zip(buf.glyph_infos, buf.glyph_positions)]


def number(n):
    return SIGN + ''.join(AR[int(d)] for d in str(n))


def mask(gid, px, bold=False):
    """The glyph's coverage at px per em, its origin's column and row in the array."""
    FT.set_pixel_sizes(0, int(round(px)))
    FT.load_glyph(gid, freetype.FT_LOAD_NO_BITMAP | freetype.FT_LOAD_NO_HINTING)
    if bold:
        # Skia's synthetic bold at 36 px and more: a stroke of size/32 (half of it on each side).
        freetype.raw.FT_Outline_Embolden(ctypes.byref(FT.glyph.outline._FT_Outline), int(px / 32 * 64))
    FT.glyph.render(freetype.FT_RENDER_MODE_NORMAL)
    b = FT.glyph.bitmap
    a = np.array(b.buffer, np.uint8).reshape(b.rows, b.width) if b.rows else np.zeros((0, 0), np.uint8)
    return a, -FT.glyph.bitmap_left, FT.glyph.bitmap_top


def clip_mask(shape_, ox, oy, px):
    ys, xs = np.mgrid[0:shape_[0], 0:shape_[1]]
    ex = (xs - ox) / px
    ey = (oy - ys) / px
    return (np.abs((ex - CX) / RX) ** P + np.abs((ey - CY) / RY) ** P) <= 1


def number_mask(n, px):
    """The number as the view draws it: regular glyph, and the bold glyph inside the clip."""
    gid = shape(number(n))[0][0]
    reg, ox, oy = mask(gid, px)
    bold, bx, by = mask(gid, px, bold=True)
    H, W = bold.shape
    out = np.zeros((H, W), np.uint8)
    out[by - oy:by - oy + reg.shape[0], bx - ox:bx - ox + reg.shape[1]] = reg
    clip = clip_mask((H, W), bx, by, px)
    out = np.maximum(out, np.where(clip, bold, 0)).astype(np.uint8)
    return out, bx, by


def check():
    bad = []
    st = dict(numbers=0, digits_outside=0, ring_in_clip_max=0.0)
    PX = 400
    ring, rx, ry = mask(ORDER.index('uni06DD'), PX)
    side = PX / 64
    for n in range(1, 287):
        g = shape(number(n))
        if len(g) != 1:
            bad.append((n, 'not one glyph'))
            continue
        name = ORDER[g[0][0]]
        glyf = TT['glyf'][name]
        comps = [c.glyphName for c in glyf.components] if glyf.isComposite() else []
        if 'uni06DD' not in comps or any(not (c == 'uni06DD' or re.fullmatch(r'a00\d', c)) for c in comps):
            bad.append((n, 'components', comps))
            continue
        st['numbers'] += 1
        full, ox, oy = mask(g[0][0], PX)
        # The digits: the glyph without its medallion (a little wider than the ring, for antialiasing).
        R = np.zeros_like(full, bool)
        R[oy - ry:oy - ry + ring.shape[0], ox - rx:ox - rx + ring.shape[1]] = ring > 40
        digits = (full > 100) & ~ndimage.binary_dilation(R, iterations=3)
        grown = ndimage.binary_dilation(digits, iterations=int(round(side)))
        clip = clip_mask(full.shape, ox, oy, PX)
        out = int((grown & ~clip).sum())
        st['digits_outside'] += out
        ringgrown = ndimage.binary_dilation(R, iterations=int(round(side)))
        share = float((ringgrown & ~R & clip).sum()) / max(1, int(clip.sum()))
        st['ring_in_clip_max'] = max(st['ring_in_clip_max'], round(share, 4))
        if out > 40:
            bad.append((n, 'digits outside the clip', out))
        if share > 0.004:
            bad.append((n, 'rings in the clip', share))
    adv = shape(number(1))[0][1]
    space = shape(NBSP)[0][1]
    room = adv * SCALE
    st['room'] = [adv, space, round(room, 1)]
    if abs(room - (adv + space)) > 6:
        bad.append(('room', adv, space, room))
    return st, bad


# --- pages, as MushafPage lays them out ---
def tokens(pieces):
    out = []
    for g, text in pieces:
        for w in text.split(' '):
            if not w:
                continue
            if w.startswith(SIGN) and out and out[-1][0] == g:
                out[-1] = (g, out[-1][1] + NBSP + w)
            else:
                out.append((g, w))
    return [w for _, w in out]


def rows_of(db, page):
    q = "SELECT kind, pieces, shown, width, shown_width, text FROM mushaf WHERE riwaya='hafs' AND page=? ORDER BY line"
    return list(db.execute(q, (page,)))


def adv_em(text):
    return sum(g[1] for g in shape(text)) / UPEM


def draw_glyphs(canvas, text, x_right, base, px):
    glyphs = shape(text)
    scale = px / UPEM
    x = x_right - sum(g[1] for g in glyphs) * scale
    for gid, adv, xo, yo in glyphs:
        a, ox, oy = mask(gid, px)
        if a.size:
            paste(canvas, a, round(x + xo * scale) - ox, round(base - yo * scale) - oy)
        x += adv * scale


def paste(canvas, a, x, y):
    H, W = canvas.shape
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(W, x + a.shape[1]), min(H, y + a.shape[0])
    if x1 > x0 and y1 > y0:
        canvas[y0:y1, x0:x1] = np.maximum(canvas[y0:y1, x0:x1], a[y0 - y:y1 - y, x0 - x:x1 - x])


def draw_page(db, page, W, H, after):
    canvas = np.zeros((H, W), np.uint8)
    rows = rows_of(db, page)
    inset = 18
    textW = W - 2 * inset
    n = 15 if page <= 2 else max(15, len(rows))
    lineH = (H - 2 * inset) / n
    room = NBSP_EM = shape(NBSP)[0][1] / UPEM

    def drawn(r):
        kind, pieces, shown, w, sw, _ = r
        if kind != 'txt':
            return 0
        extra = sum(t.count(SIGN) for _, t in json.loads(pieces)) * NBSP_EM if after else 0
        return (sw or w) + extra

    pageEm = max(drawn(r) for r in rows) or 18.3
    fs = min(textW / (pageEm * 1.02), lineH / 1.5)
    labels = []
    for i, r in enumerate(rows):
        kind, pieces, shown, w, sw, text = r
        mid = inset + lineH * i + lineH / 2
        base = mid + fs * (1.17 - 0.59) / 2
        if kind != 'txt':
            labels.append((mid, kind))
            continue
        lineFs = min(fs, textW * 0.98 / drawn(r))
        toks = tokens(json.loads(shown) if shown else json.loads(pieces))
        widths = []
        for t in toks:
            wd = adv_em(t)
            if after and SIGN in t:
                wd += room
            widths.append(wd * lineFs)
        centred = page <= 2 or w < pageEm * 0.5
        gap = fs * 0.32 if centred else (textW - sum(widths)) / max(1, len(toks) - 1)
        total = sum(widths) + gap * (len(toks) - 1)
        x = W - inset - (textW - total) / 2 if centred else W - inset
        for t, wd in zip(toks, widths):
            if after and SIGN in t:
                word, num = t.split(NBSP + SIGN)
                draw_glyphs(canvas, word, x, base, lineFs)
                left = x - adv_em(word + NBSP) * lineFs
                glyph_adv = adv_em(SIGN + num) * lineFs
                roomW = glyph_adv + room * lineFs
                nm, ox, oy = number_mask(int(''.join(str(AR.index(c)) for c in num)), round(lineFs * SCALE))
                gx = left - roomW + (roomW - glyph_adv * SCALE) / 2
                gy = base + CENTRE * lineFs * (SCALE - 1)
                paste(canvas, nm, round(gx) - ox, round(gy) - oy)
            else:
                draw_glyphs(canvas, t, x, base, lineFs)
            x -= wd + gap
    img = Image.new('RGB', (W, H), (253, 250, 242))
    ink = Image.new('RGB', (W, H), (25, 25, 25))
    img.paste(ink, (0, 0), Image.fromarray(canvas))
    d = ImageDraw.Draw(img)
    for mid, kind in labels:
        d.rectangle((inset + 40, mid - lineH * 0.3, W - inset - 40, mid + lineH * 0.3), outline=(190, 180, 150))
    return img


def sheet(out):
    db = sqlite3.connect(DB)
    W, H = 540, 860
    try:
        label = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 22)
    except OSError:
        label = ImageFont.load_default()
    pairs = []
    for p in PAGES:
        pairs.append((p, draw_page(db, p, W, H, False), draw_page(db, p, W, H, True)))
    # And the numbers large: before / after.
    big = Image.new('RGB', (W * 2 + 30, 300), (253, 250, 242))
    bd = np.zeros((300, W * 2 + 30), np.uint8)
    for k, n in enumerate([5, 63, 123, 286]):
        a, ox, oy = mask(shape(number(n))[0][0], 110)
        paste(bd, a, W * 2 + 30 - 130 - k * 140 - 0, 120 - oy + 60)
        m, mx, my = number_mask(n, round(110 * SCALE))
        paste(bd, m, W - 140 - k * 140 - 0, 120 - my + 60 + round(CENTRE * 110 * (SCALE - 1)))
    big.paste(Image.new('RGB', big.size, (25, 25, 25)), (0, 0), Image.fromarray(bd))
    cols = 2
    sheetW = (W * 2 + 30) * cols + 40
    rowsN = (len(pairs) + cols - 1) // cols
    S = Image.new('RGB', (sheetW, 70 + rowsN * (H + 60) + 360), (235, 235, 235))
    d = ImageDraw.Draw(S)
    d.text((20, 20), 'Ayah numbers: before (left of each pair) / after: x1.282, bold digits, regular circle', fill=(40, 40, 40), font=label)
    for i, (p, before, after) in enumerate(pairs):
        cx = 20 + (i % cols) * (W * 2 + 30)
        cy = 70 + (i // cols) * (H + 60)
        d.text((cx, cy), f'page {p}: before | after', fill=(40, 40, 40), font=label)
        S.paste(before, (cx, cy + 30))
        S.paste(after, (cx + W + 10, cy + 30))
    y = 70 + rowsN * (H + 60)
    d.text((20, y), 'large: after (left) / before (right)', fill=(40, 40, 40), font=label)
    S.paste(big, (20, y + 40))
    S.save(out, optimize=True)


if __name__ == '__main__':
    stats, bad = check()
    print(json.dumps(stats))
    if bad:
        print('BAD', bad[:20])
    out = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/ayah-number-proof.png'
    sheet(out)
    print('sheet', out, Path(out).stat().st_size)
    sys.exit(1 if bad else 0)
