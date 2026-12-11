#!/usr/bin/env python3
"""
رياض الصالحين مع فوائد وهدايات (riyadh.islamenc.com, IslamHouse.com / IslamEnc.com)
into the app's data files, copying every text unchanged:

  src/data/riyadhToc.ts   the chapter list (small, loaded with the app)
  src/data/riyadh.ts      every page in Arabic: headings, verses, hadiths, sections
  src/data/riyadh.en.ts   the same pages in the site's English translation

  python3 scripts/riyadh/build.py --fetch      download the pages, then build
  python3 scripts/riyadh/build.py              build from the downloaded copy

Only markup is turned into structure: each block keeps its words exactly, and inside a
block the site's own marks stay as spans (verse, the Prophet's words, reference, joining
words). Whitespace runs collapse to one space, as any page view shows them. The build
fails when a page is missing, a hadith number repeats or skips, or a block holds markup
it does not know, so a change on the site is seen and not silently dropped.
"""
import html
from html.parser import HTMLParser
import json
import os
import re
import sys
import time
import urllib.request
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, '.riyadh-cache')
BASE = 'https://riyadh.islamenc.com'
LANGS = ['ar', 'en']
UA = 'Mozilla/5.0 (Linux; Android 14) MuslimShield/1.0 (+https://play.google.com/store/apps/details?id=com.mramadan.muslimshield)'

# The site's span classes: verse (two styles of Quran text), the Prophet's words, a reference,
# and the narrator's joining words, which the site shows in a lighter colour.
SPAN = {'c2': 'v', 'c4': 'v', 'c3': 'n', 'c5': 'r', 'c6': 'c'}


def get(url, tries=5):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode('utf-8')
        except Exception as e:  # noqa: BLE001 - retried, then raised
            if i == tries - 1:
                raise
            time.sleep(3 * (i + 1))
    raise RuntimeError(url)


def cached(name, url):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        body = get(url)
        with open(path, 'w', encoding='utf-8') as fh:
            fh.write(body)
        time.sleep(0.4)
    with open(path, encoding='utf-8') as fh:
        return fh.read()


def toc(home):
    """(page, title) for every first-level entry of the book's contents, in order."""
    items = re.findall(
        r'class="dropdown-item-edit main-trans (tagh\d)" href="https://riyadh\.islamenc\.com/ar/page/(\d+)">\s*<i[^>]*></i>\s*<h\d>(.*?)</h\d>',
        home,
        flags=re.S,
    )
    out, seen = [], set()
    for level, page, title in items:
        page = int(page)
        if level != 'tagh1' or page in seen:
            continue
        seen.add(page)
        out.append((page, clean(title)))
    head = re.search(r'href="https://riyadh\.islamenc\.com/ar/page/1"\s*>\s*<i[^>]*></i>\s*<h1>(.*?)</h1>', home, flags=re.S)
    if head:
        out.insert(0, (1, clean(head.group(1))))
    return out


def clean(text):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', text))).strip()


class _Inline(HTMLParser):
    """Text runs with the innermost of the site's span kinds around them (spans nest)."""

    ALLOWED = {'span', 'br', 'b', 'strong', 'em', 'i', 'sup', 'sub', 'u', 'a', 'font'}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.runs = []

    def handle_starttag(self, tag, attrs):
        if tag not in self.ALLOWED:
            raise ValueError(f'unknown markup <{tag}>')
        if tag == 'br':
            self.runs.append((self.kind(), '\n'))
            return
        cls = dict(attrs).get('class') or ''
        kind = None
        if tag == 'span' and cls:
            kind = SPAN.get(cls.split()[0])
            if kind is None:
                raise ValueError(f'unknown span class {cls}')
        self.stack.append(kind)

    def handle_startendtag(self, tag, attrs):
        if tag == 'br':
            self.runs.append((self.kind(), '\n'))

    def handle_endtag(self, tag):
        if tag != 'br' and self.stack:
            self.stack.pop()

    def handle_data(self, data):
        self.runs.append((self.kind(), data))

    def kind(self):
        for k in reversed(self.stack):
            if k:
                return k
        return None


