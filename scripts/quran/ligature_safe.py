"""
Tajweed colour cuts that keep every letter in the shape the mushaf's font gives it (Mohamed, 20 Dec:
«إِلَّآ» and «لَا» drawn as a lam and an alef apart: «أي حرف مينفعش يظهر إلا بشكله الصحيح، ده قرآن»).

Android shapes each coloured span of a nested Text on its own; the app adds U+200D on both sides of a
cut between joining letters (joinedPieces in src/domain/tajweed.ts), which keeps the joining but cannot
keep a ligature or a contextual form that spans the cut. The KFGQPC font draws many letters as such
(lam-alef, the name of Allah, a letter fused with its tatweel, «فِي»…). So every word of every mushaf
line is shaped with HarfBuzz, whole and in the app's pieces, and where the pieces would draw another
letter or ligature, the cut moves to the nearest place where nothing changes:

  - the two letters of a ligature take one colour: the later one's when it has one (the alef of
    «لَّآ» carries the madd), else the earlier one's;
  - the name of Allah is never coloured inside: its ligature joins the lam to the rest of the name, so
    its lam is drawn in ink (the word sheet still names its rule);
  - a cut never falls between a letter and its marks: a pause sign takes its letter's colour, since a
    mark in a span of its own is drawn unplaced;
  - a word that still differs after that is drawn without colours (counted when the script runs).

Run by build.mjs after it writes quran.db and sample.json (needs: pip install uharfbuzz); it rewrites
the `tajweed` column of the mushaf lines and the `spans` of each ayah (the ayah menu), and the same in
sample.json (`j` of its lines, `tajweedRuns` of its ayahs). scripts/quran/ligature-cuts.py
checks the result with the app's own pieces.
"""
import json, os, sqlite3, sys
import uharfbuzz as hb

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FONT = hb.Font(hb.Face(open(os.path.join(ROOT, 'assets/fonts/KFGQPC-Hafs-V30.ttf'), 'rb').read()))
ZWJ = '\u200d'
# As in src/domain/tajweed.ts (joinedPieces).
RIGHT_ONLY = set('\u0622\u0623\u0624\u0625\u0627\u0629\u062F\u0630\u0631\u0632\u0648\u0671')
NON_JOINING = {'\u0621', ' ', '\u00A0', '\u06DD'}


def is_mark(ch):
    import unicodedata
    return unicodedata.category(ch) == 'Mn'


def is_arabic_letter(ch):
    o = ord(ch)
    return 0x620 <= o <= 0x64A or o == 0x640 or 0x66E <= o <= 0x6D3 or o == 0x6D5 or 0x6FA <= o <= 0x6FC or 0x8A0 <= o <= 0x8B4


def last_base(t):
    for ch in reversed(t):
        if not is_mark(ch) and ch != ZWJ:
            return ch
    return ''


def first_base(t):
    for ch in t:
        if not is_mark(ch) and ch != ZWJ:
            return ch
    return ''


def pieces_of(word, rules):
    """tajweedPieces then joinedPieces, from a rule per character (-1: ink)."""
    out = []
    for i, ch in enumerate(word):
        if out and out[-1][1] == rules[i]:
            out[-1][0] += ch
        else:
            out.append([ch, rules[i]])
    for i in range(len(out) - 1):
        a, b = last_base(out[i][0]), first_base(out[i + 1][0])
        if not a or not b or not is_arabic_letter(a) or not is_arabic_letter(b):
            continue
        if a in RIGHT_ONLY or a in NON_JOINING or b in NON_JOINING:
            continue
        out[i][0] += ZWJ
        out[i + 1][0] = ZWJ + out[i + 1][0]
    return out


def glyphs(text):
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(FONT, buf, {})
    return [FONT.glyph_to_string(i.codepoint) for i, p in zip(buf.glyph_infos, buf.glyph_positions) if not (FONT.glyph_to_string(i.codepoint) in ('space', 'zerojoin') and p.x_advance == 0)]


def family(name):
    """A glyph's letter, without the calligraphic variant the font picks by context (.init, .zz04…)."""
    return name.split('.')[0]


def drawn(texts):
    return sorted(family(g) for t in texts for g in glyphs(t))


def same(word, rules, whole=None):
    whole = whole if whole is not None else drawn([word])
    ps = [p for p, _ in pieces_of(word, rules)]
    # A piece that starts with a mark draws it apart from its letter, unplaced (HarfBuzz gives a mark
    # alone in a run no offset: «ۖ» of «مَرَضࣰاۖ» would sit on the baseline): it goes with its letter.
    if any(is_mark(p.lstrip(ZWJ)[:1]) for p in ps if p.lstrip(ZWJ)):
        return False
    return drawn(ps) == whole


def rules_of(word, runs):
    rules = [-1] * len(word)
    for s, e, r in runs:
        for i in range(max(0, s), min(e, len(word))):
            rules[i] = r
    return rules


def runs_of(rules):
    out = []
    for i, r in enumerate(rules):
        if r < 0:
            continue
        if out and out[-1][2] == r and out[-1][1] == i:
            out[-1][1] = i + 1
        else:
            out.append([i, i + 1, r])
    return out


def safe_cut(word, c, whole):
    """Whether a single cut before character c draws the word as it is."""
    if c <= 0 or c >= len(word):
        return True
    # Never between a letter and its marks: a mark in a span of its own is drawn apart from its letter.
    if is_mark(word[c]):
        return False
    rules = [0] * c + [1] * (len(word) - c)
    return same(word, rules, whole)


