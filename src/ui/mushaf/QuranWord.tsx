/**
 * A word of the Quran as the mushaf draws it, with its tajweed colours.
 *
 * On Android («رسم أصلي مطابق للمصحف», Mohamed, 20 Dec) the word is drawn by a native view
 * (modules/quran-text) laid over React Native's own Text of the same word: the Text stays for the
 * layout, the taps and TalkBack, in a transparent ink; the native view shapes the whole word as one run
 * (so its glyphs are exactly the uncoloured word's) and draws each glyph in the colour of the letter it
 * draws, from the original tajweed runs. A nested Text shaped each coloured piece alone and broke لا,
 * ٱللَّه and others (scripts/quran/native-proof.py). Before Android 12 the native view cannot draw the
 * colours, and the coloured layer is hidden (tajweedColoursDrawn).
 *
 * Elsewhere (the web screens, the tests) the Text draws the word itself, cut into nested coloured
 * pieces, as before.
 */
import { Fragment, type ReactNode } from 'react';
import { Platform, processColor, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewProps, type ViewStyle } from 'react-native';
import { QuranWordNative, type QuranWordNativeProps } from '../../../modules/quran-text';
import { joinedPieces, tajweedPieces } from '../../domain/tajweed';

export type Runs = readonly (readonly [number, number, number])[];

const NBSP = '\u00A0';

/** Whether the words are drawn by the native view (Android with the module). */
export const nativeWords = !!QuranWordNative;

/**
 * Whether the tajweed colours can be drawn: the native view draws them from Android 12 (API 31) on, and
 * in plain ink before. There the coloured layer, its switch and «في هذه الآية» are hidden, so nobody sees
 * the rules without their colours (Islamic review, 20 Dec).
 */
export const tajweedColoursDrawn = !QuranWordNative || (Platform.OS === 'android' && Number(Platform.Version) >= 31);

/**
 * A word and the ayah number that ends it («ٱلۡمُفۡلِحُونَ ۝٥», joined by a no-break space). The
 * number (the font draws its circle) stays in the font's own weight when the words are bold, or the
 * circle fills in (Quran review, 12 Dec).
 */
export function splitAyahNumber(w: string): readonly [string, string] {
  const at = w.indexOf('\u06DD');
  if (at < 0) return [w, ''];
  const from = at > 0 && w[at - 1] === '\u00A0' ? at - 1 : at;
  return [w.slice(0, from), w.slice(from)];
}

export interface WordDraw {
  /** The word (with its ayah number when it ends one). */
  readonly word: string;
  /** No-break spaces before and after it inside the Text (room for marks that overhang the word). */
  readonly lead: number;
  readonly trail: number;
  /** Its tajweed runs over `word`, as the data gives them; none to draw it in plain ink. */
  readonly runs?: Runs | null;
  readonly colors?: readonly string[] | null;
  readonly bold: boolean;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly ink: string;
  /** Lines under letters (the word sheet's pair): [from, to) over `word`, a colour, 0 solid or 1 dotted. */
  readonly marks?: readonly WordMark[];
}

/** A line under some of a word's letters: [from, to) over the word, its colour, 0 solid or 1 dotted. */
export type WordMark = readonly [number, number, string, 0 | 1];

/**
 * The native view's props for a word: the Text's own string, and the runs shifted past the leading
 * no-break spaces, unchanged otherwise (no joiner, no moved cut). A bold word's ayah number keeps the
 * regular weight and no colour, as the Text draws it.
 */
export function nativeWordProps(d: WordDraw): Omit<QuranWordNativeProps, keyof ViewProps> {
  const text = NBSP.repeat(d.lead) + d.word + NBSP.repeat(d.trail);
  const [word, number] = d.bold ? splitAyahNumber(d.word) : [d.word, ''];
  const runs: number[] = [];
  const runColors: number[] = [];
  if (d.colors && d.runs)
    for (const [s, e, r] of d.runs) {
      const to = Math.min(e, word.length);
      const colour = d.colors[r];
      if (to <= s || colour === undefined) continue;
      runs.push(d.lead + s, d.lead + to);
      runColors.push(processColor(colour) as number);
    }
  return {
    text,
    fontFamily: d.fontFamily,
    fontSize: d.fontSize,
    bold: d.bold,
    regularFrom: number ? d.lead + word.length : -1,
    color: processColor(d.ink) as number,
    runs,
    runColors,
    ...(d.marks?.length
      ? {
          marks: d.marks.flatMap(([s, e]) => [d.lead + s, d.lead + e]),
          markColors: d.marks.map(([, , c]) => processColor(c) as number),
          markStyles: d.marks.map(([, , , st]) => st),
        }
      : {}),
  };
}

