#!/usr/bin/env python3
"""
The coloured tajweed layer for Hafs: cpfair/quran-tajweed's rules, placed letter by letter on the
King Fahd Complex's text. Run after mushaf.py, before build.mjs:

    python3 scripts/quran/tajweed.py

Source: https://github.com/cpfair/quran-tajweed (commit 496f71c, 12 Oct 2021), its file
output/tajweed.hafs.uthmani-pause-sajdah.json copied unchanged into source/cpfair-tajweed/, licence
CC BY 4.0. The rules were found by decision trees (automatic, not checked by a reciter) and are
given as letter positions in Tanzil's Uthmani text of 2017, not the Complex's text. So:

1. The 2017 text is rebuilt from Tanzil's text kept here (source/quran-uthmani.xml): that file had
   the basmala before the first ayah of every sura but 1 and 9, no pause marks (each was a space and
   a mark), and no tatweel before the small alif (U+0670) or the small ya (U+06E7). Other tatweels
   differ ayah by ayah, so for each ayah the ones the 2017 text lacked are found from the rules
   themselves: every rule's first letter must be one of the letters that rule starts on.
2. That text is aligned letter by letter with the Complex's (the ayah as the app stores it), with
   the few differences of writing between the two made equal for the comparison only (sukun forms,
   the small rounded zero, dotless ya, open tanween, iqlab's small meem).
3. A rule is kept only if all its letters are matched and its first letter, on the Complex's side
   too, is one that rule starts on. One rule that fails leaves the whole ayah uncoloured: no guess.

Output: tajweed.json ({"rules": [...], "source_sha256": ..., "ayahs": {g: [[start, end, rule]]}},
positions in the ayah's own text as stored) and tajweed-report.md (counts and every ayah left
uncoloured). The Quran text is never changed.
"""
import difflib
import hashlib
import json
import re
import sys
import unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCE = HERE / 'source'
CPFAIR = SOURCE / 'cpfair-tajweed' / 'tajweed.hafs.uthmani-pause-sajdah.json'
PINNED = (HERE / 'TAJWEED_CHECKSUM').read_text().strip()

# The rules, in the order the app numbers them (and colours them: src/domain/tajweed.ts).
RULES = [
    'madd_6', 'madd_muttasil', 'madd_munfasil', 'madd_246', 'madd_2',
    'ghunnah', 'ikhfa', 'ikhfa_shafawi', 'iqlab', 'idghaam_ghunnah', 'idghaam_shafawi',
    'idghaam_no_ghunnah', 'idghaam_mutajanisayn', 'idghaam_mutaqaribayn',
    'qalqalah', 'hamzat_wasl', 'lam_shamsiyyah', 'silent',
    # Added here, not in cpfair's data (hafs-reviewer, 19 Dec): the small idgham of two like letters
    # other than nun and mim («أَقُل لَّكُمۡ»), found from the Complex's own writing (see MITHLAYN).
    'idghaam_mithlayn',
]
HARAKAT = '\u064e\u064f\u0650'
TANWEEN = '\u064b\u064c\u064d'
# The letters each rule's span can start on, in either text.
FIRST = {
    'hamzat_wasl': 'ٱ', 'lam_shamsiyyah': 'ل',
    'madd_2': '\u0670ۥۦۧ', 'madd_246': 'يوا\u0670ىۥ', 'madd_6': 'اآ\u0670مسلصوعقكنحطهيرض',
    'madd_munfasil': 'اآوى\u0670ۥۦي', 'madd_muttasil': 'اآ\u0670وىي',
    'silent': 'اويىصۥ', 'ghunnah': 'نم', 'qalqalah': 'بدجقط',
    'ikhfa': 'ن' + TANWEEN + 'ۭۢ', 'ikhfa_shafawi': 'م', 'idghaam_shafawi': 'م',
    'idghaam_ghunnah': 'ن' + TANWEEN, 'idghaam_no_ghunnah': 'ن' + TANWEEN,
    # The Complex writes the iqlab tanween as a haraka with a small meem.
    'iqlab': 'ۭۢن' + TANWEEN + HARAKAT,
    'idghaam_mutajanisayn': 'دتذثبط', 'idghaam_mutaqaribayn': 'لق',
}
# On the Complex's side a span may also start on its own forms of sukun and open tanween.
COMPLEX_EXTRA = '\u0652\u08f0\u08f1\u08f2\u06e1'
PAUSE = '\u06d6\u06d7\u06d8\u06d9\u06da\u06db\u06dc'
TATWEEL = '\u0640'


