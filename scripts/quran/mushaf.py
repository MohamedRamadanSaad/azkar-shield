#!/usr/bin/env python3
"""Reads the King Fahd Complex's Word copy of the Quran (Hafs, v3.0) into the
pages and lines of the Madinah mushaf, and writes scripts/quran/mushaf.json.

The Word file (inside source/kfgqpc-hafs-3.0.zip, fetched unchanged by
fetch.sh) sets the whole text line by line: a line break ends each mushaf line
and a page break each of the 604 pages. Nothing in the text is changed here:
the lines are split into pieces by ayah (at the ayah-end mark U+06DD and its
number), and each line's natural width in the Complex's font is measured with
HarfBuzz so the app can size the text to fill the page and centre the short
lines of the opening pages.

Output, one entry per page:
  {"page": 1, "lines": [{"k": "sura", "s": 1, "t": "سُورَةُ الفَاتِحَةِ", "w": 0.0},
                        {"k": "bsm", "t": "بِسۡمِ ...", "w": 7.31},
                        {"k": "txt", "p": [[g, "text"], ...], "w": 12.84}, ...]}
where g is the ayah's index in the mushaf (0 = al-Fatiha 1) and w is the width
in em of the font.

Needs: pip install uharfbuzz
Run: python3 scripts/quran/mushaf.py
"""
import hashlib, io, json, os, re, sys, zipfile

import uharfbuzz as hb

HERE = os.path.dirname(os.path.abspath(__file__))
ZIP = os.path.join(HERE, 'source', 'kfgqpc-hafs-3.0.zip')
ZIP_SHA = 'db6329e457b912e012160ec1eaa5cf15bd2116f47ea0f466a6c8951ea5f95c29'
OUT = os.path.join(HERE, 'mushaf.json')
FONT_OUT = os.path.join(HERE, '..', '..', 'assets', 'fonts', 'KFGQPC-Hafs-V30.ttf')

MARK = re.compile(' ۝([٠-٩]+)')
DIGITS = '٠١٢٣٤٥٦٧٨٩'
SURA_PREFIX = 'سُورَةُ'


def main():
    raw = open(ZIP, 'rb').read()
    if hashlib.sha256(raw).hexdigest() != ZIP_SHA:
        sys.exit('kfgqpc-hafs-3.0.zip does not match the SHA-256 the Complex publishes')
    z = zipfile.ZipFile(io.BytesIO(raw))
    docx = zipfile.ZipFile(io.BytesIO(z.read('hafs-3.0/KFGQPC Hafs V30.docx')))
    font = z.read('hafs-3.0/KFGQPC Hafs V30.ttf')
    # The app bundles the font file as it comes (its licence forbids changes).
    os.makedirs(os.path.dirname(FONT_OUT), exist_ok=True)
    open(FONT_OUT, 'wb').write(font)

    xml = docx.read('word/document.xml').decode('utf-8')
    pages = [[]]
    for para in re.findall(r'<w:p[ >].*?</w:p>', xml, re.S):
        cur = ''
        for m in re.finditer(r'<w:t[^>]*>(.*?)</w:t>|<w:br([^>]*)/>', para):
            if m.group(0).startswith('<w:br'):
                if 'page' in (m.group(2) or ''):
                    if cur.strip():
                        pages[-1].append(cur)
                    cur = ''
                    pages.append([])
                else:
                    pages[-1].append(cur)
                    cur = ''
            else:
                cur += m.group(1)
        if cur.strip():
            pages[-1].append(cur)
    pages = [[unescape(l) for l in pg if l.strip()] for pg in pages]
    assert len(pages) == 604, len(pages)

    face = hb.Face(font)
    hbfont = hb.Font(face)
    upem = face.upem

    def width(text):
        buf = hb.Buffer()
        buf.add_str(text.strip())
        buf.guess_segment_properties()
        hb.shape(hbfont, buf, {})
        return round(sum(p.x_advance for p in buf.glyph_positions) / upem, 3)

    g = 0
    sura = 0
    expected = 1
    out = []
    for n, pg in enumerate(pages, 1):
        lines = []
        for line in pg:
            if line.startswith(SURA_PREFIX):
                sura += 1
                expected = 1
                lines.append({'k': 'sura', 's': sura, 't': line.strip(), 'w': width(line)})
                continue
            # The basmala line under a sura header (in al-Fatiha it is ayah 1, with its number)
            if lines and lines[-1]['k'] == 'sura' and not MARK.search(line):
                lines.append({'k': 'bsm', 't': line.strip(), 'w': width(line)})
                continue
            pieces = []
            pos = 0
            for m in MARK.finditer(line):
                num = int(''.join(str(DIGITS.index(c)) for c in m.group(1)))
                if num != expected:
                    sys.exit(f'page {n}: sura {sura} ayah {num}, expected {expected}')
                pieces.append([g, line[pos:m.end()]])
                pos = m.end()
                g += 1
                expected += 1
            rest = line[pos:]
            if rest.strip():
                pieces.append([g, rest])  # the ayah continues on the next line
            lines.append({'k': 'txt', 'p': pieces, 'w': width(line)})
        out.append({'page': n, 'lines': lines})
    assert g == 6236 and sura == 114, (g, sura)
    data = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
    open(OUT, 'w', encoding='utf-8').write(data)
    print(f'mushaf.json: 604 pages, {sum(len(p["lines"]) for p in out)} lines, 6236 ayahs, '
          f'sha256 {hashlib.sha256(data.encode()).hexdigest()}')


def unescape(s):
    return s.replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"').replace('&apos;', "'")


if __name__ == '__main__':
    main()
