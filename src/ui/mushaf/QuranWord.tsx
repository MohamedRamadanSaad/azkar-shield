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
import type { NumberColors } from '../../domain/ayahNumber';
import { FONTS } from '../theme';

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

/**
 * The ayah number's size against the words (Mohamed, 20 Dec: «أرقام الآيات أشكالها صغيرة أوي، كبّرهم
 * درجتين وخليها بولد»): 1.282 times. The native view draws it so, with bold digits in a regular circle
 * (modules/quran-text: NumberSpan), in the room of the sign and one more no-break space (1595 + 450 of
 * 2048 units = 1.282 × 1595); the Text under it holds that space, so the sizes match.
 */
export const NUMBER_SCALE = 1.282;
/**
 * Of that no-break space, the part the larger medallion does not need (127.5 of its 450 units: its ink is
 * 1893.5 units wide, at the right end of the room, 24 units clear on its left): the word's box gives it
 * back to the line (MushafPage), so the words shrink as little as they can (Quran review, 21 Dec). Same
 * value as QuranWordView.kt: NUMBER_CUT_EM.
 */
export const NUMBER_CUT_EM = 127.5 / 2048;
/** The room an ayah number adds to its line on Android, in em of the Complex's font (the space less the cut). */
export const NUMBER_ROOM_EM = 450 / 2048 - NUMBER_CUT_EM;

/**
 * Whether a word ends with an ayah number drawn larger: in the Complex's Hafs font only (its medallion
 * was measured; another riwaya's font keeps its own number as it is).
 */
export const bigNumber = (word: string, fontFamily: string) => fontFamily === FONTS.mushaf && word.includes('\u06DD');

/**
 * The width of an ayah number drawn without its word (« ۝٤٧» and `trail` no-break spaces), in em of the
 * Complex's font: given to its box, because a phone may measure the lone number wider (its digits beside it).
 */
export const signEm = (trail: number) => (1595 + 450 * (trail + 2)) / 2048;

/** The no-break spaces after a word: its trail, and one more for a larger ayah number. */
const trailOf = (d: Pick<WordDraw, 'word' | 'trail' | 'fontFamily'>) => d.trail + (bigNumber(d.word, d.fontFamily) ? 1 : 0);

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
  /** The ayah number's own colours (the medallion, its fill, the digits); none: the ink. */
  readonly number?: NumberColors;
  /** Lines under letters (the word sheet's pair): [from, to) over `word`, a colour, 0 solid or 1 dotted. */
  readonly marks?: readonly WordMark[];
}

/** A line under some of a word's letters: [from, to) over the word, its colour, 0 solid or 1 dotted. */
export type WordMark = readonly [number, number, string, 0 | 1];

/** The three colours as the native view takes them: the medallion, its fill (0 for none), the digits. */
const nativeNumber = (n: NumberColors) => [processColor(n.ring) as number, n.fill ? (processColor(n.fill) as number) : 0, processColor(n.num) as number];

/**
 * The native view's props for a word: the Text's own string, and the runs shifted past the leading
 * no-break spaces, unchanged otherwise (no joiner, no moved cut). A bold word's ayah number keeps the
 * regular weight and no colour, as the Text draws it.
 */
export function nativeWordProps(d: WordDraw): Omit<QuranWordNativeProps, keyof ViewProps> {
  const text = NBSP.repeat(d.lead) + d.word + NBSP.repeat(trailOf(d));
  const [word, number] = d.bold ? splitAyahNumber(d.word) : [d.word, ''];
  const big = bigNumber(d.word, d.fontFamily);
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
    numberFrom: big ? d.lead + d.word.indexOf('\u06DD') : -1,
    numberTo: big ? d.lead + d.word.length + 1 : -1,
    color: processColor(d.ink) as number,
    ...(big && d.number ? { numberColors: nativeNumber(d.number) } : {}),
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
  const big = bigNumber(draw.word, draw.fontFamily);
  if (!Native) {
    // The Text path (the web gallery, the tests) draws the number as before, at the words' size and with no
    // room reserved for it (MushafPage counts the room on Android only): only the native view draws it larger.
    // One glyph holds the medallion and the digits here, so the number takes one colour: the medallion's.
    const [own, number] = big && draw.number ? splitAyahNumber(draw.word) : [draw.word, ''];
    const body: ReactNode = number ? (
      <>
        {draw.colors && draw.runs?.length ? <TajweedPieces text={own} runs={draw.runs.filter(([s]) => s < own.length)} colors={draw.colors} bold={draw.bold} /> : own}
        <Text allowFontScaling={false} style={[draw.bold && styles.regular, { color: draw.number!.ring }]}>{number}</Text>
      </>
    ) :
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
      {/* One piece, number and all: a number in a Text of its own (the regular weight of a bold word's) is
          measured as digits beside the medallion on phones that do not take it for Arabic script alone, and
          the word's box grew with it. The weights have the same widths, and nothing of this Text is seen. */}
      <Text allowFontScaling={false} {...textProps} style={[style, styles.clear, styles.unseen]}>
        {lead}
        {draw.word}
        {big ? NBSP.repeat(trailOf(draw)) : trail}
      </Text>
      {/* A plain View that lets every touch through to the Text: the native view alone did not (an Expo view
          does not follow pointerEvents), so a tap on a word opened nothing (20 Dec). */}
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={StyleSheet.absoluteFill}>
        <Native pointerEvents="none" style={StyleSheet.absoluteFill} {...nativeWordProps(draw)} />
      </View>
    </View>
  );
}

/** The Complex's font: its ascent and descent (hhea, 2400 and 1200 of 2048 units), in em. */
const ASCENT_EM = 2400 / 2048;
const DESCENT_EM = 1200 / 2048;

/**
 * An ayah number inside a paragraph of the ayah (its sheet, the ayah menu, Talib's verses), as the mushaf
 * draws it (Quran review, 21 Dec): on Android the native view in a small box set in the line, larger and
 * with bold digits; elsewhere the font's own glyph, larger. `size` is the paragraph's font size. It comes
 * after a no-break space, as `ayahMark` puts it.
 */
export function AyahNumberMark({ aya, size, color, number }: { aya: number; size: number; color: string; number?: NumberColors }) {
  const mark = `\u06DD${ARABIC_DIGITS(aya)}`;
  const Native = QuranWordNative;
  if (!Native)
    return (
      <Text allowFontScaling={false} style={{ color: number?.ring ?? color, fontSize: size * NUMBER_SCALE }}>
        {`${NBSP}${mark}`}
      </Text>
    );
  const text = mark + NBSP;
  // The box sits on the line's baseline (an inline view stands on it); the view draws its own line with the
  // baseline at the font's ascent, so it is moved down by the descent to put the two baselines together.
  return (
    <>
      {NBSP}
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={{ width: Math.ceil(size * ((1595 + 450) / 2048 - NUMBER_CUT_EM)), height: Math.ceil(size * (ASCENT_EM + DESCENT_EM)), transform: [{ translateY: size * DESCENT_EM }] }}
      >
        <Native
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          text={text}
          fontFamily={FONTS.mushaf}
          fontSize={size}
          bold={false}
          regularFrom={-1}
          numberFrom={0}
          numberTo={text.length}
          color={processColor(color) as number}
          {...(number ? { numberColors: nativeNumber(number) } : {})}
          runs={[]}
          runColors={[]}
        />
      </View>
    </>
  );
}

const ARABIC_DIGITS = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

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