def fix_word(word, runs):
    """The runs with no cut that changes a letter's shape; (runs, how) where how is None, 'moved' or 'ink'."""
    rules = rules_of(word, runs)
    whole = drawn([word])
    if same(word, rules, whole):
        return runs_of(rules), None
    allah = 'Allah' in whole
    for _ in range(8):
        cuts = [i for i in range(1, len(word)) if rules[i] != rules[i - 1]]
        bad = [c for c in cuts if not safe_cut(word, c, whole)]
        if not bad:
            break
        c = bad[0]
        lo = c - 1
        while lo > 0 and not safe_cut(word, lo, whole):
            lo -= 1
        hi = c + 1
        while hi < len(word) and not safe_cut(word, hi, whole):
            hi += 1
        span = word[lo:hi]
        letters = [ch for ch in span if not is_mark(ch) and ch != '\u0640']
        if allah and ('\u0644\u0644' in ''.join(letters)):
            # The name of Allah: its ligature holds the lam, so the name is drawn in ink.
            r = -1
        elif len(letters) > 2:
            # A ligature of three letters or more («ٱسۡجُدُواْ», «يَسۡجُدُونَ»): one colour on all of it would
            # mark letters that do not carry the rule, so it is drawn in ink.
            r = -1
        else:
            r = rules[c] if rules[c] >= 0 else rules[c - 1]
        for i in range(lo, hi):
            rules[i] = r
    if same(word, rules, whole):
        return runs_of(rules), 'moved'
    return [], 'ink'


def fix_piece_runs(text, runs):
    """A drawn piece's runs (offsets in the piece), word by word."""
    out = []
    at = 0
    stats = {'moved': 0, 'ink': 0}
    for w in text.split(' '):
        frm = at
        at += len(w) + 1
        if not w:
            continue
        rr = [[max(s, frm) - frm, min(e, frm + len(w)) - frm, r] for s, e, r in runs if e > frm and s < frm + len(w)]
        if not rr:
            continue
        fixed, how = fix_word(w, rr)
        if how:
            stats[how] += 1
            stats.setdefault('words', []).append(frm)
        out += [[s + frm, e + frm, r] for s, e, r in fixed]
    return out, stats


def fix_line(texts, line_runs):
    total = {'moved': 0, 'ink': 0}
    out = []
    for k, text in enumerate(texts):
        runs = line_runs[k] if k < len(line_runs) else []
        fixed, st = fix_piece_runs(text, runs)
        for x in ('moved', 'ink'):
            total[x] += st[x]
        total.setdefault('words', []).extend((k, w) for w in st.get('words', []))
        out.append(fixed)
    return (out if any(out) else None), total


def main():
    total = {'moved': 0, 'ink': 0}
    db = sqlite3.connect(os.path.join(ROOT, 'assets/quran/quran.db'))
    rows = db.execute("select page, line, coalesce(shown, pieces), tajweed from mushaf where riwaya='hafs' and kind='txt' and tajweed is not null").fetchall()
    for page, line, shown, taj in rows:
        fixed, st = fix_line([t for _, t in json.loads(shown)], json.loads(taj))
        for x in ('moved', 'ink'):
            total[x] += st[x]
        db.execute("update mushaf set tajweed=? where riwaya='hafs' and page=? and line=?", (json.dumps(fixed, separators=(',', ':')) if fixed else None, page, line))
    # The ayah menu draws the ayah's own text (no tatweel) with these spans.
    texts = dict(db.execute("select g, text from ayahs where riwaya='hafs'").fetchall())
    for g, spans in db.execute('select g, spans from tajweed').fetchall():
        fixed, st = fix_piece_runs(texts[g], json.loads(spans))
        for x in ('moved', 'ink'):
            total[x] += st[x]
        db.execute('update tajweed set spans=? where g=?', (json.dumps(fixed, separators=(',', ':')), g))
    db.commit()
    db.execute('vacuum')
    db.close()
    sp = os.path.join(ROOT, 'scripts/quran/sample.json')
    sample = json.load(open(sp, encoding='utf-8'))
    for a in sample['ayahs']:
        if a.get('tajweedRuns'):
            a['tajweedRuns'], _ = fix_piece_runs(a['text'], a['tajweedRuns'])
    moved = []
    for p in sample['pages']:
        for i, l in enumerate(p['lines']):
            if 'j' in l:
                fixed, st = fix_line([t for _, t in (l.get('d') or l['p'])], l['j'])
                moved += [f"{p['page']}:{i}:{k}:{w}" for k, w in st.get('words', [])]
                if fixed:
                    l['j'] = fixed
                else:
                    del l['j']
    open(sp, 'w', encoding='utf-8').write(json.dumps(sample, ensure_ascii=False, separators=(',', ':')) + '\n')
    # Which words of the sample's lines had a cut moved (page:line:piece:start), for the tests that compare
    # the drawn colours with tajweed.json letter by letter.
    open(os.path.join(ROOT, 'scripts/quran/ligature-moved.json'), 'w', encoding='utf-8').write(json.dumps(sorted(moved)) + '\n')
    print(f"ligature-safe tajweed cuts (mushaf lines and ayah menus): {total['moved']} words with a cut moved, {total['ink']} drawn in ink")


if __name__ == '__main__':
    main()
