#!/usr/bin/env python3
"""
«رسم أصلي مطابق للمصحف»: proof, without a phone, that the native word view (modules/quran-text,
QuranWordView) draws every coloured word with exactly the plain mushaf's glyphs, each glyph in the
colour of the letter it draws.

What the view does on Android (12 and later), modelled here with HarfBuzz and the Complex's font:
  - the word (with the no-break spaces of its mark room) is shaped as ONE run: one paint, size and
    typeface, no span (TextRunShaper); a word without colours is drawn as that run (StaticLayout);
  - its glyphs are matched back to its letters with the table HafsGlyphs.kt (scripts/quran/glyph-
    letters.py): in reading order, each glyph takes the first free letter it may draw, from the last
    letter matched on;
  - each glyph is drawn in the colour of its letter; a glyph that draws several letters of different
    colours (a ligature: لله in «ٱللَّهِ», مِن) is drawn once per letter, each in an equal share of its
    ink width, the first letter at the right.

Checks:
  1. pages 1, 2, 3, 50, 255, 582, 604: each word shaped as the view holds it has the same glyph ids,
     advances and offsets as the same line shaped whole and plain;
  2. every coloured word of the mushaf (all 604 pages): the matching gives every glyph the letter
     HarfBuzz gives it (character-level clusters), or another tatweel of the same kashida, and so
     every glyph gets its letter's colour;
  3. for comparison, the words whose glyphs change when the colours are ForegroundColorSpans (Android
     shapes each colour segment apart, the rest of the word as joining context only) and when each
     piece is shaped alone (the old Text path, with its joiners).
And draws a sheet: page 3 in the view's drawing, and «إِلَّآ», «أَلَآ», «لَّا», «ٱلرَّحۡمَٰنِ», «ٱللَّهُ»,
«ٱلنَّاسِ» large: plain / the view / colour spans / the old Text path.

  python3 scripts/quran/native-proof.py [out.png]
"""
import json
import re
import sqlite3
import sys
import unicodedata
from pathlib import Path

import freetype
import uharfbuzz as hb
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
FONT = ROOT / 'assets/fonts/KFGQPC-Hafs-V30.ttf'
DB = ROOT / 'assets/quran/quran.db'
TABLE = ROOT / 'modules/quran-text/android/src/main/java/expo/modules/qurantext/HafsGlyphs.kt'
PAGES = [1, 2, 3, 50, 255, 582, 604]
NBSP = '\u00A0'
ZWJ = '\u200D'
INK = (20, 20, 20)

# The light palette, in TAJWEED_RULES order (src/domain/tajweed.ts).
ts = (ROOT / 'src/domain/tajweed.ts').read_text()
RULES = re.findall(r"^  '(\w+)',", ts.split('export const TAJWEED_RULES = [')[1].split('] as const')[0], re.M)
LIGHT = dict(re.findall(r"^  (\w+): '(#[0-9A-Fa-f]{6})'", ts.split('const LIGHT')[1].split('};')[0], re.M))
COLORS = [LIGHT[r] for r in RULES]

font = hb.Font(hb.Face(hb.Blob.from_file_path(str(FONT))))
UPEM = font.face.upem

# The table the view ships with.
src = TABLE.read_text()
LETTERS = {}
for e in ''.join(re.findall(r'"([^"]*)"', src.split('TABLE =')[1].split('val letters')[0])).split(','):
    if e:
        gid, chars = e.split(':')
        LETTERS[int(gid)] = chars.encode().decode('unicode_escape')


def shape(text, start=0, count=-1, level=None):
    """Glyphs in visual order: (id, cluster, x_advance, x_offset, y_offset). start/count: shape that part only, the rest as context."""
    buf = hb.Buffer()
    buf.add_str(text, start, count)
    buf.guess_segment_properties()
    if level:
        buf.cluster_level = level
    hb.shape(font, buf, {})
    return [(i.codepoint, i.cluster, p.x_advance, p.x_offset, p.y_offset) for i, p in zip(buf.glyph_infos, buf.glyph_positions)]


# --- the app's tokens (src/ui/mushaf/MushafPage.tsx: tokensOf, markRoom) ---
def runs_in(runs, a, b):
    return [(max(s, a) - a, min(e, b) - a, r) for s, e, r in (runs or []) if e > a and s < b]


