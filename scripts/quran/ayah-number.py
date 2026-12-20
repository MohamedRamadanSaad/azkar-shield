#!/usr/bin/env python3
"""
«أرقام الآيات أشكالها صغيرة أوي، كبّرهم درجتين وخليها بولد» (Mohamed, 20 Dec): proof, without a phone,
of how the native word view (modules/quran-text, QuranWordView.NumberSpan) draws an ayah number.

The Complex's font draws U+06DD and its digits as ONE glyph: the medallion (uni06DD) with the digits
(a000…a009, scaled 0.53) as components. The view draws it NUMBER_SCALE times the word's size from the
glyph's outlines, the same on every phone (Quran review, 21 Dec: no Android synthetic bold):
  - the medallion (the sign alone) filled, regular: its rings are never thickened;
  - the digits: the number's outline inside the digits region (a superellipse, DIGITS_*), which holds
    every number's digits and none of the rings; three digits scaled THREE_DIGITS_SCALE about their
    middle; filled and stroked DIGITS_STROKE_EM wide with round joins (the bold, even on every side).
Here the digits are the glyph's digit components (the same outline as the number inside the region), and
the stroke is a dilation by a disc of half its width (a round-joined stroke, filled), at 8x supersampling.

The medallion's ink stands at the right end of its room (the sign and one no-break space), and the room's
left NUMBER_CUT_EM is given back to the line (MushafPage), so the words shrink as little as they can.

Checks (the script fails on any of them), for every number of the mushaf (1 to 286):
  1. the glyph of «۝» + digits is the medallion with the digits as components, as the view assumes;
  2. the digits region holds every number's digits whole and touches no ring;
  3. the bold digits keep from the rings at least the closest gap any regular number had before (at the
     line's size), and at 45, 70 and 100 px no pixel is inked by both a ring and a bold digit;
  4. the larger medallion's ink fits its room less the cut, with room on its left.
And draws pages 1, 2, 3, 50, 582, 604 before and after (laid out as MushafPage lays them out), the numbers
of 2:136, 2:188, 2:286, 3:188 and 37:176 magnified, and reports how much the words shrink on every page.

  python3 scripts/quran/ayah-number.py [out.png]
"""
import json
import re
import sqlite3
import sys
from pathlib import Path

import numpy as np
import uharfbuzz as hb
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.freetypePen import FreeTypePen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
FONT = ROOT / 'assets/fonts/KFGQPC-Hafs-V30.ttf'
DB = ROOT / 'assets/quran/quran.db'
VIEW = (ROOT / 'modules/quran-text/android/src/main/java/expo/modules/qurantext/QuranWordView.kt').read_text()
WORD = (ROOT / 'src/ui/mushaf/QuranWord.tsx').read_text()
PAGES = [1, 2, 3, 50, 582, 604]
ZOOM = [('2:136', 136), ('2:188', 188), ('2:286', 286), ('3:188', 188), ('37:176', 176)]
NBSP = '\u00A0'
SIGN = '\u06DD'
AR = '٠١٢٣٤٥٦٧٨٩'
SS = 8


def const(name):
    return float(re.search(rf'const val {name} = ([0-9.]+)', VIEW).group(1))


SCALE = const('NUMBER_SCALE')
CENTRE = const('NUMBER_CENTRE_EM')
INK_RIGHT = const('NUMBER_INK_RIGHT_EM')
CUT = const('NUMBER_CUT_EM')
CX, CY, RX, RY, P = (const(n) for n in ('DIGITS_CX', 'DIGITS_CY', 'DIGITS_RX', 'DIGITS_RY', 'DIGITS_P'))
STROKE = const('DIGITS_STROKE_EM')
K3 = const('THREE_DIGITS_SCALE')

TT = TTFont(FONT)
GS = TT.getGlyphSet()
ORDER = TT.getGlyphOrder()
UPEM = TT['head'].unitsPerEm
HB = hb.Font(hb.Face(FONT.read_bytes()))
ADV = TT['hmtx']['uni06DD'][0]
NBSP_U = TT['hmtx']['space'][0]
ROOM_EM = (NBSP_U / UPEM) - CUT  # what one number adds to its line (QuranWord.tsx: NUMBER_ROOM_EM)
# The box of everything drawn, in font units (the medallion and the bold reach).
BOX = (-100, -560, 1700, 1560)