def fail(msg):
    sys.exit(f'tajweed.py: {msg}')


def sha(b):
    return hashlib.sha256(b).hexdigest()


# --- The sources -----------------------------------------------------------------------------
raw_source = CPFAIR.read_bytes()
if sha(raw_source) != PINNED:
    fail(f'{CPFAIR.name} is not the pinned copy (TAJWEED_CHECKSUM)')
annotations = json.loads(raw_source)
if len(annotations) != 6236:
    fail('expected 6236 ayahs in the cpfair file')

tanzil_root = ET.parse(SOURCE / 'quran-uthmani.xml').getroot()
tanzil = {(int(s.get('index')), int(a.get('index'))): a.get('text') for s in tanzil_root.iter('sura') for a in s.iter('aya')}

# The Complex's ayahs exactly as build.mjs stores them (textOf over the joined pieces).
mushaf = json.loads((HERE / 'mushaf.json').read_text())
joined = [''] * 6236
for p in mushaf:
    for l in p['lines']:
        if l['k'] == 'txt':
            for g, t in l['p']:
                joined[g] += t


def text_of(r):
    r = re.sub(r'^\s*۞\s*', '', r)
    r = re.sub(r' ۝[٠-٩]+\s*$', '', r)
    return r.strip()


complex_text = [text_of(r) for r in joined]
starts, total = [], 0
for s in range(1, 115):
    starts.append(total)
    total += sum(1 for (su, _a) in tanzil if su == s)
if total != 6236:
    fail('Tanzil text: expected 6236 ayahs')
BASMALA = tanzil[(1, 1)]


# --- 1. The 2017 text --------------------------------------------------------------------------
def tanzil_2017(sura, aya):
    x = tanzil[(sura, aya)]
    if aya == 1 and sura not in (1, 9):
        x = BASMALA + ' ' + x
    x = x.replace(TATWEEL + '\u0670', '\u0670').replace(TATWEEL + '\u06e7', '\u06e7')
    return re.sub(' [' + PAUSE + ']', '', x)


def tatweel_choices(x, anns):
    """Ways to drop tatweels from x so every rule starts on one of its letters, fewest drops first.

    Two ways with as many drops can differ in which tatweels they drop, so each is kept (keyed by the
    drops and the last one): keeping only the first could keep a wrong one that happens to pass.
    """
    tatweels = [i for i, c in enumerate(x) if c == TATWEEL]
    states = {(0, -1): []}  # (dropped so far, last dropped) -> the dropped positions
    for a in sorted(anns, key=lambda a: a['start']):
        nxt = {}
        for (dropped, _last), dl in states.items():
            options = [(dropped, dl)]
            acc = list(dl)
            for u in tatweels:
                if u in dl or (dl and u <= dl[-1]):
                    continue
                acc = acc + [u]
                options.append((dropped + 1, acc))
            for o, opt in options:
                i = a['start'] + o
                if (opt and opt[-1] >= i) or i >= len(x):
                    continue
                key = (o, opt[-1] if opt else -1)
                if x[i] in FIRST[a['rule']] and key not in nxt:
                    nxt[key] = opt
        states = nxt
        if not states:
            return []
    return [dl for _k, dl in sorted(states.items())]


# --- 2. Letter by letter -----------------------------------------------------------------------
def norm_tanzil(ch):
    return {'\u0652': 'S', '\u06df': 'Z', '\u0649': 'Y', '\u064a': 'Y'}.get(ch, ch)


def norm_complex(ch):
    return {'\u06e1': 'S', '\u0652': 'Z', '\u0649': 'Y', '\u064a': 'Y', '\u08f0': '\u064b', '\u08f1': '\u064c', '\u08f2': '\u064d'}.get(ch, ch)