def tokens_of(pieces, taj=None):
    out = []
    for k, (g, text) in enumerate(pieces):
        at = 0
        for w in text.split(' '):
            frm = at
            at += len(w) + 1
            if not w:
                continue
            runs = runs_in(taj[k], frm, frm + len(w)) if taj else None
            prev = out[-1] if out else None
            if w.startswith('\u06DD') and prev and prev['g'] == g:
                sh = len(prev['text']) + 1
                joined = (prev.get('runs') or []) + [(s + sh, e + sh, r) for s, e, r in (runs or [])]
                out[-1] = {'g': g, 'text': prev['text'] + NBSP + w, 'runs': joined or None}
            else:
                out.append({'g': g, 'text': w, 'runs': runs or None})
    return out


def mark_room(w):
    return 4 if '\u06E4' in w else 1


def colour_of(i, runs):
    for s, e, r in runs or []:
        if s <= i < e:
            return r
    return -1


def is_mark(c):
    return unicodedata.category(c) == 'Mn'


# --- the view's matching (QuranWordView.owners), the same steps ---
def owners(ids_reading, chars, frm, to):
    used = [False] * (to - frm)
    out = []
    lo = frm
    for gid in ids_reading:
        may = LETTERS.get(gid)
        if may is None:
            return None
        at = -1
        for start in (lo, frm):
            at = next((i for i in range(start, to) if not used[i - frm] and chars[i] in may), -1)
            if at >= 0:
                break
        if at < 0:
            return None
        used[at - frm] = True
        out.append(at)
        if not is_mark(chars[at]):
            lo = at + 1 if chars[at] == '\u0640' else at
    return out


def view_glyphs(view, runs):
    """The view's drawing of a word: its glyphs (visual order), each with its letter and the colours of the letters it draws."""
    g = shape(view)
    reading = owners([x[0] for x in reversed(g)], view, 0, len(view))
    if reading is None:
        return None
    owner = list(reversed(reading))
    starts = sorted(set(owner))
    out = []
    for x, o in zip(g, owner):
        nxt = next((s for s in starts if s > o), len(view))
        letters = [i for i in range(o, nxt) if i == o or not is_mark(view[i])]
        out.append((x, o, [colour_of(i, runs) for i in letters]))
    return out


# --- the two ways it is not done ---
def span_glyphs(text, runs):
    """ForegroundColorSpans: each colour segment shaped apart, the word as context. Glyphs in reading order."""
    cuts = sorted({0, len(text)} | {x for s, e, _ in runs for x in (s, e) if 0 <= x <= len(text)})
    out = []
    for a, b in zip(cuts, cuts[1:]):
        out += list(reversed(shape(text, a, b - a)))
    return out


RIGHT_ONLY = set('\u0622\u0623\u0624\u0625\u0627\u0629\u062F\u0630\u0631\u0632\u0648\u0671')
NON_JOINING = {'\u0621', ' ', NBSP, '\u06DD'}


def is_letter(ch):
    return bool(re.match('[\u0620-\u064A\u0640\u066E-\u06D3\u06D5\u06FA-\u06FC\u08A0-\u08B4]', ch))


def pieces_of(text, runs):
    if not runs:
        return [(text, -1)]
    out, at = [], 0
    for s, e, r in runs:
        f, t = max(s, at), min(e, len(text))
        if t <= f:
            continue
        if f > at:
            out.append((text[at:f], -1))
        out.append((text[f:t], r))
        at = t
    if at < len(text):
        out.append((text[at:], -1))
    return out


def joined(pieces):
    """The old Text path's pieces (src/domain/tajweed.ts: joinedPieces)."""
    out = [[t, r] for t, r in pieces]
    base = lambda t, rev: next((c for c in (reversed(t) if rev else t) if not is_mark(c) and c != ZWJ), '')
    for i in range(len(out) - 1):
        a, b = base(out[i][0], True), base(out[i + 1][0], False)
        if not a or not b or not is_letter(a) or not is_letter(b) or a in RIGHT_ONLY or a in NON_JOINING or b in NON_JOINING:
            continue
        out[i][0] += ZWJ
        out[i + 1][0] = ZWJ + out[i + 1][0]
    return out


def old_glyphs(text, runs):
    out = []
    for piece, _ in joined(pieces_of(text, runs)):
        out += [x for x in reversed(shape(piece)) if piece[x[1]] != ZWJ]
    return out


def lines_of(db, page=None):
    q = "SELECT page, pieces, shown, tajweed FROM mushaf WHERE riwaya='hafs' AND kind='txt'" + (' AND page=?' if page else '') + ' ORDER BY page, line'
    for p, pieces, shown, taj in db.execute(q, (page,) if page else ()):
        yield p, tokens_of(json.loads(shown) if shown else json.loads(pieces), json.loads(taj) if taj else None)


