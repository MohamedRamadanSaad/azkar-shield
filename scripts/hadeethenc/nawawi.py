#!/usr/bin/env python3
"""Write src/data/nawawi.ts: which encyclopedia hadiths are al-Nawawi's forty
(with Ibn Rajab's additions, 43 to 50), and their numbers.

The encyclopedia's API does not return the «المصدر» line, but each hadith's
page on hadeethenc.com shows it as <cite>الأربعون النووية - N</cite>. This
reads that line for every hadith id in src/data/hadeethenc.ts.

Usage: python3 scripts/hadeethenc/nawawi.py   (network to hadeethenc.com)
"""
import os
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, 'src', 'data', 'hadeethenc.ts')
OUT = os.path.join(ROOT, 'src', 'data', 'nawawi.ts')
# Numbers the encyclopedia has no entry from al-Nawawi's book for: the same
# hadith, by the same Companion, from the source it used (matched by hand,
# 14 Dec 2026). The app marks these as "in another source's wording".
OTHER = {2: 4563, 8: 4211, 14: 4714, 15: 5437, 16: 4709, 24: 4810, 25: 4558, 34: 65001, 35: 4706, 36: 4801, 40: 4704, 42: 5456, 43: 5887, 45: 4556}
CITE = re.compile(r'<cite>\s*الأربعون النووية\s*[-–:]?\s*(\d*)\s*</cite>')


def cite(hid: int):
    req = urllib.request.Request(f'https://hadeethenc.com/ar/browse/hadith/{hid}', headers={'User-Agent': 'muslim-shield-build'})
    for _ in range(3):
        try:
            html = urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'ignore')
            m = CITE.search(html)
            return hid, (m.group(1) if m else None)
        except Exception:
            continue
    raise SystemExit(f'Could not read hadith {hid}')


def main() -> None:
    text = open(DATA, encoding='utf-8').read()
    ids = [int(x) for x in re.findall(r'\{"id":(\d+),"title":', text)]
    found: dict[int, list[int]] = {}
    unnumbered: list[int] = []
    with ThreadPoolExecutor(6) as ex:
        for hid, n in ex.map(cite, ids):
            if n is None:
                continue
            if n == '':
                unnumbered.append(hid)
            else:
                found.setdefault(int(n), []).append(hid)
    # One entry per number: where the encyclopedia has the same number twice,
    # the newest entry (in al-Nawawi's own wording) is kept.
    entries = []
    for n in range(1, 51):
        if n in found:
            entries.append(f'  {{ n: {n}, id: {max(found[n])} }},')
        elif n in OTHER:
            entries.append(f'  {{ n: {n}, id: {OTHER[n]}, other: true }},')
    missing = [n for n in range(1, 51) if n not in found and n not in OTHER]
    if missing:
        raise SystemExit(f'No entry for {missing}: match them by hand in OTHER')
    head = open(OUT, encoding='utf-8').read().split('export const NAWAWI')[0]
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(head + 'export const NAWAWI: readonly NawawiEntry[] = [\n' + '\n'.join(entries) + '\n];\n')
    print(f'{len(found)} numbered by the encyclopedia, {len(entries)} written, unnumbered {unnumbered}', file=sys.stderr)


if __name__ == '__main__':
    main()