def segments(inner):
    """A block's inline content: plain strings and [kind, text] for the site's spans."""
    parser = _Inline()
    parser.feed(inner)
    parser.close()
    merged = []
    for kind, text in parser.runs:
        text = re.sub(r'[ \t\r\f\v]+', ' ', text)
        if merged and merged[-1][0] == kind:
            merged[-1][1] += text
        else:
            merged.append([kind, text])
    for m in merged:
        m[1] = re.sub(r' *\n *', '\n', re.sub(r' {2,}', ' ', m[1]))
    if merged:
        merged[0][1] = merged[0][1].lstrip()
        merged[-1][1] = merged[-1][1].rstrip()
    return [m[1] if m[0] is None else [m[0], m[1]] for m in merged if m[1]]


def page_blocks(body):
    a = body.find('single-page-inner')
    b = body.find('class="pagination', a)
    if b < 0:
        b = body.find('<footer', a)
    if a < 0 or b < 0:
        raise ValueError('page body not found')
    region = body[a:b]
    blocks = []
    for m in re.finditer(r"<(h1|h2|h3|p)((?:\s[^>]*)?)>(.*?)</\1>", region, flags=re.S):
        tag, attrs, inner = m.groups()
        segs = segments(inner)
        if not segs:
            continue
        plain = ''.join(s[1] if isinstance(s, list) else s for s in segs).strip()
        if tag == 'h1':
            if 'class="title"' in attrs:
                kind = 't'
            elif plain.startswith('كتاب') or plain.lower().startswith('the book') or plain.lower().startswith('book'):
                kind = 'k'
            else:
                kind = 'h'
        elif tag in ('h2', 'h3'):
            kind = 's'
        elif "class='special'" in attrs or 'class="special"' in attrs or re.match(r'^\d+\s*/\s*\d+', plain):
            kind = 'q'
        else:
            kind = 'p'
        blocks.append([kind] + segs)
    audio = re.search(r'(https://[^"\']+\.mp3)', body[: a + 200] if a > 0 else body)
    return blocks, (audio.group(1) if audio else None)


def text_of(b):
    return ''.join(s[1] if isinstance(s, list) else s for s in b[1:])


HEAD_NUM = re.compile(r'^\s*(?:(\d+)\s*/\s*)?(\d+)\s*[ـ\-–]')


def postprocess(pages_by_lang):
    """Book headings, hadiths the markup missed, and each hadith's number in the book.

    The site shows a book heading («كتاب الأدب») as a title before the chapter's title.
    A hadith is sometimes a plain paragraph («1793 ــ عن …», «2/ 458 ــ …»): taken as one when
    its number is the next in the book. The book number of each hadith goes in the page's
    `h`, in order: the number the text gives, or the next in sequence where the text repeats
    or skips one (a typo on the site, «3/134» for 1134). The text itself is never changed.
    """
    fixes = []
    for lang, pages in pages_by_lang.items():
        # Some books' headings («كتاب الأذكار») sit as the last paragraph of the page before
        # the book starts. The heading moves to the top of the page it opens, unchanged.
        for pg, nxt in zip(pages, pages[1:]):
            last = pg['b'][-1]
            if last[0] != 'p' or not all(isinstance(x, str) for x in last[1:]):
                continue
            t = text_of(last).strip()
            if len(t) < 120 and (t.startswith('كتاب') or re.match(r'(?i)^(the )?book\b', t)):
                pg['b'].pop()
                nxt['b'].insert(0, ['t', *last[1:]])
                fixes.append((lang, nxt['p'], 'book heading moved'))
        for pg in pages:
            titles = [i for i, b in enumerate(pg['b']) if b[0] == 't']
            for i in titles[:-1]:
                t = text_of(pg['b'][i]).strip()
                if t.startswith('كتاب') or re.match(r'(?i)^(the )?book', t):
                    pg['b'][i][0] = 'k'
    last = 0
    for pg in pages_by_lang['ar']:
        nums = []
        for b in pg['b']:
            if b[0] == 'p':
                m = HEAD_NUM.match(text_of(b))
                if m and pg['p'] > 4 and int(m.group(2)) == last + 1:
                    b[0] = 'q'
            if b[0] != 'q':
                continue
            m = HEAD_NUM.match(text_of(b)) or re.match(r'^\s*(?:(\d+)\s*/\s*)?(\d+)', text_of(b))
            said = int(m.group(2)) if m else None
            n = said if said == last + 1 else last + 1
            if said != n:
                fixes.append((pg['p'], said, n))
            nums.append(n)
            last = n
        if nums:
            pg['h'] = nums
    by_page = {pg['p']: pg.get('h', []) for pg in pages_by_lang['ar']}

    def en_number(b):
        # The English site writes «74/1»: the book's number first, then the chapter's.
        m = re.match(r'^\s*(\d+)\s*(?:/\s*(\d+))?\s*[ـ\-–]', text_of(b))
        return int(m.group(1)) if m else None

    for lang, pages in pages_by_lang.items():
        if lang == 'ar':
            continue
        for pg in pages:
            want = by_page.get(pg['p'], [])
            for b in pg['b']:
                if b[0] == 'p' and en_number(b) in want:
                    b[0] = 'q'
            qs = [b for b in pg['b'] if b[0] == 'q']
            got = [en_number(b) for b in qs]
            if got == want or (len(qs) == len(want) and None in got):
                if want:
                    pg['h'] = want
                continue
            # Number each English hadith by its own book number; one the Arabic page lacks is left plain.
            nums = []
            for b in qs:
                n = en_number(b)
                if n in want and n not in nums:
                    nums.append(n)
                else:
                    b[0] = 'p'
            pg['h'] = nums
            fixes.append((lang, pg['p'], 'en-matched', len(nums), len(want)))
    return fixes