def check():
    db = sqlite3.connect(DB)
    st = dict(lines=0, words=0, glyphs=0, same_as_line=0, differ_from_line=0)
    bad = []
    for page in PAGES:
        for _, toks in lines_of(db, page):
            line = ' '.join(t['text'] for t in toks)
            whole = shape(line)
            st['lines'] += 1
            at = 0
            for t in toks:
                w = t['text']
                in_line = [(gid, cl - at, *rest) for gid, cl, *rest in whole if at <= cl < at + len(w)]
                at += len(w) + 1
                room = mark_room(w)
                view = NBSP * room + w + NBSP * room
                own = [(gid, cl - room, *rest) for gid, cl, *rest in shape(view) if room <= cl < room + len(w)]
                st['words'] += 1
                st['glyphs'] += len(own)
                if own == in_line:
                    st['same_as_line'] += 1
                else:
                    st['differ_from_line'] += 1
                    bad.append((page, w))
    # Every coloured word of the mushaf: the matching against HarfBuzz's own letters.
    st.update(coloured_words=0, coloured_glyphs=0, letter_same=0, letter_other_tatweel=0, letter_bad=0, colour_same=0, colour_bad=0, unmatched=0, ids_level_ok=0, ligature_words=0, proof_pages_coloured=0, span_differ=0, old_differ=0)
    for page, toks in lines_of(db):
        for t in toks:
            if not t['runs']:
                continue
            w = t['text']
            room = mark_room(w)
            view = NBSP * room + w + NBSP * room
            runs = [(s + room, e + room, r) for s, e, r in t['runs']]
            st['coloured_words'] += 1
            drawn = view_glyphs(view, runs)
            truth = shape(view, level=hb.BufferClusterLevel.CHARACTERS)
            if [x[0] for x in truth] == [x[0] for x in shape(view)]:
                st['ids_level_ok'] += 1
            if drawn is None:
                st['unmatched'] += 1
                bad.append((page, w))
                continue
            for (x, o, cols), tr in zip(drawn, truth):
                st['coloured_glyphs'] += 1
                if o == tr[1]:
                    st['letter_same'] += 1
                elif view[o] == view[tr[1]] == '\u0640':
                    # One tatweel of a kashida for another (a kashida of three is two or three glyphs).
                    st['letter_other_tatweel'] += 1
                else:
                    st['letter_bad'] += 1
                    bad.append((page, w))
                if colour_of(o, runs) == colour_of(tr[1], runs):
                    st['colour_same'] += 1
                else:
                    st['colour_bad'] += 1
                    bad.append((page, w))
            if any(len(set(c)) > 1 for _, _, c in drawn):
                st['ligature_words'] += 1
            if page in PAGES:
                st['proof_pages_coloured'] += 1
                plain = [x[0] for x in reversed(shape(w))]
                if [x[0] for x in span_glyphs(w, t['runs'])] != plain:
                    st['span_differ'] += 1
                if [x[0] for x in old_glyphs(w, t['runs'])] != plain:
                    st['old_differ'] += 1
    return st, bad


# --- drawing ---
FT = freetype.Face(str(FONT))


def hex_rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def rgb(r):
    return hex_rgb(COLORS[r]) if r >= 0 else INK


def glyph_mask(gid, px):
    FT.set_pixel_sizes(0, px)
    FT.load_glyph(gid, freetype.FT_LOAD_DEFAULT | freetype.FT_LOAD_NO_HINTING)
    FT.glyph.render(freetype.FT_RENDER_MODE_NORMAL)
    bm = FT.glyph.bitmap
    if not (bm.width and bm.rows):
        return None, 0, 0
    buf = bytes(bm.buffer) if bm.pitch == bm.width else bytes(bytearray(bm.buffer)[i * bm.pitch + j] for i in range(bm.rows) for j in range(bm.width))
    return Image.frombytes('L', (bm.width, bm.rows), buf), FT.glyph.bitmap_left, FT.glyph.bitmap_top


