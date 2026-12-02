/**
 * One page of the Madinah mushaf, line by line as the King Fahd Complex sets it,
 * in the Complex's Hafs font: each line is drawn with its kashida (letters
 * lengthened with tatweel, like the printed page; see scripts/quran/kashida.py)
 * so it fills the width with ordinary gaps between words. The font size fits
 * the page's widest line. Sura headers sit in a cartouche, and the first two
 * pages are centred. Tapping a word opens its ayah; the ayah the menu is
 * on, the ayah being recited and marked ayahs are tinted.
 *
 * Shared by «القرآن الكريم» and «ورد الختمة» (through MushafView).
 */
import { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { MushafLine } from '../../services/quranText';
import { FONTS } from '../theme';
import { MushafFrame, SuraHeader, type MushafColors } from './mushafArt';

/** Width in em of a full line when the page's lines are unknown (90th percentile of the mushaf). */
export const REFERENCE_EM = 18.3;
/** The frame band, rule and inner padding, on each side. */
export const FRAME_INSET_X = 7 + 1.5 + 9;
export const FRAME_INSET_Y = 7 + 1.5 + 6;

export interface Tints {
  readonly selected?: number | null;
  readonly playing?: number | null;
  readonly marks?: ReadonlySet<number>;
  /** Ayahs picked for a recitation (first to last), while picking them on the page. */
  readonly range?: readonly [number, number] | null;
  /** The ayah the mushaf was opened at from «اختيار آية محددة». */
  readonly found?: number | null;
}

interface Token {
  readonly g: number;
  readonly text: string;
}

/** The words of a text line, each with its ayah (a word never spans two ayahs). */
export function tokensOf(pieces: readonly (readonly [number, string])[]): Token[] {
  const out: Token[] = [];
  for (const [g, text] of pieces) for (const w of text.split(' ')) if (w) out.push({ g, text: w });
  return out;
}

interface Props {
  readonly page: number;
  readonly lines: readonly MushafLine[];
  readonly width: number;
  readonly height: number;
  readonly c: MushafColors;
  readonly tints: Tints;
  readonly onAyah: (g: number) => void;
  readonly ayahLabel: (g: number) => string;
}

export const MushafPage = memo(function MushafPage({ page, lines, width, height, c, tints, onAyah, ayahLabel }: Props) {
  const opening = page <= 2;
  const textWidth = width - 2 * FRAME_INSET_X;
  const rows = opening ? 15 : Math.max(15, lines.length);
  const lineH = (height - 2 * FRAME_INSET_Y) / rows;
  // The page's widest drawn line sets the size, so every line fills the width with its own kashida.
  const pageEm = useMemo(() => lines.reduce((m, l) => (l.k === 'txt' ? Math.max(m, l.dw ?? l.w) : m), 0) || REFERENCE_EM, [lines]);
  const fs = Math.max(10, Math.min(textWidth / (pageEm * 1.02), lineH / 1.7));
  const tokenLines = useMemo(() => lines.map((l) => (l.k === 'txt' ? tokensOf(l.d ?? l.p) : [])), [lines]);

  const tint = (g: number) =>
    tints.playing === g
      ? c.play
      : tints.selected === g || (tints.range && g >= tints.range[0] && g <= tints.range[1])
        ? c.hl
        : tints.found === g
          ? c.found
          : tints.marks?.has(g)
          ? c.mark
          : undefined;

  return (
    <View style={{ width, height }}>
      <MushafFrame page={page} c={c} testID={`mushaf-page-${page}`}>
        <View style={[styles.body, opening && styles.opening]}>
          {lines.map((l, i) => {
            if (l.k === 'sura')
              return (
                <View key={i} style={[styles.line, { height: lineH, paddingHorizontal: FRAME_INSET_X - 7 - 1.5 }]}>
                  <SuraHeader text={l.t} c={c} height={lineH} />
                </View>
              );
            if (l.k === 'bsm')
              return (
                <View key={i} style={[styles.line, { height: lineH, justifyContent: 'center' }]}>
                  <Text style={[styles.word, { fontSize: fs, lineHeight: lineH, color: c.ink }]}>{l.t}</Text>
                </View>
              );
            const tokens = tokenLines[i];
            const drawn = l.dw ?? l.w;
            const lineFs = drawn * fs > textWidth * 0.98 ? (textWidth * 0.98) / drawn : fs;
            const centred = opening || l.w < pageEm * 0.5;
            return (
              <View
                key={i}
                style={[styles.line, styles.row, { height: lineH, paddingHorizontal: FRAME_INSET_X - 7 - 1.5 }, centred && { justifyContent: 'center', gap: fs * 0.32 }]}
              >
                {tokens.map((t, j) => {
                  const bg = tint(t.g);
                  const next = tokens[j + 1];
                  const gapBg = next && next.g === t.g ? bg : undefined;
                  return [
                    <Text
                      key={`w${j}`}
                      testID={j === 0 || tokens[j - 1].g !== t.g ? `ayah-${t.g}` : undefined}
                      accessibilityLabel={j === 0 || tokens[j - 1].g !== t.g ? ayahLabel(t.g) : undefined}
                      onPress={() => onAyah(t.g)}
                      suppressHighlighting
                      style={[styles.word, { fontSize: lineFs, lineHeight: lineH, color: c.ink }, bg && { backgroundColor: bg }]}
                    >
                      {t.text}
                    </Text>,
                    next && !centred ? <View key={`s${j}`} style={[styles.space, gapBg && { backgroundColor: gapBg }]} /> : null,
                  ];
                })}
              </View>
            );
          })}
        </View>
      </MushafFrame>
    </View>
  );
});

const styles = StyleSheet.create({
  body: { flex: 1, paddingVertical: 6 },
  opening: { justifyContent: 'center' },
  line: { alignItems: 'center', justifyContent: 'center' },
  // The mushaf runs right to left whatever the interface language.
  row: { flexDirection: 'row', direction: 'rtl', justifyContent: 'space-between' },
  word: { fontFamily: FONTS.mushaf, writingDirection: 'rtl', includeFontPadding: false, textAlignVertical: 'center' },
  // Full line height, so a tinted ayah reads as one band with no light notches between its words.
  space: { flexGrow: 1, alignSelf: 'stretch', minWidth: 2 },
});