/** The word in coloured nested Texts (colour only), for the Text path. */
function TajweedPieces({ text, runs, colors, bold }: { text: string; runs: Runs; colors: readonly string[]; bold: boolean }) {
  const [word, number] = bold ? splitAyahNumber(text) : [text, ''];
  return (
    <>
      {joinedPieces(tajweedPieces(word, runs)).map(([t, r], i) =>
        // allowFontScaling={false} like the word itself: a nested Text scales on its own, so at a 130% system
        // font its letters drew a third larger than the rest of the word (and the line grew past the page).
        r >= 0 ? (
          <Text key={i} allowFontScaling={false} style={{ color: colors[r] }}>
            {t}
          </Text>
        ) : (
          t
        ),
      )}
      {number ? <Text allowFontScaling={false} style={styles.regular}>{number}</Text> : null}
    </>
  );
}

/** A bold word whose ayah number keeps the regular weight. */
export function BoldWord({ text }: { text: string }) {
  const [word, number] = splitAyahNumber(text);
  if (!number) return <>{text}</>;
  return (
    <>
      {word}
      <Text allowFontScaling={false} style={styles.regular}>{number}</Text>
    </>
  );
}

interface Props extends Omit<TextProps, 'style' | 'children'> {
  readonly draw: WordDraw;
  /** The Text's style (its font, size, weight and ink; the ink is made transparent under the native view). */
  readonly style: StyleProp<TextStyle>;
  /** The native path's box around the Text (it takes the Text's place in its parent). */
  readonly boxStyle?: StyleProp<ViewStyle>;
}

/**
 * The word's Text, as before on the Text path; on Android, the same Text in transparent ink with the
 * native word drawn over it, in a box exactly the Text's size.
 */
export function QuranWordText({ draw, style, boxStyle, ...textProps }: Props) {
  const lead = draw.lead ? NBSP.repeat(draw.lead) : '';
  const trail = draw.trail ? NBSP.repeat(draw.trail) : '';
  const Native = QuranWordNative;
  if (!Native) {
    const body: ReactNode =
      draw.colors && draw.runs?.length ? <TajweedPieces text={draw.word} runs={draw.runs} colors={draw.colors} bold={draw.bold} /> : draw.bold ? <BoldWord text={draw.word} /> : draw.word;
    return (
      <Text allowFontScaling={false} {...textProps} style={style}>
        {lead}
        {body}
        {trail}
      </Text>
    );
  }
  return (
    <View style={boxStyle} pointerEvents="box-none">
      {/* The Text under the drawing is kept for its size, the taps and TalkBack, at no opacity: on Mohamed's
          phone (Galaxy S24 Ultra) a transparent ink did not always take, and the Text showed through the
          drawing as a second, blurred copy of the word (20 Dec, page 293). */}
      <Text allowFontScaling={false} {...textProps} style={[style, styles.clear, styles.unseen]}>
        {lead}
        {draw.bold ? <BoldWord text={draw.word} /> : draw.word}
        {trail}
      </Text>
      {/* A plain View that lets every touch through to the Text: the native view alone did not (an Expo view
          does not follow pointerEvents), so a tap on a word opened nothing (20 Dec). */}
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={StyleSheet.absoluteFill}>
        <Native pointerEvents="none" style={StyleSheet.absoluteFill} {...nativeWordProps(draw)} />
      </View>
    </View>
  );
}

/**
 * Words in a wrapping right-to-left row, each drawn whole (the ayah menu and the word sheet on
 * Android). On the Text path, one Text with the words and their coloured pieces, as before.
 */