def draw_run(img, glyphs, x_right, baseline, px, colours):
    """Glyphs (visual order) ending at x_right; colours(k): one colour, or one per letter (shares of the glyph's ink, the first at the right)."""
    scale = px / UPEM
    width = sum(g[2] for g in glyphs) * scale
    x = x_right - width
    for k, (gid, cl, adv, xo, yo) in enumerate(glyphs):
        mask, left, top = glyph_mask(gid, px)
        if mask:
            gx = round(x + xo * scale + left)
            gy = round(baseline - yo * scale - top)
            cs = colours(k)
            n = len(cs)
            for j, c in enumerate(cs):
                lo = 0 if j == n - 1 else round(mask.width * (n - 1 - j) / n)
                hi = mask.width if j == 0 else round(mask.width * (n - j) / n)
                part = Image.new('L', mask.size, 0)
                part.paste(mask.crop((lo, 0, hi, mask.height)), (lo, 0))
                img.paste(Image.new('RGB', mask.size, rgb(c)), (gx, gy), part)
        x += adv * scale
    return width


def draw_view(img, w, runs, x_right, baseline, px):
    drawn = view_glyphs(w, runs) if runs else None
    if not drawn:
        return draw_run(img, shape(w), x_right, baseline, px, lambda k: [-1])
    return draw_run(img, [x for x, _, _ in drawn], x_right, baseline, px, lambda k: drawn[k][2])


def sheet(out):
    db = sqlite3.connect(DB)
    W, px = 1500, 40
    rows = [toks for _, toks in lines_of(db, 3)]
    lineH = int(px * 1.75)
    targets = ['إِلَّآ', 'أَلَآ', 'لَّا', 'ٱلرَّحۡمَٰنِ', 'ٱللَّهُ', 'ٱلنَّاسِ']
    found = {}
    for page in [3] + PAGES:
        for _, toks in lines_of(db, page):
            for t in toks:
                # Matched without the kashida the line added, the pause mark after it, and however the marks are composed.
                key = unicodedata.normalize('NFC', t['text'].split(NBSP)[0].replace('\u0640', '').rstrip('\u06D6\u06D7\u06D8\u06D9\u06DA\u06DB\u06DC'))
                for want in targets:
                    if key == unicodedata.normalize('NFC', want) and want not in found and t['runs']:
                        found[want] = (page, t)
    big = 88
    bigH = int(big * 1.9)
    H = 80 + len(rows) * lineH + 90 + len(targets) * bigH + 20
    img = Image.new('RGB', (W, H), (255, 252, 242))
    d = ImageDraw.Draw(img)
    try:
        label = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 19)
    except OSError:
        label = ImageFont.load_default()
    d.text((20, 20), "Page 3 as the native view draws it: each word one run (its plain glyphs), each glyph in its letter's colour", fill=(60, 60, 60), font=label)
    y = 80
    for toks in rows:
        x = W - 30
        base = y + int(px * 1.17)
        for t in toks:
            x -= draw_view(img, t['text'], t['runs'], x, base, px) + px * 0.3
        y += lineH
    y += 30
    colW = (W - 80) // 4
    for i, c in enumerate(['plain', 'native view (new)', 'colour spans (not used)', 'old Text path']):
        d.text((W - 40 - colW * i - 250, y), c, fill=(60, 60, 60), font=label)
    y += 50
    for word in targets:
        if word not in found:
            d.text((20, y + 40), f'word {targets.index(word) + 1}: not coloured on the proof pages', fill=(150, 0, 0), font=label)
            y += bigH
            continue
        page, t = found[word]
        w = t['text'].split(NBSP)[0]
        runs = [r for r in t['runs'] if r[0] < len(w)]
        base = y + int(big * 1.2)
        draw_run(img, shape(w), W - 40, base, big, lambda k: [-1])
        draw_view(img, w, runs, W - 40 - colW, base, big)
        # Colour spans: each segment shaped apart with the word as context, laid end to end.
        cuts = sorted({0, len(w)} | {v for s, e, _ in runs for v in (s, e) if 0 <= v <= len(w)})
        x = W - 40 - 2 * colW
        for a, b in zip(cuts, cuts[1:]):
            x -= draw_run(img, shape(w, a, b - a), x, base, big, lambda k, a=a: [colour_of(a, runs)])
        x = W - 40 - 3 * colW
        for piece, r in joined(pieces_of(w, runs)):
            x -= draw_run(img, shape(piece), x, base, big, lambda k, r=r: [r])
        d.text((20, y + 10), f'p.{page}', fill=(120, 120, 120), font=label)
        y += bigH
    img.save(out, optimize=True)


if __name__ == '__main__':
    stats, bad = check()
    print(json.dumps(stats))
    if bad:
        print('BAD', bad[:20])
    out = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/native-proof.png'
    sheet(out)
    print('sheet', out, Path(out).stat().st_size)
    sys.exit(1 if bad else 0)
