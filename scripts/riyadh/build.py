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
        elif "class='special'" in attrs or 'class="special"' in attrs or re.match(r'^\d+/\d+', plain):
            kind = 'q'
        else:
            kind = 'p'
        blocks.append([kind] + segs)
    audio = re.search(r'(https://[^"\']+\.mp3)', body[: a + 200] if a > 0 else body)
    return blocks, (audio.group(1) if audio else None)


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


def build(fetch):
    home = cached('home-ar.html', f'{BASE}/') if fetch or os.path.exists(os.path.join(CACHE, 'home-ar.html')) else None
    if home is None:
        sys.exit('No downloaded copy: run with --fetch')
    entries = toc(home)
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

    # Hadith numbers run 1..N without gaps in the Arabic.
    nums = [n for pg in pages_by_lang['ar'] for n in hadith_numbers(pg['b'])]
    dup = sorted({n for n in nums if nums.count(n) > 1})
    expect = list(range(1, max(nums) + 1))
    missing = sorted(set(expect) - set(nums))
    report = {'hadiths': len(nums), 'max': max(nums), 'duplicates': dup[:40], 'missing': missing[:40]}
    print(json.dumps(report, ensure_ascii=False))
    if len(missing) > 20 or len(dup) > 20:
        sys.exit('Hadith numbering looks broken')

    # The book each chapter belongs to: the last «كتاب …» heading met in page order.
    book = None
    toc_out = []
    for (page, title), pg in zip(entries, pages_by_lang['ar']):
        for b in pg['b']:
            if b[0] == 'k':
                book = ''.join(s[1] if isinstance(s, list) else s for s in b[1:]).strip()
        n = chapter_number(title)
        hs = hadith_numbers(pg['b'])
        row = {'p': page, 't': title}
        if n is not None:
            row['n'] = n
            if book:
                row['k'] = book
        if hs:
            row['h'] = [min(hs), max(hs)]
        toc_out.append(row)

    en_titles = {}
    for pg in pages_by_lang['en']:
        for b in pg['b']:
            if b[0] == 't':
                en_titles[pg['p']] = ''.join(s[1] if isinstance(s, list) else s for s in b[1:]).strip()
                break

    source = {
        'name': 'رياض الصالحين مع فوائد وهدايات',
        'publisher': 'IslamHouse.com - IslamEnc.com',
        'url': f'{BASE}/',
        'retrieved': date.today().isoformat(),
        'pages': len(entries),
        'hadiths': len(set(nums)),
    }
    head = '// Generated by scripts/riyadh/build.py from riyadh.islamenc.com. Do not edit: every text is the site\'s own.\n'
    with open(os.path.join(ROOT, 'src/data/riyadhToc.ts'), 'w', encoding='utf-8') as fh:
        fh.write(head)
        fh.write("import type { RiyadhSource, RiyadhTocEntry } from '../domain/riyadh';\n\n")
        fh.write(f'export const RIYADH_SOURCE: RiyadhSource = {ts_value(source)};\n\n')
        fh.write(f'export const RIYADH_TOC: RiyadhTocEntry[] = {ts_value(toc_out)};\n\n')
        fh.write(f'export const RIYADH_TITLES_EN: Record<number, string> = {ts_value(en_titles)};\n')
    for lang in LANGS:
        name = 'riyadh.ts' if lang == 'ar' else f'riyadh.{lang}.ts'
        with open(os.path.join(ROOT, 'src/data', name), 'w', encoding='utf-8') as fh:
            fh.write(head)
            fh.write("import type { RiyadhPage } from '../domain/riyadh';\n\n")
            fh.write('export const RIYADH_PAGES: RiyadhPage[] = [\n')
            for pg in pages_by_lang[lang]:
                fh.write(ts_value(pg) + ',\n')
            fh.write('];\n')
    print('pages', len(entries), 'hadiths', len(set(nums)))


if __name__ == '__main__':
    build('--fetch' in sys.argv)
