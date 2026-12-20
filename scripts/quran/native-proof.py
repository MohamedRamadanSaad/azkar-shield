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
  - a letter with no glyph of its own is drawn by the letter glyph before it (a ligature: لله in the
    name of Allah), as the table's LIGATURES say;
  - a mark takes its own colour only and is never cut; a kashida follows the letter it lengthens; a
    ligature whose letters differ in colour is cut where the table's CUTS (measured from the font) say,
    and drawn in ink where it has no cut.

Checks (the script fails on any of them):
  1. pages 1, 2, 3, 50, 255, 582, 604: each word shaped as the view holds it has the same glyph ids,
     advances and offsets as the same line shaped whole and plain;
  2. every coloured word of the mushaf (all 604 pages): each glyph's letter is HarfBuzz's (character
     clusters), or another tatweel of the same kashida; the letters each glyph draws are HarfBuzz's;
     no mark is cut; no mark drawn inside another glyph loses its colour (but in a ligature drawn in
     ink); no glyph is cut that has no measured cut;
  3. the name of Allah: the cut falls in the gap between the two lams' strokes, clear of both, so the
     grey is on the first lam only;
  4. for comparison (not failures): the words whose glyphs change when the colours are
     ForegroundColorSpans (each colour segment shaped apart) and with the old Text path.
And draws a sheet: page 3 in the view's drawing, and large: ٱلرَّحۡمَٰنِ and ٱللَّهِ (1:1), مِـن (2:25),
فَلَمَّـآ (2:17), سُجَّدࣰاۤ (19:58), لِّلَّهِ (2:98): plain / the view / the old Text path.

  python3 scripts/quran/native-proof.py [out.png]
"""
import collections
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

# The tables the view ships with.
src = TABLE.read_text()


def kotlin_table(name):
    body = src.split(f'private const val {name} =')[1].split(';')[0].split('\n\n')[0]
    out = {}
    for e in ''.join(re.findall(r'"([^"]*)"', body)).split(','):
        if e:
            gid, v = e.split(':')
            out[int(gid)] = v.encode().decode('unicode_escape')
    return out


LETTERS = kotlin_table('TABLE')
LIGATURES = kotlin_table('LIGATURES')
CUTS = {g: [float(x) for x in v.split('/')] for g, v in kotlin_table('CUTS').items()}
TATWEEL = '\u0640'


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


def is_colour_letter(c):
    """A letter for the colours: not a mark, not a tatweel (QuranWordView.isLetter)."""
    return not is_mark(c) and c != TATWEEL


def drawn_letters(owner, ids, chars):
    """QuranWordView.drawnLetters: the letters each glyph draws, checked against LIGATURES, and the marks it
    draws that have no glyph of their own; None if the letters do not match."""
    glyph_of = {o: k for k, o in enumerate(owner)}
    lists = [[o] if is_colour_letter(chars[o]) else [] for o in owner]
    marks = [[] for _ in owner]
    last, last_any = -1, -1
    for i, c in enumerate(chars):
        if i in glyph_of:
            last_any = glyph_of[i]
            if not is_mark(c):
                last = glyph_of[i]
            continue
        if is_mark(c):
            if last_any >= 0:
                marks[last_any].append(i)
            continue
        if not is_colour_letter(c):
            continue
        if last < 0:
            return None
        lists[last].append(i)
    for k, gid in enumerate(ids):
        drawn = ''.join(chars[i] for i in lists[k])
        if gid in LIGATURES:
            if drawn != LIGATURES[gid]:
                return None
        elif len(lists[k]) > 1:
            return None
    return lists, marks


def glyph_colours(owner, letters, marks, chars, runs):
    """QuranWordView.glyphColours."""
    if is_mark(chars[owner]):
        return [colour_of(owner, runs)]
    if not letters:
        # A kashida: the seat of the marks it carries (the hamza of «ٱلۡـَٰٔنَ») takes their colour; a bare one
        # follows the letter it lengthens.
        cs = {colour_of(i, runs) for i in marks}
        if len(cs) == 1:
            return [cs.pop()]
        before = next((j for j in range(owner - 1, -1, -1) if is_colour_letter(chars[j])), None)
        return [colour_of(before, runs) if before is not None else -1]
    return [colour_of(i, runs) for i in letters]


def pieces_for(gid, colours):
    """A glyph's (colour, left, right) pieces in font units from its origin (None: no bound); the ink when a needed cut is missing."""
    if len(set(colours)) == 1:
        return [(colours[0], None, None)]
    cuts = CUTS.get(gid)
    changes = [j for j in range(len(colours) - 1) if colours[j] != colours[j + 1]]
    if cuts is None or len(cuts) != len(colours) - 1 or any(cuts[j] < 0 for j in changes):
        return [(-1, None, None)]
    out, right, first = [], None, 0
    for j in changes + [len(colours) - 1]:
        left = None if j == len(colours) - 1 else cuts[j]
        out.append((colours[first], left, right))
        right, first = left, j + 1
    return out