export function QuranWords({
  words,
  colors,
  fontFamily,
  fontSize,
  ink,
  textStyle,
  rowStyle,
  testID,
  accessibilityLabel,
  after,
}: {
  readonly words: readonly { readonly text: string; readonly runs?: Runs | null; readonly marks?: readonly WordMark[] }[];
  readonly colors: readonly string[] | null;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly ink: string;
  /** The Text path's style (line height, alignment). */
  readonly textStyle: StyleProp<TextStyle>;
  /** The native path's row (padding, vertical room). */
  readonly rowStyle?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly accessibilityLabel?: string;
  /** Text after the words (the Text path only): an ayah number. */
  readonly after?: string;
}) {
  if (!QuranWordNative && words.some((w) => w.marks?.length))
    // The Text path with a pair (older phones, the web): each word in its own column with a line under the whole
    // word — solid under the word the rule is on, dotted under the word of its cause (Islamic review, 20 Dec: a
    // text underline could fall under the wrong word). Letters are marked only by the native drawing.
    return (
      <View testID={testID} accessible accessibilityLanguage="ar" accessibilityLabel={accessibilityLabel ?? words.map((w) => w.text).join(' ')} style={[styles.words, styles.wordsGap, rowStyle]}>
        {words.map((w, i) => (
          <View key={i} style={styles.wordCol}>
            <Text allowFontScaling={false} style={[{ fontFamily, fontSize, color: ink }, textStyle]}>
              {colors && w.runs?.length ? <TajweedPieces text={w.text} runs={w.runs} colors={colors} bold={false} /> : w.text}
            </Text>
            {w.marks?.length ? <WordLine testID={testID ? `${testID}-marked-${i}` : undefined} color={w.marks[0][2]} dotted={w.marks.every((m) => m[3] === 1)} /> : null}
          </View>
        ))}
      </View>
    );
  if (!QuranWordNative)
    return (
      <Text testID={testID} accessibilityLanguage="ar" accessibilityLabel={accessibilityLabel} allowFontScaling={false} style={[{ fontFamily, fontSize, color: ink }, textStyle]}>
        {words.map((w, i) => (
          <Fragment key={i}>
            {i > 0 ? ' ' : ''}
            {colors && w.runs?.length ? <TajweedPieces text={w.text} runs={w.runs} colors={colors} bold={false} /> : w.text}
          </Fragment>
        ))}
        {after}
      </Text>
    );
  return (
    <View testID={testID} accessible accessibilityLanguage="ar" accessibilityLabel={accessibilityLabel ?? words.map((w) => w.text).join(' ')} style={[styles.words, rowStyle]}>
      {words.map((w, i) => (
        <QuranWordText
          key={i}
          testID={testID && w.marks?.length ? `${testID}-marked-${i}` : undefined}
          draw={{ word: w.text, lead: 1, trail: 1, runs: w.runs, colors, bold: false, fontFamily, fontSize, ink, marks: w.marks }}
          // A marked word gets room under it for its lines (they sit at the view's foot, under the letters).
          style={{ fontFamily, fontSize, color: ink, includeFontPadding: false, writingDirection: 'rtl', ...(w.marks?.length ? { lineHeight: Math.round(fontSize * 2.1) } : {}) }}
        />
      ))}
    </View>
  );
}

/** Whether a pair's lines mark letters (the native drawing) or whole words (the Text path). */
export const pairMarksLetters = !!QuranWordNative;

/** A line under a whole word on the Text path: solid, or a row of dots. */
function WordLine({ color, dotted, testID }: { color: string; dotted: boolean; testID?: string }) {
  if (!dotted) return <View testID={testID} style={[styles.wordLine, { backgroundColor: color }]} />;
  return (
    <View testID={testID} style={styles.wordDots}>
      {Array.from({ length: 7 }, (_, k) => (
        <View key={k} style={[styles.wordDot, { backgroundColor: color }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  regular: { fontWeight: '400' },
  wordsGap: { columnGap: 10, rowGap: 6, justifyContent: 'center' },
  wordCol: { alignItems: 'stretch' },
  wordLine: { height: 3, borderRadius: 2, marginTop: 2, marginHorizontal: 4 },
  wordDots: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2, marginHorizontal: 4 },
  wordDot: { width: 3, height: 3, borderRadius: 2 },
  clear: { color: 'transparent' },
  unseen: { opacity: 0 },
  words: { flexDirection: 'row', direction: 'rtl', flexWrap: 'wrap', justifyContent: 'flex-start' },
});
