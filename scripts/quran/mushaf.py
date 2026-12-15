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

Other riwayat (Mohamed, 15 Dec: «المصحف بروايات متعددة»): the Complex publishes
each in the same form. `python3 scripts/quran/mushaf.py warsh` (or shubah, qalun,
duri, susi, bazzi) reads source/riwayat/kfgqpc-<id>.zip, fetched by
fetch-riwayat.sh, into scripts/quran/riwayat/<id>/: mushaf.json as above, where g
counts that riwaya's own ayahs, plus suras.json (each sura's ayah count) and the
font file as it comes. Each riwaya numbers its ayahs by its own count (Warsh 6214,
al-Bazzi 6220, ...): the totals below are what the Complex's files hold, so a
changed file stops the build. Hafs still writes scripts/quran/mushaf.json and the
app's font, unchanged.

Needs: pip install uharfbuzz
Run: python3 scripts/quran/mushaf.py [riwaya]
"""
import hashlib, io, json, os, re, sys, zipfile

import uharfbuzz as hb

HERE = os.path.dirname(os.path.abspath(__file__))
# id: (zip, SHA-256 the Complex publishes, folder inside the zip, file name, ayahs)
RIWAYAT = {
    'hafs': ('source/kfgqpc-hafs-3.0.zip', 'db6329e457b912e012160ec1eaa5cf15bd2116f47ea0f466a6c8951ea5f95c29', 'hafs-3.0/', 'KFGQPC Hafs V30', 6236),
    'shubah': ('source/riwayat/kfgqpc-shubah-3.0.zip', 'cc65fec3a9f5cd3f16d1369686183b19cfa7dd2d46f551e9933c5aa6d00f3e59', 'shubah-3.0/', 'KFGQPC Shubah V30', 6236),
    'warsh': ('source/riwayat/kfgqpc-warsh-3.0.zip', 'e5d46d18336b16eb8d8e3a2585ed5cb7fe9c91b9149a43d7b319069c43fb0777', 'warsh-3.0/', 'KFGQPC Warsh V30', 6214),
    'qalun': ('source/riwayat/kfgqpc-qalun-3.0.zip', 'db8b4aa65797431af98fed3cfb5ed9b402c2f6adef3dbf631dc277f9e7884bae', 'qalun-3.0/', 'KFGQPC Qalun V30', 6214),
    # Duri is the Complex's v2.0 file: no folder, and its ayah numbers carry no ۝.
    'duri': ('source/riwayat/kfgqpc-duri-2.0.zip', '89fe6773ada1a8c153d24005453fa8c183bc33919887664c102e5a9c9c2c5e67', '', 'UthmanicDouri V20', 6217),
    # 6218: one more than Duri, at al-Mulk 9 («قد جاءنا نذير»), as the file has it (left to the reviewers).
    'susi': ('source/riwayat/kfgqpc-susi-3.0.zip', '18adbe3965b2836b88802e50f385cad244e3327fbc860d2e3a2cb4b29126acfb', 'susi-3.0/', 'KFGQPC Susi V30', 6218),
    'bazzi': ('source/riwayat/kfgqpc-bazzi-3.0.zip', '2fba9493fc4d199a6de44566a7e9cea009a421df48d48499daefa10596be5340', 'bazzi-3.0/', 'KFGQPC Bazzi V30', 6220),
}

# An ayah ends at its number: after a no-break space and ۝ (one Susi ayah, al-Mulk 9,
# has a plain space there), or after a no-break space alone in Duri's v2.0 file.
MARK = re.compile('(?:[\u00a0 ]\u06dd|\u00a0)([٠-٩]+)')
DIGITS = '٠١٢٣٤٥٦٧٨٩'
SURA_PREFIX = 'سُورَةُ'


def main(riwaya='hafs'):
    if riwaya not in RIWAYAT:
        sys.exit(f'unknown riwaya {riwaya}: one of {", ".join(RIWAYAT)}')
    rel, sha, folder, name, total = RIWAYAT[riwaya]
    raw = open(os.path.join(HERE, rel), 'rb').read()
    if hashlib.sha256(raw).hexdigest() != sha:
        sys.exit(f'{os.path.basename(rel)} does not match the SHA-256 the Complex publishes')
    z = zipfile.ZipFile(io.BytesIO(raw))
    docx = zipfile.ZipFile(io.BytesIO(z.read(f'{folder}{name}.docx')))
    font = z.read(f'{folder}{name}.ttf')
    if riwaya == 'hafs':
        out_json = os.path.join(HERE, 'mushaf.json')
        font_out = os.path.join(HERE, '..', '..', 'assets', 'fonts', 'KFGQPC-Hafs-V30.ttf')
    else:
        out_dir = os.path.join(HERE, 'riwayat', riwaya)
        out_json = os.path.join(out_dir, 'mushaf.json')
        font_out = os.path.join(out_dir, f'{name}.ttf')
    # The app carries the font file as it comes (its licence forbids changes).
    os.makedirs(os.path.dirname(font_out), exist_ok=True)
    open(font_out, 'wb').write(font)

    xml = docx.read('word/document.xml').decode('utf-8')
    pages = [[]]
    for para in re.findall(r'<w:p[ >].*?</w:p>', xml, re.S):
        cur = ''
        for m in re.finditer(r'<w:t(?:\s[^>]*)?>(.*?)</w:t>|<w:br([^>]*)/>', para):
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
    sizes = []
    for n, pg in enumerate(pages, 1):
        lines = []
        for line in pg:
            if line.startswith(SURA_PREFIX):
                if sura:
                    sizes.append(expected - 1)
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
    sizes.append(expected - 1)
    assert g == total and sura == 114, (riwaya, g, sura)
    data = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
    open(out_json, 'w', encoding='utf-8').write(data)
    if riwaya != 'hafs':
        open(os.path.join(out_dir, 'suras.json'), 'w').write(json.dumps(sizes, separators=(',', ':')))
    print(f'{riwaya} mushaf.json: 604 pages, {sum(len(p["lines"]) for p in out)} lines, {total} ayahs, '
          f'sha256 {hashlib.sha256(data.encode()).hexdigest()}')


def unescape(s):
    return s.replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"').replace('&apos;', "'")


if __name__ == '__main__':
    main(*sys.argv[1:2])
