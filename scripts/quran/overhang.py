"""How far marks reach past their word, in the King Fahd Complex Hafs font (Mohamed, 3 Dec:
the pause mark ج and the madd were cut at the word's edge on the phone).

Android clips a Text's glyphs to its box, and the mushaf draws each word in its own Text.
This shapes every word of the 604 pages with HarfBuzz (as Android does) and prints how many
reach past their own width, and which still reach past the room MushafPage gives them
(MARK_ROOM_EM per no-break space; four for words with the sajda overline U+06E4).

  pip install uharfbuzz
  python3 scripts/quran/overhang.py
"""
import json
import sqlite3

import uharfbuzz as hb

ROOM_EM = 0.22  # MARK_ROOM_EM in src/ui/mushaf/MushafPage.tsx: one no-break space in this font
font = hb.Font(hb.Face(hb.Blob.from_file_path('assets/fonts/KFGQPC-Hafs-V30.ttf')))
upem = font.face.upem
db = sqlite3.connect('assets/quran/quran.db')

words = reaching = 0
short = []
for page, raw in db.execute("select page, coalesce(shown, pieces) from mushaf where kind = 'txt'"):
    for _g, text in json.loads(raw):
        for w in text.split(' '):
            if not w:
                continue
            buf = hb.Buffer()
            buf.add_str(w)
            buf.guess_segment_properties()
            hb.shape(font, buf, {})
            x = lo = hi = 0
            for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
                ext = font.get_glyph_extents(info.codepoint)
                if ext:
                    left = x + pos.x_offset + ext.x_bearing
                    lo, hi = min(lo, left), max(hi, left + ext.width)
                x += pos.x_advance
            reach = max(-lo, hi - x) / upem
            words += 1
            if reach > 0.02:
                reaching += 1
            room = ROOM_EM * (4 if 'ۤ' in w else 1)
            if reach > room + 0.01:
                short.append((round(reach, 3), page, w))

print(f'{words} words, {reaching} with marks reaching past the word, {len(short)} past the room given')
for item in sorted(short, reverse=True)[:20]:
    print(*item)
