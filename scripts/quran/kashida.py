"""
Kashida (tatweel) justification of the mushaf lines, as the printed Madinah
mushaf lengthens letters instead of widening the gaps between words.

The Complex's text sets each page's lines to the same width by elongation; the
Unicode font draws the words at their natural width, so on screen the short
lines were filled with wide gaps. For every line this adds U+0640 TATWEEL at
the joins a scribe would stretch (the last join of a word, after the letter and
its marks), one per word per round, longest words first, at most 3 per word,
while the line stays within its page's widest line (measured with HarfBuzz in
the Complex's font). The words, letters and marks are untouched: the build
checks that removing the added tatweels gives back the Complex's line exactly.
Only how the page is drawn changes; copying, search and recitation use the text.

Never stretched: words with the Name of Allah (its ligature), lam-alef, a join
into a small high letter, pages 1-2 (centred), and short lines (the end of a
sura), which are centred. Nor the words of a sajda (U+06E4): the Complex's font
draws each of them whole with its overline (sajda1 to sajda15), and a tatweel
breaks that: the line over the word was lost and a stray dash stood after it, in
11 of the 15 places, until 2 Jan 2027 (a reader's report, al-Hajj 18).

Out: scripts/quran/kashida.json = {"<page>": {"<line index>": [[g, text], ...]}}
Run: python3 scripts/quran/kashida.py   (needs: pip install uharfbuzz)
"""
import json, os, re, sys
import uharfbuzz as hb

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, '..', '..', 'assets', 'fonts', 'KFGQPC-Hafs-V30.ttf')
F = hb.Font(hb.Face(open(FONT, 'rb').read()))
UP = F.face.upem
TATWEEL = 'ـ'
MARK = re.compile('[ً-ٰٟۖ-ۤۧ-ۭ࣓-ࣿ]')
JOINS_NEXT = set('بتثجحخسشصضطظعغفقكلمنهيئى')
JOINS = set('آأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىيٱ')
ALEFS = set('اأإآٱ')
MAX_PER_WORD = 3
SAJDA_LINE = '\u06E4'


def width(t):
    b = hb.Buffer()
    b.add_str(t)
    b.guess_segment_properties()
    hb.shape(F, b, {})
    return sum(p.x_advance for p in b.glyph_positions) / UP


SPACE = width(' ')


def plain(w):
    return MARK.sub('', w).replace(TATWEEL, '')


def spot(w):
    """Where a tatweel goes in a word (index into the string), or None."""
    if SAJDA_LINE in w:
        return None
    p = plain(w)
    if 'لله' in p or 'للّه' in p:  # the Name of Allah and its ligature
        return None
    best = None
    i, n = 0, len(w)
    while i < n:
        c, j = w[i], i + 1
        while j < n and MARK.match(w[j]):
            j += 1
        if c in JOINS_NEXT and j < n and w[j] in JOINS and not (c == 'ل' and w[j] in ALEFS):
            best = j  # keep the last join
        i = j
    return best


def fill(tokens, target):
    cur = list(tokens)
    widths = [width(t) for t in cur]
    where = [spot(t) for t in tokens]
    added = [0] * len(tokens)
    order = sorted(range(len(tokens)), key=lambda i: -len(plain(tokens[i])))
    total = lambda: sum(widths) + (len(cur) - 1) * SPACE
    for rnd in range(MAX_PER_WORD):
        moved = False
        for i in order:
            if where[i] is None or added[i] != rnd:
                continue
            p = where[i]
            t = tokens[i][:p] + TATWEEL * (rnd + 1) + tokens[i][p:]
            w = width(t)
            if total() - widths[i] + w > target:
                continue
            cur[i], widths[i], added[i], moved = t, w, rnd + 1, True
        if not moved:
            break
    return cur, total()


def main():
    pages = json.load(open(os.path.join(HERE, 'mushaf.json'), encoding='utf-8'))
    out, stretched, tats = {}, 0, 0
    for pg in pages:
        if pg['page'] <= 2:
            continue
        txt = [l for l in pg['lines'] if l['k'] == 'txt']
        target = max(l['w'] for l in txt)
        lines = {}
        for idx, l in enumerate(pg['lines']):
            if l['k'] != 'txt' or l['w'] < 0.5 * target:
                continue
            tokens = [t for _, s in l['p'] for t in s.split(' ') if t]
            new, w = fill(tokens, target)
            if new == tokens:
                continue
            it = iter(new)
            pieces = [[g, ' '.join(next(it) if t else t for t in s.split(' '))] for g, s in l['p']]
            lines[str(idx)] = {'p': pieces, 'w': round(w, 4)}
            stretched += 1
            tats += sum(a.count(TATWEEL) - b.count(TATWEEL) for a, b in zip(new, tokens))
        if lines:
            out[str(pg['page'])] = lines
    json.dump(out, open(os.path.join(HERE, 'kashida.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'kashida.json: {stretched} lines stretched with {tats} tatweels')


if __name__ == '__main__':
    sys.exit(main())
