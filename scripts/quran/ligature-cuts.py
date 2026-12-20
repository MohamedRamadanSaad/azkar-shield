"""
Finds every tajweed-coloured word (on the mushaf pages and in the ayah menu) that Android would draw differently from the plain word (Mohamed,
20 Dec: «إِلَّآ», «أَلَآ», «لَا» drawn as a lam and an alef apart). Android shapes each coloured span
of a nested Text on its own; the app adds U+200D on both sides of a cut between joining letters
(joinedPieces in src/domain/tajweed.ts). Here each word of every mushaf line is shaped whole with
HarfBuzz and the KFGQPC font, then piece by piece the same way, and the glyphs are compared: any
difference (a ligature lost, a lam-alef split, a mark drawn on a dotted circle) is a wrong drawing.

  python3 scripts/quran/ligature-cuts.py [out.json]
  python3 scripts/quran/ligature-cuts.py --sample    writes scripts/quran/ligature-sample.json: for each
      coloured word of sample.json, the places a colour may not cut (HarfBuzz), for the jest test

The pieces are those of src/domain/tajweed.ts itself (compiled with tsc and run with node).
"""
import json, sqlite3, sys, collections, os, subprocess, unicodedata
import uharfbuzz as hb

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
font = hb.Font(hb.Face(open(os.path.join(ROOT, 'assets/fonts/KFGQPC-Hafs-V30.ttf'), 'rb').read()))
ZWJ = '\u200d'

def glyphs(text):
    """The glyphs the font draws for a text, by name: the joiner's zero-width glyph left out."""
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font, buf, {})
    return [font.glyph_to_string(i.codepoint) for i, p in zip(buf.glyph_infos, buf.glyph_positions) if not (font.glyph_to_string(i.codepoint) in ('space', 'zerojoin') and p.x_advance == 0)]

def family(name):
    """A glyph's letter, without the calligraphic variant the font picks by context (.init, .zz04…)."""
    return name.split('.')[0]

def words():
    db = sqlite3.connect(os.path.join(ROOT, 'assets/quran/quran.db'))
    for page, line, shown, taj in db.execute("select page, line, coalesce(shown, pieces), tajweed from mushaf where riwaya='hafs' and kind='txt' and tajweed is not null order by page, line"):
        pieces = json.loads(shown); runs_all = json.loads(taj)
        for k, (g, text) in enumerate(pieces):
            runs = runs_all[k] if k < len(runs_all) else []
            at = 0
            for w in text.split(' '):
                frm = at; at += len(w) + 1
                if not w: continue
                rr = [[max(s, frm) - frm, min(e, frm + len(w)) - frm, r] for s, e, r in runs if e > frm and s < frm + len(w)]
                if rr: yield page, line, g, w, rr
    # The ayah menu: each ayah's own text with its spans (line 0).
    texts = dict(db.execute("select g, text from ayahs where riwaya='hafs'").fetchall())
    for g, spans in db.execute('select g, spans from tajweed'):
        runs = json.loads(spans)
        at = 0
        for w in texts[g].split(' '):
            frm = at; at += len(w) + 1
            if not w: continue
            rr = [[max(s, frm) - frm, min(e, frm + len(w)) - frm, r] for s, e, r in runs if e > frm and s < frm + len(w)]
            if rr: yield 0, 0, g, w, rr

def sample():
    """For each coloured word of the sample pages: where one cut would change the drawing."""
    sys.path.insert(0, os.path.dirname(__file__))
    import ligature_safe as L
    data = json.load(open(os.path.join(ROOT, 'scripts/quran/sample.json'), encoding='utf-8'))
    out = {}
    for p in data['pages']:
        for l in p['lines']:
            if 'j' not in l:
                continue
            for k, (_, text) in enumerate(l.get('d') or l['p']):
                runs = l['j'][k] if k < len(l['j']) else []
                at = 0
                for w in text.split(' '):
                    frm = at
                    at += len(w) + 1
                    if not w or w in out or not any(e > frm and s < frm + len(w) for s, e, _ in runs):
                        continue
                    whole = L.drawn([w])
                    out[w] = [c for c in range(1, len(w)) if not L.safe_cut(w, c, whole)]
    open(os.path.join(ROOT, 'scripts/quran/ligature-sample.json'), 'w', encoding='utf-8').write(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n')
    print('sample words', len(out), 'with a place a colour may not cut', sum(1 for v in out.values() if v))

def main():
    args = sys.argv[1:]
    if args == ['--sample']:
        return sample()
    ws = list(words())
    # The app's own pieces, from its TypeScript (tsx runs it), for every word at once.
    import tempfile
    tmp = tempfile.mkdtemp(prefix='ligature-')
    subprocess.run([os.path.join(ROOT, 'node_modules/.bin/tsc'), os.path.join(ROOT, 'src/domain/tajweed.ts'), '--outDir', tmp, '--module', 'commonjs', '--target', 'es2020', '--skipLibCheck', '--ignoreConfig'], check=True)
    js = "const t=require(process.argv[1]);let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>process.stdout.write(JSON.stringify(JSON.parse(s).map(([w,r])=>t.joinedPieces(t.tajweedPieces(w,r))))))"
    pieces = json.loads(subprocess.run(['node', '-e', js, os.path.join(tmp, 'tajweed.js')], input=json.dumps([[w, rr] for _, _, _, w, rr in ws]), capture_output=True, text=True, check=True).stdout)
    subprocess.run(['rm', '-rf', tmp])
    bad = []
    variants = 0
    by = collections.Counter()
    for (page, line, g, w, rr), ps in zip(ws, pieces):
        whole = glyphs(w)
        parts = [x for p, _ in ps for x in glyphs(p)]
        if sorted(whole) != sorted(parts): variants += 1
        # A different letter or ligature (not only another calligraphic variant of the same letter).
        # A piece that starts with a mark draws it apart from its letter.
        lone_mark = any(p.lstrip(ZWJ)[:1] and unicodedata.category(p.lstrip(ZWJ)[0]) == 'Mn' for p, _ in ps)
        if lone_mark or sorted(map(family, whole)) != sorted(map(family, parts)):
            bad.append({'page': page, 'line': line, 'g': g, 'word': w, 'pieces': [p for p, _ in ps]})
            # The letters at each cut that changed: name them by the two base letters around it.
            for i in range(len(ps) - 1):
                a = ps[i][0].rstrip(ZWJ); b = ps[i + 1][0].lstrip(ZWJ)
                la = [c for c in a if '\u0620' <= c <= '\u064a' or c == '\u0671']
                lb = [c for c in b if '\u0620' <= c <= '\u064a' or c == '\u0671']
                by[(la[-1] if la else '?') + '|' + (lb[0] if lb else '?')] += 1
    print('coloured words', len(ws), 'with another letter or ligature', len(bad), '(another calligraphic variant only:', variants - len(bad), ')')
    for k, v in by.most_common(40): print(repr(k), v)
    if args: json.dump(bad, open(args[0], 'w'), ensure_ascii=False, indent=0)

main()