def view_glyphs(view, runs):
    """The view's drawing of a word: its glyphs (visual order), each with its letter, the letters it draws and its colour pieces."""
    g = shape(view)
    ids = [x[0] for x in g]
    reading = owners(list(reversed(ids)), view, 0, len(view))
    if reading is None:
        return None
    owner = list(reversed(reading))
    found = drawn_letters(owner, ids, view)
    if found is None:
        return None
    letters, marks = found
    return [(x, o, L, pieces_for(x[0], glyph_colours(o, L, M, view, runs)), M) for x, o, L, M in zip(g, owner, letters, marks)]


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


def is_arabic_letter(ch):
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
        if not a or not b or not is_arabic_letter(a) or not is_arabic_letter(b) or a in RIGHT_ONLY or a in NON_JOINING or b in NON_JOINING:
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
    st.update(coloured_words=0, coloured_glyphs=0, letter_same=0, letter_other_tatweel=0, letter_bad=0, drawn_letters_bad=0,
              unmatched=0, ids_level_ok=0, mark_cut=0, mark_colour_lost=0, cut_without_table=0,
              ligatures_cut=0, ligatures_in_ink=0, proof_pages_coloured=0, span_differ=0, old_differ=0)
    ink_words = collections.Counter()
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
                bad.append(('unmatched', page, w))
                continue
            # HarfBuzz's own: the letters each glyph draws (its cluster, and the letters with no glyph after it).
            owned = {tr[1] for tr in truth}
            true_letters = [[tr[1]] if is_colour_letter(view[tr[1]]) else [] for tr in truth]
            at = {tr[1]: k for k, tr in enumerate(truth)}
            for i, c in enumerate(view):
                if i not in owned and is_colour_letter(c):
                    j = max(o for o in owned if o < i and not is_mark(view[o]))
                    true_letters[at[j]].append(i)
            for (x, o, L, pieces, M), tr, TL in zip(drawn, truth, true_letters):
                st['coloured_glyphs'] += 1
                if o == tr[1]:
                    st['letter_same'] += 1
                elif view[o] == view[tr[1]] == TATWEEL:
                    # One tatweel of a kashida for another (a kashida of three is two or three glyphs).
                    st['letter_other_tatweel'] += 1
                else:
                    st['letter_bad'] += 1
                    bad.append(('letter', page, w))
                if [view[i] for i in L] != [view[i] for i in TL]:
                    st['drawn_letters_bad'] += 1
                    bad.append(('drawn letters', page, w))
                if is_mark(view[o]) and len(pieces) > 1:
                    st['mark_cut'] += 1
                    bad.append(('mark cut', page, w))
                if len(pieces) > 1:
                    if x[0] not in CUTS:
                        st['cut_without_table'] += 1
                        bad.append(('cut without table', page, w))
                    st['ligatures_cut'] += 1
                colours = glyph_colours(o, L, M, view, runs)
                if len(set(colours)) > 1 and len(pieces) == 1:
                    st['ligatures_in_ink'] += 1
                    ink_words[(x[0], w.split(NBSP)[0])] += 1
            # A mark drawn inside another glyph keeps its colour (unless that glyph is a ligature drawn in ink).
            for i, c in enumerate(view):
                if i in owned or not is_mark(c):
                    continue
                j = max(o for o in owned if o < i)
                k = at[j]
                pieces = drawn[k][3]
                inked = len(set(glyph_colours(drawn[k][1], drawn[k][2], drawn[k][4], view, runs))) > 1 and len(pieces) == 1
                if len(pieces) == 1 and not inked and pieces[0][0] != colour_of(i, runs):
                    st['mark_colour_lost'] += 1
                    bad.append(('mark colour', page, w))
            if page in PAGES:
                st['proof_pages_coloured'] += 1
                plain = [x[0] for x in reversed(shape(w))]
                if [x[0] for x in span_glyphs(w, t['runs'])] != plain:
                    st['span_differ'] += 1
                if [x[0] for x in old_glyphs(w, t['runs'])] != plain:
                    st['old_differ'] += 1
    st['ligatures_in_ink_words'] = [f'{gid} {w} x{n}' for (gid, w), n in ink_words.most_common()]
    allah = allah_cut()
    st['allah_cut'] = allah
    if not allah['ok']:
        bad.append(('allah cut', allah))
    return st, bad