IQLAB = {'\u064b': '\u064e', '\u064c': '\u064f', '\u064d': '\u0650'}


def letters(t, norm):
    """The letters of t to compare, each with its index in t (tatweels left out).

    The marks after a letter are compared in one fixed order: the two texts sometimes write the same
    marks in another order (the hamza above and the tanween in شَيۡـًٔا), which is the same letter.
    """
    idx = [i for i, ch in enumerate(t) if ch != TATWEEL]
    chars = []
    for p, i in enumerate(idx):
        ch = norm(t[i])
        after = t[idx[p + 1]] if p + 1 < len(idx) else ''
        if ch in IQLAB and after in '\u06e2\u06ed':  # iqlab: the tanween's second stroke as a small meem
            ch = IQLAB[ch]
        chars.append((ch, i))
    out, at, k = [], [], 0
    while k < len(chars):
        j = k + 1
        while j < len(chars) and unicodedata.category(t[chars[j][1]]) == 'Mn':
            j += 1
        group = [chars[k]] + sorted(chars[k + 1:j])
        out += [c for c, _ in group]
        at += [i for _, i in group]
        k = j
    return out, at


# Spans the data gets wrong in a way a learner would see (Quran review, 18 Dec), left uncoloured; reported
# upstream. Each is the rule in one word of one ayah, the word named by its letters without marks.
EXCLUDE = [
    (2, 245, 'silent', 'ويبصط'),           # وَيَبۡصُۜطُ: the sad is read as sin, not silent
    (7, 69, 'silent', 'بصطة'),             # بَصۜۡطَةً: likewise
]
BARE = re.compile('[^\u0621-\u064a\u0671]')


def word_at(t, i):
    a = t.rfind(' ', 0, i) + 1
    b = t.find(' ', i)
    return BARE.sub('', t[a:] if b < 0 else t[a:b]).replace('ٱ', 'ا')


def excluded(kt, lo, sura, aya, rule):
    return any(s == sura and a == aya and r == rule and word_at(kt, lo) == w for s, a, r, w in EXCLUDE)


# Spans the data names with the wrong rule, given the right one (hafs-reviewer, 19 Dec): the madd
# before a hamza in the same word is muttasil (the data had munfasil). Each is one rule on given letters
# of one word of one ayah. In ٱلسُّوٓأَىٰٓ (30:10) only the first madd («وٓ») is muttasil; the second, «ىٰٓ»
# before «أَن», stays munfasil as the data has it.
RECLASS = [
    (5, 29, 'madd_munfasil', 'تبوأ', 'وٓ', 'madd_muttasil'),     # تَبُوٓأَ
    (28, 76, 'madd_munfasil', 'لتنوأ', 'وٓ', 'madd_muttasil'),   # لَتَنُوٓأُ
    (30, 10, 'madd_munfasil', 'السوأى', 'وٓ', 'madd_muttasil'),  # ٱلسُّوٓأَىٰٓ
]
# The munfasil «حكمي» (hafs-reviewer, 19 Dec): the first madd of يَٰٓـَٔادَمُ and هَٰٓؤُلَآءِ is the «يا» of
# calling and the «ها» of tanbih before a hamza, as in يَٰٓأَيُّهَا and هَٰٓأَنتُمۡ, which the data already
# makes munfasil. The data made these two words' first madd muttasil; their second madd («لَآءِ») is muttasil.
HUKMI = ('يادم', 'هؤلاء')
MADDA = '\u0670\u0653'


def word_span(t, i):
    a = t.rfind(' ', 0, i) + 1
    b = t.find(' ', i)
    return a, (len(t) if b < 0 else b)


