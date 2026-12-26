/** The pieces the طالب العلم pages share: its tint, the hadith in words, a lesson's verses, and the styles. */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { wordsOf } from '../../../domain/talib';
import { SECTION_COLORS } from '../../components/ColorTile';
import { type TalibEntry } from '../../talibData';
import { AyahNumberMark } from '../../mushaf/QuranWord';
import { FONTS, MIN_TOUCH, RADIUS } from '../../theme';
import { useUi } from '../../useUi';
import { TALIB_COLORS as K } from './palette';

export const TALIB_TINT = '#0B7A5A';
export const HADITH_TEXT = { fontFamily: FONTS.quranBold, writingDirection: 'rtl' } as const;

// ---------------------------------------------------------------- memorising

/** The arrow pointing back: right in Arabic, left otherwise. */
export const rtlArrow = (rtl: boolean) => (rtl ? '→' : '←');

/** The hadith in its words, some of them hidden (bars) or blanks. */
export function HadithWords({ matn, hidden, blanks, filled, verse }: { matn: string; hidden?: boolean; blanks?: readonly number[]; filled?: readonly number[]; verse?: boolean }) {
  const { tokens: c } = useUi();
  const words = wordsOf(matn);
  if (hidden)
    return (
      <View testID="talib-hidden-arabic" accessibilityLabel="…" style={styles.bars}>
        {words.map((w, i) => (
          <View key={i} style={[styles.bar, { width: 10 + w.length * 7, backgroundColor: c.chip }]} />
        ))}
      </View>
    );
  return (
    <Text testID="talib-text-arabic" style={[styles.hadith, HADITH_TEXT, { color: c.ink }]}>
      {verse ? '﴿' : '«'}
      {words.map((w, i) => {
        const blank = blanks?.includes(i) && !filled?.includes(i);
        return (
          // A blank shows dots, never the word (Mohamed, 16 Dec: «نقاط زي ما اتفقنا»).
          <Text key={i} style={blank ? { color: c.accent } : filled?.includes(i) ? { color: c.accent } : undefined}>
            {`${blank ? '……' : w}${i < words.length - 1 ? ' ' : ''}`}
          </Text>
        );
      })}
      {verse ? '﴾' : '»'}
    </Text>
  );
}

/** Memorising or reviewing, hadith after hadith: read it three times, fill its gaps, recite it hidden. */

/**
 * Not justified, unlike ARABIC_TEXT: Android places a box inside a justified line where it would stand
 * without the stretched spaces, so a number in the middle of a line lay over its word's last letter
 * (Mohamed, 26 Dec: «الرقم داخل في الآية»). A number at the text's end is on a line that never stretches.
 */
const VERSES_TEXT = { writingDirection: 'rtl' } as const;

/** A Quran lesson's verses, whole, in the King Fahd Complex font, each with its number's mark. */
export function VerseBlock({ entry, size = 23 }: { entry: TalibEntry; size?: number }) {
  const { tokens: c } = useUi();
  return (
    <Text testID="talib-verse-arabic" accessibilityLanguage="ar" style={[styles.verse, VERSES_TEXT, { color: c.ink, fontSize: size, lineHeight: size * 2 }]}>
      {(entry.verses ?? []).map((v, k) => (
        <Text key={v.g}>
          {`${k ? ' ' : ''}${v.text}`}
          <AyahNumberMark aya={v.aya} size={size} color={SECTION_COLORS.quran} />
        </Text>
      ))}
    </Text>
  );
}

/**
 * A lesson's three stages as a stepper (Mohamed, 26 Dec: «ستيبر بأرقام ١ ٢ ٣ وتحت كل رقم اسم
 * المرحلة»): a number in a circle, a line between them that fills as they are done, the name under each.
 * A stage already done opens again (16 Dec).
 */
