#!/usr/bin/env python3
"""
Builds src/data/hadeethenc.ts from موسوعة الأحاديث النبوية (HadeethEnc.com).

The encyclopedia allows republishing on these conditions (hadeethenc.com, «تنزيل
محتوى الموسوعة»): no change, addition or deletion to the content; name the
publisher and the source (HadeethEnc.com); give the version number; keep the
version information; tell the source of any remark; follow its new versions;
no ads unfitting for the hadiths. So this script copies every field exactly as
the encyclopedia serves it — no spelling fixes, no Unicode normalisation, no
trimming inside the text — and records the version.

Usage:
  python3 scripts/hadeethenc/build.py --fetch            all hadiths from the API (needs hadeethenc.com)
  python3 scripts/hadeethenc/build.py --lang ur          one translation alone, for the hadiths already in the app
  python3 scripts/hadeethenc/build.py --sample           the small sample in this folder (development only)

--fetch also builds src/data/hadeethenc.<lang>.ts for the app's other languages
(TRANSLATIONS): the encyclopedia's own translation of every hadith it has
translated, with that translation's version (its terms: give the version number
when republishing a translation, and keep its version information).

--fetch reads the version from the official Arabic CSV header, the category
tree from /api/v1/categories/list, the hadith ids of every root category from
/api/v1/hadeeths/list, and each hadith from /api/v1/hadeeths/one. It keeps a
copy of every raw answer in scripts/hadeethenc/raw/ so a rebuild needs no network.
"""
import json
import os
import re
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'src', 'data', 'hadeethenc.ts')
RAW = os.path.join(HERE, 'raw')
BASE = 'https://hadeethenc.com'
TRANSLATIONS = ('en', 'fr', 'de', 'pt', 'ur')


def get(url: str, binary: bool = False):
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'MuslimShield-build/1.0 (+com.mramadan.muslimshield)'})
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            return data if binary else json.loads(data.decode('utf-8'))
        except Exception:  # noqa: BLE001 - retry any network error
            if attempt == 4:
                raise
            time.sleep(2 + attempt * 2)


def version_from_csv(lang: str = 'ar') -> dict:
    head = get(f'{BASE}/ar/browse/download/{lang}/csv', binary=True)[:2000].decode('utf-8', 'replace')
    m = re.search(r'Last update:\s*([0-9-]+)[^()]*\(v([0-9.]+)\)', head)
    if not m:
        print(f'[{lang}] CSV header: {head[:300]!r}')
        raise SystemExit(f'Could not read the {lang} version from the CSV header')
    return {'version': m.group(2), 'updated': m.group(1)}


def list_ids(lang: str, cats: list) -> list:
    roots = [c['id'] for c in cats if not c.get('parent_id')]
    ids: list[str] = []
    seen: set[str] = set()
    for root in roots:
        page = 1
        while True:
            j = get(f'{BASE}/api/v1/hadeeths/list/?language={lang}&category_id={root}&page={page}&per_page=1000')
            for d in j['data']:
                if d['id'] not in seen:
                    seen.add(d['id'])
                    ids.append(d['id'])
            if page >= int(j['meta']['last_page']):
                break
            page += 1
    return ids


def fetch_many(lang: str, ids: list) -> list:
    folder = RAW if lang == 'ar' else os.path.join(RAW, lang)
    os.makedirs(folder, exist_ok=True)

    def one(hid: str) -> dict:
        path = os.path.join(folder, f'{hid}.json')
        if os.path.exists(path):
            with open(path, encoding='utf-8') as f:
                return json.load(f)
        o = get(f'{BASE}/api/v1/hadeeths/one/?language={lang}&id={hid}')
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(o, f, ensure_ascii=False)
        return o

    with ThreadPoolExecutor(8) as ex:
        return list(ex.map(one, ids))


def fetch() -> tuple[dict, list, list]:
    os.makedirs(RAW, exist_ok=True)
    meta = version_from_csv()
    cats = get(f'{BASE}/api/v1/categories/list/?language=ar')
    ids = list_ids('ar', cats)
    hadiths = fetch_many('ar', ids)
    with open(os.path.join(RAW, '_meta.json'), 'w', encoding='utf-8') as f:
        json.dump({**meta, 'categories': cats, 'ids': ids}, f, ensure_ascii=False)
    return meta, cats, hadiths


def fetch_translation(lang: str, arabic_ids: set) -> None:
    meta = version_from_csv(lang)
    cats = get(f'{BASE}/api/v1/categories/list/?language={lang}')
    ids = [i for i in list_ids(lang, cats) if int(i) in arabic_ids]
    build_translation(lang, meta, cats, fetch_many(lang, ids))


def sample() -> tuple[dict, list, list]:
    cats = []
    with open(os.path.join(HERE, 'sample-categories.txt'), encoding='utf-8') as f:
        for line in f:
            if line.strip():
                cid, parent, count, title = line.rstrip('\n').split('|', 3)
                cats.append({'id': cid, 'parent_id': None if parent == '0' else parent, 'hadeeths_count': count, 'title': title})
    with open(os.path.join(HERE, 'sample.json'), encoding='utf-8') as f:
        hadiths = json.load(f)
    return {'version': 'sample', 'updated': ''}, cats, hadiths


def meanings(raw) -> list:
    out = []
    for m in raw or []:
        if isinstance(m, dict):
            # A few entries have no meaning (the word holds the whole note); keep them, with an empty meaning.
            out.append({'word': m.get('word') or '', 'meaning': m.get('meaning') or ''})
    return out