def mend(kt, sura, aya, spans):
    """The reviewer's corrections, on the spans of one coloured ayah (positions in kt)."""
    out = []
    for lo, hi, r in spans:
        rule = RULES[r]
        for s, a, frm, w, lt, to in RECLASS:
            if s == sura and a == aya and frm == rule and word_at(kt, lo) == w and kt[lo:hi] == lt:
                rule = to
        if rule == 'madd_muttasil':
            w0, _w1 = word_span(kt, lo)
            bare = word_at(kt, lo).replace(TATWEEL, '')
            if any(bare.endswith(h) for h in HUKMI) and kt[lo:lo + 2] == MADDA and kt.find('\u0670', w0) == lo:
                rule = 'madd_munfasil'
        out.append([lo, hi, RULES.index(rule)])
    for lo, hi in mithlayn(kt):
        if not any(a < hi and b > lo for a, b, _r in out):
            out.append([lo, hi, RULES.index('idghaam_mithlayn')])
    return sorted(out)


# The small idgham of like letters (not nun or mim, which the ghunnah rules cover): a letter the Complex
# writes bare (no sukun: it is not read) before the same letter with shadda, in the next word or the same
# one («أَقُل لَّكُمۡ», «يُدۡرِككُّم»), or a waw before a silent alif and a waw with shadda («عَصَواْ وَّكَانُواْ»).
# Not the lam of «ٱل» before a lam (lam of the article: lam_shamsiyyah), and not ya: the one bare ya before
# a ya with shadda (بِأَييِّكُمُ, 68:6) is a letter of the rasm that is not read, not an idgham. The bare letter
# is coloured, as the data colours the first letter of the mutajanisayn.
MITHLAYN_LETTERS = 'بتثجحخدذرزسشصضطظعغفقكلهو'
SHADDA = '\u0651'


def mithlayn(kt):
    found = []
    for i, ch in enumerate(kt):
        if ch not in MITHLAYN_LETTERS or (i > 0 and kt[i - 1] == 'ٱ'):
            continue
        j = i + 1
        if ch == 'و' and kt[j:j + 2] == 'ا\u0652':
            j += 2
        k = j
        while k < len(kt) and kt[k] in PAUSE + ' ':
            k += 1
        if k == i + 1 or (k > j and ' ' in kt[j:k]):
            if k < len(kt) and kt[k] == ch and SHADDA in kt[k + 1:k + 3]:
                found.append((i, i + 1))
    return found


def place(sura, aya, anns):
    g = starts[sura - 1] + aya - 1
    kt = complex_text[g]
    x = tanzil_2017(sura, aya)
    lead = len(BASMALA) + 1 if aya == 1 and sura not in (1, 9) else 0
    choices = tatweel_choices(x, anns)
    if not choices:
        return g, None, 'the 2017 Tanzil text'
    b, bi = letters(kt, norm_complex)
    for dl in choices:
        dropped = set(dl)
        s = ''.join(ch for i, ch in enumerate(x) if i not in dropped)
        a, ai = letters(s[lead:], norm_tanzil)
        m = difflib.SequenceMatcher(None, a, b, autojunk=False)
        to_complex = {}
        for blk in m.get_matching_blocks():
            for j in range(blk.size):
                to_complex[ai[blk.a + j]] = bi[blk.b + j]
        spans, ok = [], True
        for an in anns:
            s0, e0 = an['start'] - lead, an['end'] - lead
            if e0 <= 0:
                continue  # in the basmala the file puts before the first ayah
            chars = [i for i in range(max(s0, 0), e0) if s[lead + i] != TATWEEL]
            if not chars or any(i not in to_complex for i in chars):
                ok = False
                break
            ks = [to_complex[i] for i in chars]
            lo, hi = min(ks), max(ks) + 1
            if kt[lo] not in FIRST[an['rule']] and kt[lo] not in COMPLEX_EXTRA:
                ok = False
                break
            # A silent letter carries the Complex's mark for it (sukun-shaped U+0652, or the dagger alif after
            # the waw of الصلوٰة): otherwise the span sits on the wrong letter (كَانُواْ coloured on «وا»).
            if an['rule'] == 'silent' and not excluded(kt, lo, sura, aya, 'silent') and (lo + 1 >= len(kt) or kt[lo + 1] not in '\u0652\u0670'):
                ok = False
                break
            spans.append([lo, hi, RULES.index(an['rule'])])
        if ok:
            kept = []
            for lo, hi, r in sorted(spans):
                if excluded(kt, lo, sura, aya, RULES[r]):
                    continue
                # The pause marks inside a span stay ink-coloured (Quran review, 18 Dec): split around them.
                start = lo
                for i in range(lo, hi + 1):
                    if i == hi or kt[i] in PAUSE:
                        # A piece starts and ends on a letter or mark, not on the space after the pause mark.
                        a, b = start, i
                        while a < b and kt[a] == ' ':
                            a += 1
                        while b > a and kt[b - 1] == ' ':
                            b -= 1
                        if b > a:
                            kept.append([a, b, r])
                        start = i + 1
            return g, mend(kt, sura, aya, kept), None
    return g, None, 'the Complex text'