export function Steps({ names, at, onStep }: { names: readonly string[]; at: number; onStep: (i: 0 | 1 | 2) => void }) {
  const { f, tokens: c } = useUi();
  return (
    <View accessibilityRole="tablist" style={styles.steps}>
      {names.map((x, i) => (
        <Pressable
          key={x}
          testID={`talib-step-${i}`}
          accessibilityRole="tab"
          accessibilityLabel={`${f.num(i + 1)}، ${x}`}
          accessibilityState={{ selected: i === at, disabled: i >= at }}
          disabled={i >= at}
          onPress={() => onStep(i as 0 | 1 | 2)}
          style={styles.step}
        >
          <View style={styles.stepRow}>
            <View style={[styles.stepLine, { backgroundColor: i === 0 ? 'transparent' : i <= at ? c.accent : c.line }]} />
            <View style={[styles.stepDot, { backgroundColor: i === at ? c.accent : i < at ? c.accentSoft : c.card, borderColor: i <= at ? c.accent : c.line }]}>
              <Text maxFontSizeMultiplier={1.2} style={[styles.stepNum, { color: i === at ? c.onAccent : i < at ? c.accent : c.muted }]}>{f.num(i + 1)}</Text>
            </View>
            <View style={[styles.stepLine, { backgroundColor: i === names.length - 1 ? 'transparent' : i < at ? c.accent : c.line }]} />
          </View>
          {/* A third of the row: «compreensão» left its cell at 320 with large text. */}
          <Text maxFontSizeMultiplier={1.1} style={[styles.stepText, { color: i === at ? c.ink : i < at ? c.accent : c.muted }]}>{x}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** A verse offered as a choice: whole, with its mark and its place under it. */

export const styles = StyleSheet.create({
  peekScroll: { flexShrink: 1 },
  peekBody: { gap: 10 },
  peekFrame: { alignSelf: 'center', borderWidth: 1, borderRadius: 6, overflow: 'hidden' },
  peekVeil: { backgroundColor: 'rgba(246, 235, 207, 0.55)', alignItems: 'center', justifyContent: 'center' },
  lockBadge: { width: 64, height: 64, borderRadius: 32, backgroundColor: K.gold.button, borderWidth: 3, borderColor: K.gold.lockRing, alignItems: 'center', justifyContent: 'center' },
  page: { padding: 16, paddingBottom: 32, gap: 12 },
  guideDots: { justifyContent: 'center', gap: 6 },
  guideDot: { height: 8, borderRadius: 4 },
  guideCard: { alignItems: 'center', paddingVertical: 24, gap: 12 },
  guideIcon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  guideNum: { minWidth: 28, height: 26, borderRadius: 13, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  stretch: { alignSelf: 'stretch' },
  card: { borderRadius: RADIUS.card, borderWidth: 1, padding: 14, gap: 8 },
  h1: { fontFamily: FONTS.bold, fontSize: 21, lineHeight: 32, textAlign: 'center' },
  h2: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 26 },
  body: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 23 },
  credit: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 19 },
  hint: { fontFamily: FONTS.medium, fontSize: 12.5, lineHeight: 20 },
  label: { fontFamily: FONTS.semibold, fontSize: 14.5, lineHeight: 22 },
  small: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 18 },
  hadith: { fontSize: 22, lineHeight: 44 },
  verse: { fontFamily: FONTS.mushaf },
  hadithLine: { fontSize: 17, lineHeight: 30 },
  chapter: { borderRadius: 16, borderWidth: 1.5, paddingVertical: 6, paddingHorizontal: 10, gap: 6 },
  check: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { maxWidth: '100%', minHeight: MIN_TOUCH - 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 18, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 20, flexShrink: 1 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: FONTS.bold, fontSize: 11.5, lineHeight: 16 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5 },
  wordChip: { fontSize: 19, lineHeight: 32 },
  input: { minHeight: MIN_TOUCH + 4, borderWidth: 1, borderRadius: RADIUS.control, paddingHorizontal: 12, fontFamily: FONTS.semibold, fontSize: 16 },
  btn: { minHeight: MIN_TOUCH + 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, flexDirection: 'row', gap: 8 },
  btnSmall: { minHeight: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnText: { fontFamily: FONTS.bold, fontSize: 15, textAlign: 'center' },
  link: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontFamily: FONTS.semibold, fontSize: 14 },
  iconBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH - 6, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1 },
  pillText: { fontFamily: FONTS.semibold, fontSize: 12.5 },
  band: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  bandText: { fontFamily: FONTS.bold, fontSize: 12 },
  bandLine: { flex: 1, height: 1 },
  gate: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, borderWidth: 2, maxWidth: '92%' },
  gateText: { fontFamily: FONTS.bold, fontSize: 12.5, flexShrink: 1 },
  station: { position: 'absolute', width: 40, height: 40, borderRadius: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  stationText: { fontFamily: FONTS.bold, fontSize: 13 },
  fill: { flex: 1 },
  foot: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, borderTopWidth: StyleSheet.hairlineWidth },
  levels: { flexDirection: 'row', gap: 8 },
  level: { flex: 1, minWidth: 0, gap: 4 },
  levelText: { fontFamily: FONTS.semibold, fontSize: 12.5, lineHeight: 19, textAlign: 'center' },
  steps: { flexDirection: 'row' },
  step: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH, alignItems: 'center', gap: 4 },
  stepRow: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center' },
  stepLine: { flex: 1, height: 3 },
  stepDot: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  stepNum: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 24 },
  stepText: { fontFamily: FONTS.bold, fontSize: 12.5, lineHeight: 19, textAlign: 'center', paddingHorizontal: 3 },
  bars: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 8 },
  bar: { height: 14, borderRadius: 7 },
  opt: { minHeight: MIN_TOUCH + 4, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 8, justifyContent: 'center' },
  optText: { fontSize: 19, lineHeight: 32 },
  slot: { minHeight: MIN_TOUCH + 4, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 6, justifyContent: 'center' },
  progress: { flexDirection: 'row', gap: 4 },
  progressStep: { flex: 1, height: 6, borderRadius: 3 },
  medal: { width: 120, height: 120, borderRadius: 60, borderWidth: 3, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  medalText: { fontFamily: FONTS.bold, fontSize: 24 },
  certFrame: { alignSelf: 'center', borderWidth: 1, borderRadius: 4, overflow: 'hidden' },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, borderWidth: 1, padding: 12, minHeight: 72 },
  tileBar: { height: 6, borderRadius: 3, marginTop: 6, overflow: 'hidden' },
});