def allah_cut():
    """The name of Allah (glyph 300, «لله»): the vertical strokes of its letters in the glyph's upper half, at one
    pixel a font unit; the first lam's cut must fall in the gap between the two lams, clear of both."""
    gid = 300
    mask, left, top = glyph_mask(gid, UPEM)
    w, h = mask.size
    px = mask.load()
    rows = range(0, h // 3)
    cols = [x for x in range(w) if any(px[x, y] > 128 for y in rows)]
    strokes = []
    for x in cols:
        if strokes and x == strokes[-1][1] + 1:
            strokes[-1][1] = x
        else:
            strokes.append([x, x])
    strokes = [(a + left, b + left) for a, b in strokes]
    cut = CUTS[gid][0]
    # Reading order: the first lam is the rightmost stroke, the second lam the next.
    lam1, lam2 = strokes[-1], strokes[-2]
    margin = 40
    return dict(strokes=strokes, cut=cut, lam1=lam1, lam2=lam2, ok=lam2[1] + margin <= cut <= lam1[0] - margin)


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


def draw_run(img, glyphs, x_right, baseline, px, pieces):
    """Glyphs (visual order) ending at x_right; pieces(k): the glyph's (colour, left, right) in font units from its origin."""
    scale = px / UPEM
    width = sum(g[2] for g in glyphs) * scale
    x = x_right - width
    for k, (gid, cl, adv, xo, yo) in enumerate(glyphs):
        mask, left, top = glyph_mask(gid, px)
        if mask:
            ox = x + xo * scale
            gx = round(ox + left)
            gy = round(baseline - yo * scale - top)
            for c, lo, hi in pieces(k):
                # The piece's columns in the glyph's bitmap.
                a = 0 if lo is None else max(0, min(mask.width, round(ox + lo * scale) - gx))
                b = mask.width if hi is None else max(0, min(mask.width, round(ox + hi * scale) - gx))
                part = Image.new('L', mask.size, 0)
                if b > a:
                    part.paste(mask.crop((a, 0, b, mask.height)), (a, 0))
                img.paste(Image.new('RGB', mask.size, rgb(c)), (gx, gy), part)
        x += adv * scale
    return width


INK_ONLY = lambda k: [(-1, None, None)]


def draw_view(img, w, runs, x_right, baseline, px):
    drawn = view_glyphs(w, runs) if runs else None
    if not drawn:
        return draw_run(img, shape(w), x_right, baseline, px, INK_ONLY)
    return draw_run(img, [d[0] for d in drawn], x_right, baseline, px, lambda k: drawn[k][3])


def draw_old(img, w, runs, x_right, baseline, px):
    x = x_right
    for piece, r in joined(pieces_of(w, runs)):
        x -= draw_run(img, shape(piece), x, baseline, px, lambda k, r=r: [(r, None, None)])
    return x_right - x


# The zooms: (sura, ayah, the word as the page draws it, without its pause mark).
ZOOMS = [(1, 1, 'ٱلرَّحۡمَٰنِ'), (1, 1, 'ٱللَّهِ'), (2, 25, 'مِـن'), (2, 17, 'فَلَمَّـآ'), (19, 58, 'سُجَّدࣰاۤ'), (2, 98, 'لِّلَّهِ')]


def sheet(out):
    db = sqlite3.connect(DB)
    gs = {(s_, a): g for g, s_, a in db.execute("SELECT g, sura, aya FROM ayahs WHERE riwaya='hafs'")}
    pages = {g: p for g, p in db.execute("SELECT g, page FROM ayahs WHERE riwaya='hafs'")}
    W, px = 1500, 40
    rows = [toks for _, toks in lines_of(db, 3)]
    lineH = int(px * 1.75)
    found = []
    for sura, aya, want in ZOOMS:
        g = gs[(sura, aya)]
        hit = None
        for _, toks in lines_of(db, pages[g]):
            for t in toks:
                key = t['text'].split(NBSP)[0].rstrip('\u06D6\u06D7\u06D8\u06D9\u06DA\u06DB\u06DC\u06E9')
                if t['g'] == g and unicodedata.normalize('NFC', key) == unicodedata.normalize('NFC', want) and not hit:
                    hit = t
        found.append((f'{sura}:{aya}', want, hit))
    big = 150
    bigH = int(big * 1.85)
    H = 80 + len(rows) * lineH + 90 + len(found) * bigH + 20
    img = Image.new('RGB', (W, H), (255, 252, 242))
    d = ImageDraw.Draw(img)
    try:
        label = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 19)
    except OSError:
        label = ImageFont.load_default()
    d.text((20, 20), "Page 3 as the native view draws it: one run per word (its plain glyphs), each glyph in its letter's colour", fill=(60, 60, 60), font=label)
    y = 80
    for toks in rows:
        x = W - 30
        base = y + int(px * 1.17)
        for t in toks:
            x -= draw_view(img, t['text'], t['runs'], x, base, px) + px * 0.3
        y += lineH
    y += 30
    colW = (W - 80) // 3
    for i, c in enumerate(['plain', 'native view (new)', 'old Text path']):
        d.text((W - 40 - colW * i - 300, y), c, fill=(60, 60, 60), font=label)
    y += 50
    for ref, want, t in found:
        if not t:
            d.text((20, y + 40), f'{ref}: word not found', fill=(150, 0, 0), font=label)
            y += bigH
            continue
        w = t['text'].split(NBSP)[0]
        runs = [r for r in t['runs'] or [] if r[0] < len(w)]
        base = y + int(big * 1.2)
        draw_run(img, shape(w), W - 40, base, big, INK_ONLY)
        draw_view(img, w, runs, W - 40 - colW, base, big)
        draw_old(img, w, runs, W - 40 - 2 * colW, base, big)
        d.text((20, y + 10), ref, fill=(120, 120, 120), font=label)
        y += bigH
    img.save(out, optimize=True)


if __name__ == '__main__':
    stats, bad = check()
    print(json.dumps(stats, ensure_ascii=False))
    if bad:
        print('BAD', bad[:20])
    out = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/native-proof.png'
    sheet(out)
    print('sheet', out, Path(out).stat().st_size)
    sys.exit(1 if bad else 0)
