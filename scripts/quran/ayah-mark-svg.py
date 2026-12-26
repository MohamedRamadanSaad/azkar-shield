#!/usr/bin/env python3
"""
The end-of-ayah sign as SVG paths for the setting «رقم الآية» (src/ui/mushaf/ayahMarkPaths.ts): the
medallion, its outer outline (what a fill colours) and the digit ٧, all from the Complex's own font, so
the choice shows exactly what the page draws (QuranWordView.kt: NumberSpan).

  python3 scripts/quran/ayah-mark-svg.py [proof.png]
"""
import sys
from pathlib import Path
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
import uharfbuzz as hb

ROOT = Path(__file__).resolve().parents[2]
FONT = ROOT / 'assets/fonts/KFGQPC-Hafs-V30.ttf'
TT = TTFont(FONT)
GS = TT.getGlyphSet()
S = 100 / TT['head'].unitsPerEm


def contours(name):
    pen = DecomposingRecordingPen(GS)
    GS[name].draw(pen)
    out, cur = [], []
    for op in pen.value:
        cur.append(op)
        if op[0] in ('closePath', 'endPath'):
            out.append(cur)
            cur = []
    return out


def bounds(ops):
    b = BoundsPen(None)
    for n, a in ops:
        getattr(b, n)(*a)
    return b.bounds


def svg(ops, tr):
    pen = SVGPathPen(None, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.'))
    t = TransformPen(pen, tr)
    for n, a in ops:
        getattr(t, n)(*a)
    return pen.getCommands()


ring = contours('uni06DD')
outer = max(ring, key=lambda c: (bounds(c)[2] - bounds(c)[0]) * (bounds(c)[3] - bounds(c)[1]))
x0, y0, x1, y1 = bounds([op for c in ring for op in c])
tr = (S, 0, 0, -S, -x0 * S, y1 * S)
font = hb.Font(hb.Face(FONT.read_bytes()))
buf = hb.Buffer()
buf.add_str('\u06DD٧')
buf.guess_segment_properties()
hb.shape(font, buf, {})
g = TT['glyf'][TT.getGlyphName(buf.glyph_infos[0].codepoint)]
part = next(c for c in g.components if c.glyphName != 'uni06DD')
k = part.transform[0][0] if hasattr(part, 'transform') else 1.0
digit = [op for c in contours(part.glyphName) for op in c]
rec = DecomposingRecordingPen(GS)
t = TransformPen(rec, (k, 0, 0, k, part.x, part.y))
for n, a in digit:
    getattr(t, n)(*a)
W, H = (x1 - x0) * S, (y1 - y0) * S
out = ROOT / 'src/ui/mushaf/ayahMarkPaths.ts'
out.write_text(f"""/** Made by scripts/quran/ayah-mark-svg.py from the Complex's font: do not edit by hand. */
export const MARK_W = {W:.1f};
export const MARK_H = {H:.1f};
/** The medallion. */
export const MARK_RING = '{svg([op for c in ring for op in c], tr)}';
/** Its outer outline: what a fill colours. */
export const MARK_OUTER = '{svg(outer, tr)}';
/** The digit ٧ in it, to be stroked MARK_STROKE wide (the bold). */
export const MARK_DIGIT = '{svg(rec.value, tr)}';
export const MARK_STROKE = {0.03125 * 100:.2f};
""")
print(len(ring), 'contours; medallion', (x0, y0, x1, y1), 'outer', bounds(outer), out.stat().st_size, 'bytes')
for c in sorted(ring, key=lambda c: -(bounds(c)[2] - bounds(c)[0]) * (bounds(c)[3] - bounds(c)[1]))[:5]:
    print(bounds(c))