def build(meta: dict, cats: list, hadiths: list) -> None:
    known = {c['id'] for c in cats}
    categories = [
        {'id': int(c['id']), 'parent': int(c['parent_id']) if c.get('parent_id') else 0, 'title': c['title']}
        for c in cats
    ]
    items = []
    for o in sorted(hadiths, key=lambda h: int(h['id'])):
        items.append({
            'id': int(o['id']),
            'title': o.get('title', ''),
            'intro': o.get('hadeeth_intro', '') or '',
            'text': o.get('hadeeth', ''),
            'attribution': o.get('attribution', '') or '',
            'grade': o.get('grade', '') or '',
            'explanation': o.get('explanation', '') or '',
            'hints': list(o.get('hints') or []),
            'meanings': meanings(o.get('words_meanings')),
            'reference': o.get('reference', '') or '',
            'categories': [int(c) for c in (o.get('categories') or []) if c in known],
        })
    body = json.dumps(items, ensure_ascii=False, separators=(',', ':'))
    cat_body = json.dumps(categories, ensure_ascii=False, separators=(',', ':'))
    header = (
        '/* Generated by scripts/hadeethenc/build.py — do not edit by hand. */\n'
        '/*\n'
        ' * موسوعة الأحاديث النبوية (HadeethEnc.com). Republished unchanged under its terms:\n'
        ' * no change, addition or deletion; name the source and the version; follow its new versions.\n'
        ' */\n'
        "import type { Hadith, HadithCategory } from '../domain/hadith';\n\n"
    )
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(header)
        f.write(f"export const HADEETHENC = {json.dumps({'version': meta['version'], 'updated': meta['updated'], 'source': 'HadeethEnc.com', 'url': 'https://hadeethenc.com/ar'}, ensure_ascii=False)} as const;\n\n")
        f.write(f'export const HADITH_CATEGORIES: readonly HadithCategory[] = {cat_body};\n\n')
        f.write(f'export const HADITHS: readonly Hadith[] = {body};\n')
    # The version and the link alone, for the sources page: importing them from the big file read it all at each start.
    facts = {'version': meta['version'], 'updated': meta['updated'], 'source': 'HadeethEnc.com', 'url': 'https://hadeethenc.com/ar'}
    with open(OUT.replace('hadeethenc.ts', 'hadeethencMeta.ts'), 'w', encoding='utf-8') as f:
        f.write('/* Generated by scripts/hadeethenc/build.py — do not edit by hand. */\n/*\n * The encyclopedia\'s version and link alone, for the sources page: importing them from hadeethenc.ts read its 13 MB\n * of text each time the app started (27 Dec).\n */\n')
        f.write(f'export const HADEETHENC = {json.dumps(facts, ensure_ascii=False)} as const;\n')
    print(f'{OUT}: {len(items)} hadiths, {len(categories)} categories, version {meta["version"]}')


def build_translation(lang: str, meta: dict, cats: list, hadiths: list) -> None:
    """The encyclopedia's translation, copied unchanged, keyed by hadith id.

    A field the translation leaves empty stays empty; the app then shows the
    Arabic for that part only, so nothing is ever filled in from another source.
    """
    out = os.path.join(ROOT, 'src', 'data', f'hadeethenc.{lang}.ts')
    titles = {int(c['id']): c['title'] for c in cats if c.get('title')}
    items = {}
    for o in sorted(hadiths, key=lambda h: int(h['id'])):
        items[int(o['id'])] = {
            'title': o.get('title', '') or '',
            'text': o.get('hadeeth', '') or '',
            'attribution': o.get('attribution', '') or '',
            'grade': o.get('grade', '') or '',
            'explanation': o.get('explanation', '') or '',
            'hints': list(o.get('hints') or []),
            'meanings': meanings(o.get('words_meanings')),
        }
    body = json.dumps(items, ensure_ascii=False, separators=(',', ':'))
    with open(out, 'w', encoding='utf-8') as f:
        f.write('/* Generated by scripts/hadeethenc/build.py — do not edit by hand. */\n')
        f.write(f'/* موسوعة الأحاديث النبوية (HadeethEnc.com), {lang} translation, republished unchanged under its terms. */\n')
        f.write("import type { HadithTranslation } from '../domain/hadith';\n\n")
        f.write(f"export const TRANSLATION = {json.dumps({'lang': lang, 'version': meta['version'], 'updated': meta['updated'], 'url': f'https://hadeethenc.com/{lang}'}, ensure_ascii=False)} as const;\n\n")
        f.write(f'export const CATEGORY_TITLES: Readonly<Record<number, string>> = {json.dumps(titles, ensure_ascii=False, separators=(",", ":"))};\n\n')
        f.write(f'export const HADITHS: Readonly<Record<number, HadithTranslation>> = {body};\n')
    print(f'{out}: {len(items)} translated hadiths, {len(titles)} category titles, version {meta["version"]}')


if __name__ == '__main__':
    if '--fetch' in sys.argv:
        built = fetch()
        build(*built)
        arabic_ids = {int(h['id']) for h in built[2]}
        for lang in TRANSLATIONS:
            fetch_translation(lang, arabic_ids)
    elif '--lang' in sys.argv:
        with open(OUT, encoding='utf-8') as f:
            ours = json.loads(f.read().split('HADITHS: readonly Hadith[] = ', 1)[1].rstrip().rstrip(';'))
        fetch_translation(sys.argv[sys.argv.index('--lang') + 1], {h['id'] for h in ours})
    elif '--sample' in sys.argv:
        build(*sample())
    else:
        print(__doc__)
        sys.exit(1)