ayahs, uncoloured, unmatched = {}, [], []
for r in annotations:
    g, spans, why = place(r['surah'], r['ayah'], r['annotations'])
    if spans is None:
        uncoloured.append((r['surah'], r['ayah'], why))
        unmatched.append(g)
    elif spans:
        ayahs[str(g)] = spans

coloured = 6236 - len(uncoloured)
MITH_COUNT = sum(1 for sp in ayahs.values() for _lo, _hi, r in sp if RULES[r] == 'idghaam_mithlayn')
HUKMI_COUNT = sum(
    1 for g, sp in ayahs.items() for lo, _hi, r in sp
    if RULES[r] == 'madd_munfasil' and any(word_at(complex_text[int(g)], lo).replace(TATWEEL, '').endswith(h) for h in HUKMI)
)
(HERE / 'tajweed.json').write_text(
    json.dumps({'rules': RULES, 'source_sha256': PINNED, 'coloured': coloured, 'unmatched': sorted(unmatched), 'ayahs': ayahs}, ensure_ascii=False, separators=(',', ':')) + '\n'
)
report = [
    '# التجويد الملوّن: مطابقة بيانات cpfair على نص المجمع',
    '',
    'يولّده `scripts/quran/tajweed.py`. الآية التي لا يتطابق فيها حكم واحد حرفًا بحرف لا يُلوَّن فيها شيء.',
    '',
    f'- آيات ملوّنة: {coloured} من 6236',
    f'- آيات بلا تلوين: {len(uncoloured)}',
    '',
]
for s, a, why in uncoloured:
    report.append(f'- {s}:{a} — لم تُطابق {"نص تنزيل لعام 2017" if why.startswith("the 2017") else "نص المجمع"}')
report += [
    '',
    '## مواضع تُركت بلا تلوين لأن البيانات أخطأت فيها (مراجعة القرآن، 18 ديسمبر، وتُبلَّغ للمشروع)',
    '',
    '- 2:245 وَيَبۡصُۜطُ، و7:69 بَصۜۡطَةً: الصاد تُقرأ سينًا، والبيانات جعلتها حرفًا لا يُنطق.',
    '',
    '## ما صُحّح في البيانات (مراجع حفص، 19 ديسمبر)',
    '',
    '- 5:29 تَبُوٓأَ، و28:76 لَتَنُوٓأُ، و30:10 ٱلسُّوٓأَىٰٓ (مدّها الأول): مدّها متصل، والبيانات جعلته منفصلًا. والمد الثاني في 30:10، «ىٰٓ» قبل «أَن»، منفصل كما في البيانات.',
    f'- المد الأول في يَٰٓـَٔادَمُ وهَٰٓؤُلَآءِ منفصل حكمي كـيَٰٓأَيُّهَا، والبيانات جعلته متصلًا: {HUKMI_COUNT} موضعًا.',
    f'- إدغام المثلين الصغير في غير النون والميم أُضيف من رسم المجمع: {MITH_COUNT} موضعًا.',
    '',
    'وعلامات الوقف داخل حكم تبقى بلون الحبر. والأحكام التي بين آيتين لا تُلوَّن، لأن البيانات لكل آية وحدها.',
]
(HERE / 'tajweed-report.md').write_text('\n'.join(report) + '\n')
print(f'tajweed: {coloured} ayahs coloured, {len(uncoloured)} left uncoloured, {HUKMI_COUNT} hukmi munfasil, {MITH_COUNT} mithlayn')