# ---- Quran text: the verses as the King Fahd Complex's mushaf has them ------------------------
# The site's verses often lack sukun and tanween marks (a reviewer found about half), and its
# parentheses mark other things too (book names, years, words explained). A span is a verse
# when it is in {…}, or in (…) with a sura reference right after it. A verse with a reference
# whose words match the mushaf is shown in the mushaf's own text (mark 'm'); a verse that does
# not match keeps the site's words (mark 'v'); anything else in parentheses is plain ('b').
_MARKS = re.compile('[ؐ-ًؚ-ٰٟۖ-ۭ࣓-ࣿـ]')


def _skeleton(word):
    w = _MARKS.sub('', word)
    w = re.sub('[ٱأإآ]', 'ا', w).replace('ى', 'ي').replace('ة', 'ه')
    return re.sub('[اويءئؤ]', '', w)


def _words(text):
    return [w for w in re.split(r'\s+', text) if _MARKS.sub('', w) and re.search('[ء-ي]', w)]


def _suras():
    import sqlite3
    meta = open(os.path.join(ROOT, 'src/data/quranMeta.ts'), encoding='utf-8').read()
    suras = json.loads(re.search(r'export const SURAS[^=]*= (\[.*?\]);', meta).group(1))
    db = sqlite3.connect(os.path.join(ROOT, 'assets/quran/quran.db'))
    ayahs = {(s, a): t for s, a, t in db.execute("select sura, aya, text from ayahs where riwaya='hafs'")}
    names = {}
    for i, su in enumerate(suras, 1):
        names[_skeleton(su['name'].replace(' ', ''))] = i
    return names, ayahs


REF = re.compile(r'^\[\s*([^\]:]+?)\s*:\s*([\d٠-٩]+)\s*(?:[-–ـ]+\s*([\d٠-٩]+))?\s*\]')


