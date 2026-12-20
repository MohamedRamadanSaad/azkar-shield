#!/usr/bin/env python3
"""
Which letter each glyph of the Complex's Hafs font draws, for the native word view
(modules/quran-text, «رسم أصلي مطابق للمصحف»).

The view shapes a coloured word as ONE run (so its glyphs are the plain word's) and then colours each
glyph by the letter it draws. Android gives the glyphs of a run but not which letter each one came
from, so the view matches them back to the word's letters with this table: for every glyph of the
font that the mushaf uses, the letters it may stand for (a few yeh forms stand for ي, ى and ئ alike).
The table comes from shaping every word of the mushaf (as the page draws it, with its kashida, and in
plain text, with and without its ayah number) with HarfBuzz at character level: each glyph's cluster
is the letter it draws. scripts/quran/native-proof.py checks that the matching gives every glyph the
letter HarfBuzz gives it, in every coloured word of the mushaf.

  python3 scripts/quran/glyph-letters.py   (writes modules/quran-text/.../HafsGlyphs.kt)
"""
import collections
import json
import unicodedata
import sqlite3
from pathlib import Path

import uharfbuzz as hb

ROOT = Path(__file__).resolve().parents[2]
FONT = ROOT / 'assets/fonts/KFGQPC-Hafs-V30.ttf'
DB = ROOT / 'assets/quran/quran.db'
OUT = ROOT / 'modules/quran-text/android/src/main/java/expo/modules/qurantext/HafsGlyphs.kt'
NBSP = '\u00A0'
TATWEEL = '\u0640'

font = hb.Font(hb.Face(hb.Blob.from_file_path(str(FONT))))
UPEM = font.face.upem


def shape_chars(text):
    """Glyph ids (visual order) and the letter each one draws (HarfBuzz, character-level clusters)."""
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    buf.cluster_level = hb.BufferClusterLevel.CHARACTERS
    hb.shape(font, buf, {})
    return [(i.codepoint, i.cluster) for i in buf.glyph_infos]


def words():
    """Every word as the views hold it: the page's (kashida), the plain one, with and without the mark room."""
    db = sqlite3.connect(DB)
    out = set()
    for pieces, shown in db.execute("SELECT pieces, shown FROM mushaf WHERE riwaya='hafs' AND kind='txt'"):
        for src in [json.loads(pieces)] + ([json.loads(shown)] if shown else []):
            for _, text in src:
                for w in text.split(' '):
                    if not w:
                        continue
                    for v in (w, w.split(NBSP)[0]):
                        out.add(v)
                        out.add(NBSP + v + NBSP)
                        out.add(NBSP * 4 + v + NBSP * 4)
    for (text,) in db.execute("SELECT text FROM mushaf WHERE riwaya='hafs' AND kind='bsm'"):
        for w in text.split(' '):
            out.add(NBSP + w + NBSP)
    return out


def is_mark(c):
    return unicodedata.category(c) == 'Mn'


def is_letter(c):
    """A letter for the colours: not a mark and not a tatweel (a kashida follows its letter)."""
    return not is_mark(c) and c != TATWEEL


def drawn(text, glyphs):
    """For each glyph (id, its letter by HarfBuzz), the letters it draws: its own, and the letters after it
    that have no glyph of their own (a ligature), up to the next letter that has one."""
    owned = {cl for _, cl in glyphs}
    by = {cl: k for k, (_, cl) in enumerate(glyphs)}
    out = [[cl] if is_letter(text[cl]) else [] for _, cl in glyphs]
    for i, c in enumerate(text):
        if i in owned or not is_letter(c):
            continue
        j = max((o for o in owned if o < i and not is_mark(text[o])), default=None)
        if j is None:
            raise SystemExit(f'a letter with no glyph before it: {text!r}')
        out[by[j]].append(i)
    return out


# Ligatures that hold letters of different colours somewhere in the mushaf, and where their letters
# divide: a vertical cut, in font units from the glyph's origin, between each two letters in reading
# order (right to left); None where no straight cut separates them (the glyph is then drawn in ink when
# its letters differ there). Measured on the glyph at 2048 px (one pixel a unit), checked by eye on
# /home/claude/native-proof.png's zooms, and by native-proof.py (the cut must fall in the gap).
#   300 «لله» (the name of Allah, 2,534 coloured): first lam's stroke 1290..1450, second lam's 920..1060;
#       the cut at 1250 gives the first lam its stroke and its half of the bowl, the second lam none of
#       the grey. Second lam | ha: not needed (never coloured apart).
#   610 «حۡمَٰنِ» (ٱلرَّحۡمَٰنِ), 607 «بِـَٔا», 581 «لَّأٓ», 909 914 915 917 922 (sajda words with
#       their overline): the letters and the marks drawn in the glyph overlap across any vertical line:
#       ink.
CUTS = {300: [1250, None]}