def shape(text):
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(HB, buf, {})
    return [(i.codepoint, p.x_advance, p.x_offset, p.y_offset) for i, p in zip(buf.glyph_infos, buf.glyph_positions)]


def number(n):
    return SIGN + ''.join(AR[int(d)] for d in str(n))


def digit_parts(n):
    g = TT['glyf'][ORDER[shape(number(n))[0][0]]]
    return [(c.glyphName, c.x, c.y, c.transform[0][0] if hasattr(c, 'transform') else 1.0) for c in g.components if c.glyphName != 'uni06DD']


def draw_digits(pen, n, k=None):
    """The number's digits (font units), three of them scaled k about their middle as the view does."""
    parts = digit_parts(n)
    if k is None:
        k = K3 if len(str(n)) >= 3 else 1.0
    bp = BoundsPen(GS)
    for name, x, y, s in parts:
        GS[name].draw(TransformPen(bp, (s, 0, 0, s, x, y)))
    x0, y0, x1, y1 = bp.bounds
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    for name, x, y, s in parts:
        GS[name].draw(TransformPen(pen, (s * k, 0, 0, s * k, cx + (x - cx) * k, cy + (y - cy) * k)))


def raster(drawfn, px, ss=SS, box=BOX):
    """Coverage (0..1) of what drawfn draws, at px per em and ss× supersampling; origin column and row."""
    sc = px * ss / UPEM
    W = int((box[2] - box[0]) * sc) + 2
    H = int((box[3] - box[1]) * sc) + 2
    pen = FreeTypePen(GS)
    drawfn(pen)
    tx, ty = -box[0] * sc, -box[1] * sc
    a = pen.array(width=W, height=H, transform=(sc, 0, 0, sc, tx, ty), evenOdd=False)
    return a, tx, H - ty