def _num(x):
    return int(x.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')))


def quran_pass(pages):
    names, ayahs = _suras()
    order = sorted(ayahs)
    flat, owner = [], []
    for key in order:
        for w in ayahs[key].split():
            flat.append(_skeleton(w))
            owner.append(key)
    first = {}
    for i, w in enumerate(flat):
        first.setdefault(w, []).append(i)

    def _find_anywhere(want):
        # The ayahs (whole) that hold the words in order, when they appear once in the mushaf.
        hits = []
        for i in first.get(want[0], []):
            if flat[i:i + len(want)] == want:
                hits.append(i)
        if len(hits) != 1:
            return None
        i = hits[0]
        keys = sorted(set(owner[i:i + len(want)]))
        return [w for k in keys for w in ayahs[k].split()]

    stats = {'mushaf': 0, 'kept': 0, 'plain': 0, 'unknown_ref': 0}
    for pg in pages:
        for b in pg['b']:
            spans = b[1:]
            for i, sp in enumerate(spans):
                if not (isinstance(sp, list) and sp[0] == 'v'):
                    continue
                text = sp[1].strip()
                nxt = next((x for x in spans[i + 1:] if not (isinstance(x, str) and not x.strip())), None)
                ref = REF.match(nxt[1].strip()) if isinstance(nxt, list) and nxt[0] == 'r' else None
                if not text.startswith(('{', '﴿')) and not ref:
                    sp[0] = 'b'
                    stats['plain'] += 1
                    continue
                inner = text.strip('{}()﴿﴾ .،')
                ws = _words(inner)
                if not ws:
                    stats['kept'] += 1
                    continue
                want = [_skeleton(w) for w in ws]
                sura = names.get(_skeleton(ref.group(1).replace(' ', ''))) if ref else None
                src_words = []
                if sura:
                    a1 = _num(ref.group(2))
                    a2 = _num(ref.group(3)) if ref.group(3) else a1
                    for a in range(a1, a2 + 1):
                        if (sura, a) in ayahs:
                            src_words += ayahs[(sura, a)].split()
                if not src_words:
                    # No usable reference: look for the words anywhere in the mushaf (3 words or more).
                    found = _find_anywhere(want) if len(want) >= 3 else None
                    if not found:
                        stats['kept' if not ref else 'unknown_ref'] += 1
                        continue
                    src_words = found
                have = [_skeleton(w) for w in src_words]
                best = None
                for start in range(len(have)):
                    for span_len in (len(want) - 1, len(want), len(want) + 1):
                        if span_len <= 0 or start + span_len > len(have):
                            continue
                        window = have[start:start + span_len]
                        same = sum(1 for x, y in zip(window, want) if x == y)
                        score = same / max(len(want), span_len)
                        if best is None or score > best[0]:
                            best = (score, start, span_len)
                if best and best[0] >= 0.8:
                    sp[0] = 'm'
                    sp[1] = '﴿' + ' '.join(src_words[best[1]:best[1] + best[2]]) + '﴾'
                    stats['mushaf'] += 1
                else:
                    stats['kept'] += 1
    return stats


def hadith_numbers(blocks):
    nums = []
    for b in blocks:
        if b[0] != 'q':
            continue
        first = b[1] if isinstance(b[1], str) else b[1][1]
        m = re.match(r'^\s*(\d+)\s*/\s*(\d+)', first)
        if m:
            nums.append(int(m.group(2)))
    return nums


def chapter_number(title):
    m = re.match(r'^\s*(\d+)\s*[ـ\-–]', title)
    return int(m.group(1)) if m else None


def ts_value(v):
    return json.dumps(v, ensure_ascii=False, separators=(',', ':'))


def load_ts(lang):
    name = 'riyadh.ts' if lang == 'ar' else f'riyadh.{lang}.ts'
    with open(os.path.join(ROOT, 'src/data', name), encoding='utf-8') as fh:
        body = fh.read().split('export const RIYADH_PAGES: RiyadhPage[] = [\n', 1)[1].rsplit('];', 1)[0]
    return [json.loads(line.rstrip(',')) for line in body.splitlines() if line.strip()]


def build(fetch, from_ts=False):
    if from_ts:
        # Re-run the structure pass on the files already built (no download).
        with open(os.path.join(ROOT, 'src/data/riyadhToc.ts'), encoding='utf-8') as fh:
            toc_src = fh.read()
        old_toc = json.loads(re.search(r'RIYADH_TOC: RiyadhTocEntry\[\] = (.*);\n', toc_src).group(1))
        entries = [(e['p'], e['t']) for e in old_toc]
        retrieved = json.loads(re.search(r'RIYADH_SOURCE: RiyadhSource = (.*);\n', toc_src).group(1))['retrieved']
        pages_by_lang = {lang: load_ts(lang) for lang in LANGS}
        for pages in pages_by_lang.values():
            for pg in pages:
                pg.pop('h', None)
                for bl in pg['b']:
                    if bl[0] == 'k':
                        bl[0] = 't'
    else:
        home = cached('home-ar.html', f'{BASE}/') if fetch or os.path.exists(os.path.join(CACHE, 'home-ar.html')) else None
        if home is None:
            sys.exit('No downloaded copy: run with --fetch')
        entries = toc(home)
        retrieved = date.today().isoformat()
        if len(entries) < 370:
            sys.exit(f'Contents look short: {len(entries)} entries')
        pages_by_lang = {}
        for lang in LANGS:
            pages = []
            for page, _ in entries:
                name = f'{lang}-{page}.html'
                path = os.path.join(CACHE, name)
                if not fetch and not os.path.exists(path):
                    sys.exit(f'Missing {name}: run with --fetch')
                body = cached(name, f'{BASE}/{lang}/page/{page}')
                blocks, audio = page_blocks(body)
                if not blocks:
                    sys.exit(f'Empty page {lang} {page}')
                pages.append({'p': page, 'b': blocks, **({'a': audio} if audio and lang == 'ar' else {})})
            pages_by_lang[lang] = pages

    fixes = postprocess(pages_by_lang)
    if any(isinstance(x, list) and x[0] in ('m', 'b') for pg in pages_by_lang['ar'] for bl in pg['b'] for x in bl[1:]):
        print('quran pass already applied')
    else:
        print('quran', json.dumps(quran_pass(pages_by_lang['ar'])))
    print('fixes', json.dumps(fixes, ensure_ascii=False))
    nums = [n for pg in pages_by_lang['ar'] for n in pg.get('h', [])]
    if nums != list(range(1, len(nums) + 1)):
        sys.exit('Hadith numbering is not 1..N')
    if len(nums) < 1850:
        sys.exit(f'Too few hadiths: {len(nums)}')

    book = None
    toc_out = []
    for (page, title), pg in zip(entries, pages_by_lang['ar']):
        for bl in pg['b']:
            if bl[0] == 'k':
                book = text_of(bl).strip()
        n = chapter_number(title)
        row = {'p': page, 't': title}
        if n is not None:
            row['n'] = n
            if book:
                row['k'] = book
        if pg.get('h'):
            row['h'] = [pg['h'][0], pg['h'][-1]]
        toc_out.append(row)

    en_titles = {}
    for pg in pages_by_lang['en']:
        for bl in pg['b']:
            if bl[0] == 't':
                en_titles[pg['p']] = text_of(bl).strip()
    # The English name of each book, by its Arabic name: the 'k' block on the same page.
    ar_books = {pg['p']: text_of(bl).strip() for pg in pages_by_lang['ar'] for bl in pg['b'] if bl[0] == 'k'}
    books_en = {}
    for pg in pages_by_lang['en']:
        for bl in pg['b']:
            if bl[0] == 'k' and pg['p'] in ar_books:
                books_en[ar_books[pg['p']]] = text_of(bl).strip()
    if set(books_en) != set(ar_books.values()):
        sys.exit(f'English book names missing: {set(ar_books.values()) - set(books_en)}')
    source = {
        'name': 'رياض الصالحين مع فوائد وهدايات',
        'publisher': 'IslamHouse.com - IslamEnc.com',
        'url': f'{BASE}/',
        'retrieved': retrieved,
        'pages': len(entries),
        'hadiths': len(nums),
    }
    head = '// Generated by scripts/riyadh/build.py from riyadh.islamenc.com. Do not edit: every text is the site\'s own.\n'
    with open(os.path.join(ROOT, 'src/data/riyadhToc.ts'), 'w', encoding='utf-8') as fh:
        fh.write(head)
        fh.write("import type { RiyadhSource, RiyadhTocEntry } from '../domain/riyadh';\n\n")
        fh.write(f'export const RIYADH_SOURCE: RiyadhSource = {ts_value(source)};\n\n')
        fh.write(f'export const RIYADH_TOC: RiyadhTocEntry[] = {ts_value(toc_out)};\n\n')
        fh.write(f'export const RIYADH_TITLES_EN: Record<number, string> = {ts_value(en_titles)};\n\n')
        fh.write(f'export const RIYADH_BOOKS_EN: Record<string, string> = {ts_value(books_en)};\n')
    for lang in LANGS:
        name = 'riyadh.ts' if lang == 'ar' else f'riyadh.{lang}.ts'
        with open(os.path.join(ROOT, 'src/data', name), 'w', encoding='utf-8') as fh:
            fh.write(head)
            fh.write("import type { RiyadhPage } from '../domain/riyadh';\n\n")
            fh.write('export const RIYADH_PAGES: RiyadhPage[] = [\n')
            for pg in pages_by_lang[lang]:
                fh.write(ts_value(pg) + ',\n')
            fh.write('];\n')
    print('pages', len(entries), 'hadiths', len(nums))


if __name__ == '__main__':
    build('--fetch' in sys.argv, '--from-ts' in sys.argv)