def table():
    letters = collections.defaultdict(set)
    ligatures = collections.defaultdict(set)
    texts = words()
    # The ayah numbers: ۝ and the Arabic-Indic digits, joined to their word by a no-break space.
    for n in range(1, 287):
        texts.add(NBSP + '\u06DD' + ''.join(chr(0x0660 + int(d)) for d in str(n)) + NBSP)
    for w in texts:
        g = shape_chars(w)
        for (gid, cl), ls in zip(g, drawn(w, g)):
            letters[gid].add(w[cl])
            if len(ls) > 1:
                ligatures[gid].add(''.join(w[i] for i in ls))
    for gid, sigs in ligatures.items():
        if len(sigs) != 1:
            raise SystemExit(f'glyph {gid} draws different letters in different words: {sigs}')
    return letters, {gid: next(iter(s)) for gid, s in ligatures.items()}


def kotlin_string(entries):
    lines, line = [], ''
    for e in entries:
        if len(line) + len(e) > 96:
            lines.append(line)
            line = ''
        line += e + ','
    lines.append(line)
    return '\n'.join(f'      "{l}" +' for l in lines).rstrip(' +')


def esc(chars):
    return ''.join(f'\\u{ord(c):04X}' for c in chars)


def main():
    letters, ligatures = table()
    for gid in CUTS:
        if gid not in ligatures or len(CUTS[gid]) != len(ligatures[gid]) - 1:
            raise SystemExit(f'cut table: glyph {gid} does not draw {len(CUTS[gid]) + 1} letters')
    table_s = kotlin_string([f'{gid}:' + esc(''.join(sorted(letters[gid]))) for gid in sorted(letters)])
    lig_s = kotlin_string([f'{gid}:' + esc(ligatures[gid]) for gid in sorted(ligatures)])
    cut_s = kotlin_string([f'{gid}:' + '/'.join('-1' if c is None else str(c) for c in CUTS[gid]) for gid in sorted(CUTS)])
    OUT.write_text(f'''package expo.modules.qurantext

/**
 * Generated by scripts/quran/glyph-letters.py from the Complex's Hafs font
 * (assets/fonts/KFGQPC-Hafs-V30.ttf) and every word of the mushaf. Used by [QuranWordView].
 */
internal object HafsGlyphs {{
  /** Each glyph the mushaf uses ({len(letters)}): the letters it may stand for (the letter its shaping starts at). */
  private const val TABLE =
{table_s}

  /** The glyphs that draw several letters ({len(ligatures)}), and those letters in reading order (marks and tatweels left out). */
  private const val LIGATURES =
{lig_s}

  /**
   * Where a ligature's letters divide, in font units from the glyph's origin, one cut between each two
   * letters in reading order; -1 where no straight cut divides them (see glyph-letters.py: CUTS).
   */
  private const val CUTS =
{cut_s}

  /** Units per em of the font: a cut in pixels is cut * textSize / UNITS. */
  const val UNITS = {UPEM}

  private fun parse(s: String): Map<Int, String> =
    s.split(',').filter {{ it.isNotEmpty() }}.associate {{ e ->
      val at = e.indexOf(':')
      e.substring(0, at).toInt() to e.substring(at + 1)
    }}

  /** Glyph id to the letters it may stand for. */
  val letters: Map<Int, String> by lazy {{ parse(TABLE) }}

  /** Ligature glyph id to the letters it draws. */
  val ligatures: Map<Int, String> by lazy {{ parse(LIGATURES) }}

  /** Ligature glyph id to its cuts (-1: none). */
  val cuts: Map<Int, FloatArray> by lazy {{ parse(CUTS).mapValues {{ (_, v) -> v.split('/').map {{ it.toFloat() }}.toFloatArray() }} }}
}}
''')
    print(f'{len(letters)} glyphs, {len(ligatures)} ligatures, {len(CUTS)} cut -> {OUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