def down(a):
    H, W = a.shape
    H -= H % SS
    W -= W % SS
    return a[:H, :W].reshape(H // SS, SS, W // SS, SS).mean(axis=(1, 3))


def parts(n, px, after=True):
    """The ring and the digits as drawn at px per em of the number: coverage arrays and the origin."""
    ring, ox, oy = raster(lambda p: GS['uni06DD'].draw(p), px)
    if after:
        dig, _, _ = raster(lambda p: draw_digits(p, n), px)
        r = STROKE / 2 * px * SS
        dig = (ndimage.distance_transform_edt(dig < 0.5) <= r).astype(float)
    else:
        dig, _, _ = raster(lambda p: draw_digits(p, n, 1.0), px)
    return down(ring), down(dig), ox / SS, oy / SS


def number_mask(n, px, after=True):
    ring, dig, ox, oy = parts(n, px, after)
    return (np.maximum(ring, dig) * 255).astype(np.uint8), ox, oy


# --- checks ---
def region(FX, FY):
    return (np.abs((FX / UPEM - CX) / RX) ** P + np.abs((FY / UPEM - CY) / RY) ** P) <= 1


def check():
    bad = []
    st = {'numbers': 0}
    px = 600  # high resolution, 1 sample per pixel: geometry in font units
    sc = px / UPEM
    ring, ox, oy = raster(lambda p: GS['uni06DD'].draw(p), px, 1)
    ring = ring > 0.5
    H, W = ring.shape
    ys, xs = np.mgrid[0:H, 0:W]
    FX = (xs + 0.5 - ox) / sc
    FY = (oy - (ys + 0.5)) / sc
    C = region(FX, FY)
    to_ring = ndimage.distance_transform_edt(~ring) / sc  # font units to the nearest ring ink
    inC = ndimage.distance_transform_edt(C) / sc
    st['region_clear_of_rings'] = round(float((ndimage.distance_transform_edt(~C) / sc)[ring].min()), 1)
    if (ring & C).any():
        bad.append(('a ring inside the digits region',))
    gaps_before, gaps_after, margin = [], [], []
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
        reg = raster(lambda p: draw_digits(p, n, 1.0), px, 1)[0] > 0.5
        if (reg & ~C).any():
            bad.append((n, 'digits outside the digits region'))
        margin.append(float(inC[reg].min()))
        gaps_before.append((float(to_ring[reg].min()), n))
        aft = raster(lambda p: draw_digits(p, n), px, 1)[0] > 0.5
        gaps_after.append((float(to_ring[aft].min()) - STROKE / 2 * UPEM, n))
    st['digits_in_region_margin_u'] = round(min(margin), 1)
    gb = min(gaps_before)
    ga = min(gaps_after)
    # In the line's size: before at the words' size, after at NUMBER_SCALE times it.
    st['closest_gap_before_em'] = [round(gb[0] / UPEM, 4), gb[1]]
    st['closest_gap_after_em'] = [round(ga[0] * SCALE / UPEM, 4), ga[1]]
    for gap, n in gaps_after:
        if gap * SCALE < gb[0]:
            bad.append((n, 'bold digits closer to the ring than any number before', round(gap * SCALE / UPEM, 4)))
    # Pixels at phone sizes (px per em of the drawn number; before: the number at the words' size): how many
    # numbers have a bold-digit pixel on or next to a ring pixel (coverage over 10%, and over 3% for the
    # faintest antialiasing). None may at 10%; at 3% no more than before.
    near = np.ones((3, 3), bool)
    for size in (45, 70, 100):
        cnt = {'before_10': 0, 'after_10': 0, 'before_3': 0, 'after_3': 0}
        for n in range(1, 287):
            r, d, _, _ = parts(n, size, True)
            r0, d0, _, _ = parts(n, size / SCALE, False)
            for t, tag in ((0.1, '10'), (0.03, '3')):
                cnt['after_' + tag] += int((ndimage.binary_dilation(r > t, near) & (d > t)).any())
                cnt['before_' + tag] += int((ndimage.binary_dilation(r0 > t, near) & (d0 > t)).any())
        st[f'touching_{size}px'] = cnt
        if cnt['after_10'] or cnt['after_3'] > cnt['before_3']:
            bad.append((size, 'bold digits touching a ring', cnt))
    # The room: the sign and one no-break space; the cut on its left; the ink at its right end.
    room = ADV + NBSP_U
    ring_box = TT['glyf']['uni06DD']
    ink = (ring_box.xMax - ring_box.xMin) * SCALE
    left = room - CUT * UPEM - ink
    st['room_u'] = {'room': room, 'cut': round(CUT * UPEM, 1), 'ink': round(ink, 1), 'clear_left': round(left, 1), 'line_gets': round(ROOM_EM * UPEM, 1)}
    if left < 10:
        bad.append(('room', st['room_u']))
    if abs(INK_RIGHT * UPEM - ring_box.xMax) > 1:
        bad.append(('ink right', INK_RIGHT * UPEM, ring_box.xMax))
    tsx = re.search(r'export const NUMBER_CUT_EM = ([0-9.]+) / 2048', WORD)
    if not tsx or abs(float(tsx.group(1)) / 2048 - CUT) > 1e-5:
        bad.append(('NUMBER_CUT_EM differs between QuranWord.tsx and QuranWordView.kt',))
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


GLYPHS = {}


def glyph_mask(gid, px):
    key = (gid, round(px * 4))
    if key not in GLYPHS:
        name = ORDER[gid]
        bp = BoundsPen(GS)
        GS[name].draw(bp)
        b = bp.bounds or (0, 0, 1, 1)
        a, ox, oy = raster(lambda p: GS[name].draw(p), px, 2, (b[0] - 20, b[1] - 20, b[2] + 20, b[3] + 20))
        H, W = a.shape
        a = a[: H - H % 2, : W - W % 2].reshape(H // 2, 2, W // 2, 2).mean(axis=(1, 3))
        GLYPHS[key] = ((a * 255).astype(np.uint8), ox / 2, oy / 2)
    return GLYPHS[key]


def draw_glyphs(canvas, text, x_right, base, px):
    glyphs = shape(text)
    scale = px / UPEM
    x = x_right - sum(g[1] for g in glyphs) * scale
    for gid, adv, xo, yo in glyphs:
        a, ox, oy = glyph_mask(gid, px)
        if a.size:
            paste(canvas, a, round(x + xo * scale - ox), round(base - yo * scale - oy))
        x += adv * scale


def paste(canvas, a, x, y):
    H, W = canvas.shape
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(W, x + a.shape[1]), min(H, y + a.shape[0])
    if x1 > x0 and y1 > y0:
        canvas[y0:y1, x0:x1] = np.maximum(canvas[y0:y1, x0:x1], a[y0 - y:y1 - y, x0 - x:x1 - x])


def line_em(r, after):
    kind, pieces, shown, w, sw, _ = r
    if kind != 'txt':
        return 0
    extra = sum(t.count(SIGN) for _, t in json.loads(pieces)) * ROOM_EM if after else 0
    return (sw or w) + extra


def draw_page(db, page, W, H, after):
    canvas = np.zeros((H, W), np.uint8)
    rows = rows_of(db, page)
    inset = 18
    textW = W - 2 * inset
    n = 15 if page <= 2 else max(15, len(rows))
    lineH = (H - 2 * inset) / n
    pageEm = max(line_em(r, after) for r in rows) or 18.3
    fs = min(textW / (pageEm * 1.02), lineH / 1.5)
    labels = []
    for i, r in enumerate(rows):
        kind, pieces, shown, w, sw, text = r
        mid = inset + lineH * i + lineH / 2
        base = mid + fs * (1.17 - 0.59) / 2
        if kind != 'txt':
            labels.append((mid, kind))
            continue
        lineFs = min(fs, textW * 0.98 / line_em(r, after))
        toks = tokens(json.loads(shown) if shown else json.loads(pieces))
        widths = []
        for t in toks:
            wd = adv_em(t)
            if after and SIGN in t:
                wd += ROOM_EM
            widths.append(wd * lineFs)
        centred = page <= 2 or w < pageEm * 0.5
        gap = fs * 0.32 if centred else (textW - sum(widths)) / max(1, len(toks) - 1)
        total = sum(widths) + gap * (len(toks) - 1)
        x = W - inset - (textW - total) / 2 if centred else W - inset
        for t, wd in zip(toks, widths):
            if after and SIGN in t:
                word, num = t.split(NBSP + SIGN)
                draw_glyphs(canvas, word + NBSP, x, base, lineFs)
                span_right = x - adv_em(word + NBSP) * lineFs
                size = lineFs * SCALE
                nm, ox, oy = number_mask(int(''.join(str(AR.index(c)) for c in num)), size)
                gx = span_right - INK_RIGHT * size
                gy = base + CENTRE * lineFs * (SCALE - 1)
                paste(canvas, nm, round(gx - ox), round(gy - oy))
            else:
                draw_glyphs(canvas, t, x, base, lineFs)
            x -= wd + gap
    img = Image.new('RGB', (W, H), (253, 250, 242))
    img.paste(Image.new('RGB', (W, H), (25, 25, 25)), (0, 0), Image.fromarray(canvas))
    d = ImageDraw.Draw(img)
    for mid, kind in labels:
        d.rectangle((inset + 40, mid - lineH * 0.3, W - inset - 40, mid + lineH * 0.3), outline=(190, 180, 150))
    return img


def shrink(db):
    """How much the words shrink on each page when the width sets their size: (page, %) for every page."""
    out = []
    for page in range(1, 605):
        rows = rows_of(db, page)
        before = max(line_em(r, False) for r in rows)
        after = max(line_em(r, True) for r in rows)
        out.append((page, round((1 - before / after) * 100, 2)))
    return out


def zooms(label_font):
    """The numbers the review named, before and after, at 45 and 70 px, magnified: rings grey, digits ink."""
    tiles = []
    for ref, n in ZOOM:
        row = []
        for size in (45, 70):
            for after in (False, True):
                ring, dig, _, _ = parts(n, size if after else size / SCALE, after)
                img = np.full(ring.shape + (3,), 253, np.uint8)
                for ch, col in enumerate((120, 120, 120)):
                    img[..., ch] = (img[..., ch] * (1 - ring) + col * ring).astype(np.uint8)
                for ch, col in enumerate((20, 20, 20)):
                    img[..., ch] = (img[..., ch] * (1 - dig) + col * dig).astype(np.uint8)
                both = (ring > 0.1) & (dig > 0.1)
                img[both] = (220, 30, 30)
                ys, xs = np.nonzero((ring > 0.02) | (dig > 0.02))
                img = img[max(0, ys.min() - 2):ys.max() + 3, max(0, xs.min() - 2):xs.max() + 3]
                k = 6 if size == 45 else 4
                row.append(Image.fromarray(img).resize((img.shape[1] * k, img.shape[0] * k), Image.NEAREST))
        tiles.append((ref, n, row))
    Wt = sum(t.width for t in tiles[0][2]) + 40 * 4 + 200
    Ht = sum(max(t.height for t in r) + 50 for _, _, r in tiles) + 60
    S = Image.new('RGB', (Wt, Ht), (235, 235, 235))
    d = ImageDraw.Draw(S)
    d.text((10, 10), 'zoom (red = a pixel inked by ring and digit): 45 px before | after, 70 px before | after', fill=(40, 40, 40), font=label_font)
    y = 50
    for ref, n, row in tiles:
        d.text((10, y + 10), f'{ref} ({n})', fill=(40, 40, 40), font=label_font)
        x = 200
        for t in row:
            S.paste(t, (x, y))
            x += t.width + 40
        y += max(t.height for t in row) + 50
    return S


def sheet(out, stats):
    db = sqlite3.connect(DB)
    W, H = 540, 860
    try:
        label = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 22)
    except OSError:
        label = ImageFont.load_default()
    pairs = [(p, draw_page(db, p, W, H, False), draw_page(db, p, W, H, True)) for p in PAGES]
    Z = zooms(label)
    cols = 2
    sheetW = max((W * 2 + 30) * cols + 40, Z.width + 40)
    rowsN = (len(pairs) + cols - 1) // cols
    S = Image.new('RGB', (sheetW, 110 + rowsN * (H + 60) + Z.height + 40), (235, 235, 235))
    d = ImageDraw.Draw(S)
    d.text((20, 20), f'Ayah numbers: before (left of each pair) / after: x{SCALE}, bold digits (stroke {STROKE} em, three digits x{K3}), regular rings', fill=(40, 40, 40), font=label)
    d.text((20, 55), f'words shrink (width-bound pages): median {stats["shrink"]["median_%"]}%, max {stats["shrink"]["max_%"]}% (p{stats["shrink"]["max_page"]})', fill=(40, 40, 40), font=label)
    for i, (p, before, after) in enumerate(pairs):
        cx = 20 + (i % cols) * (W * 2 + 30)
        cy = 110 + (i // cols) * (H + 60)
        d.text((cx, cy), f'page {p}: before | after', fill=(40, 40, 40), font=label)
        S.paste(before, (cx, cy + 30))
        S.paste(after, (cx + W + 10, cy + 30))
    S.paste(Z, (20, 110 + rowsN * (H + 60)))
    S.save(out)


if __name__ == '__main__':
    stats, bad = check()
    db = sqlite3.connect(DB)
    sh = shrink(db)
    vals = sorted(v for _, v in sh)
    worst = max(sh, key=lambda x: x[1])
    stats['shrink'] = {'pages_shrinking': sum(1 for v in vals if v > 0), 'median_%': vals[len(vals) // 2], 'max_%': worst[1], 'max_page': worst[0],
                       'p50': dict(sh)[50], 'p582': dict(sh)[582], 'p604': dict(sh)[604], 'p531': dict(sh)[531]}
    print(json.dumps(stats, ensure_ascii=False))
    if bad:
        print('BAD', bad[:20])
    out = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/ayah-number-proof.png'
    sheet(out, stats)
    print('sheet', out, Path(out).stat().st_size)
    sys.exit(1 if bad else 0)
