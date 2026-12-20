/**
 * «تجويد الكلمة» (design أ, Mohamed 19 Dec): the sheet a long press on a word opens while the tajweed
 * colours are on. The word large with its coloured letters, then a row per rule on it (its colour, its
 * name as in «تحفة الأطفال», a short explanation, and the verses of «تحفة الأطفال» and «الجزرية» it rests
 * on, with their reference), the hand-written notes for Hafs's particular words and the openings of the
 * suras, and «أحكام الآية كلها» with how many places each rule is marked. The adjacent word can be added
 * (two at most).
 *
 * The poems' verses are not in the mushaf's font, each half on its own line under «من متن …», so a poet's
 * words are never taken for the Quran's (Islamic review, 19 Dec). The fixed line at the foot says that
 * tajweed is taken by hearing a qualified reciter. «تجريبي» stays on the sheet as on the layer.
 */
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TAJWEED_EXPLAIN, TAJWEED_REFS, type InfoKey, type MatnRef } from '../../data/tajweedInfo';
import { FATIHA_TEXT, WORD_NOTE_TEXT } from '../../data/tajweedNotes';
import { tajweedColors, TAJWEED_RULES, type TajweedRule } from '../../domain/tajweed';
import { matnVerse, sheetNotes, wordRules, type SheetWord } from '../../domain/wordTajweed';
import { QuranWords, splitAyahNumber } from '../mushaf/QuranWord';
import type { MushafColors } from '../mushaf/mushafArt';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { refOf } from '../../domain/wird';
import { suraName } from '../quranUi';
import { useUi } from '../useUi';
import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';

interface Props {
  readonly open: { readonly g: number; readonly words: readonly SheetWord[]; readonly next?: SheetWord } | null;
  readonly c: MushafColors;
  readonly dark: boolean;
  /** «أحكام الآية كلها»: each rule of the ayah with its places. */
  readonly counts: readonly (readonly [number, number])[] | null;
  readonly canPrev: boolean;
  readonly canNext: boolean;
  readonly onAdd: (side: 'prev' | 'next') => void;
  readonly onSingle: () => void;
  readonly onClose: () => void;
}

/** How many verses a rule shows before «عرض الأبيات كلها». */
const SHOWN = 2;

export function WordTajweedSheet({ open, c, dark, counts, canPrev, canNext, onAdd, onSingle, onClose }: Props) {
  const { t, f, lang, rtl } = useUi();
  const s = t.quran.tajweed.word;
  const colors = tajweedColors(dark);
  if (!open) return <BottomSheet visible={false} onClose={onClose} background={c.card} rtl={rtl} testID="word-tajweed"><View /></BottomSheet>;
  const keys = wordRules(open.words, open.next);
  const notes = sheetNotes(open.g, open.words);
  const placesOf = (n: number) => (n === 1 ? s.place1 : n === 2 ? s.place2 : s.places(f.num(n)));

  return (
    <BottomSheet visible onClose={onClose} background={c.card} rtl={rtl} testID="word-tajweed" maxHeight="88%">
      <View style={styles.head}>
        <Text style={[styles.title, { color: c.green }]} maxFontSizeMultiplier={1.3}>
          {s.title}
        </Text>
        <Text style={[styles.badge, { color: c.ink, backgroundColor: c.chip }]} maxFontSizeMultiplier={1.2}>
          {t.quran.tajweed.experimental}
        </Text>
        <View style={styles.flex} />
        <Pressable testID="word-tajweed-close" accessibilityRole="button" accessibilityLabel={t.quran.menu.close} onPress={onClose} hitSlop={8} style={styles.close}>
          <Icon name="close" size={20} color={c.muted} />
        </Pressable>
      </View>

      {/* The word(s), large, in the mushaf's font and colours (right to left whatever the language). */}
      <View style={[styles.wordBox, { backgroundColor: c.page, borderColor: c.line }]}>
        <QuranWords
          testID="word-tajweed-arabic-word"
          words={open.words.map((w) => ({ text: splitAyahNumber(w.text)[0], runs: w.runs }))}
          colors={colors}
          fontFamily={FONTS.mushaf}
          fontSize={40}
          ink={c.ink}
          textStyle={styles.word}
          rowStyle={styles.wordRow}
        />
        {/* Where the word is (islamic-reviewer, 19 Dec): the sura and the ayah, under the word. */}
        <Text testID="word-tajweed-where" style={[styles.where, { color: c.muted }]} maxFontSizeMultiplier={1.3}>
          {t.wird.sheet.title(suraName(refOf(open.g).sura, lang), refOf(open.g).aya)}
        </Text>
      </View>
      <View style={styles.chips}>
        {open.words.length === 1 ? (
          <>
            {canPrev ? <Chip c={c} testID="word-tajweed-prev" label={s.addPrev} onPress={() => onAdd('prev')} /> : null}
            {canNext ? <Chip c={c} testID="word-tajweed-next" label={s.addNext} onPress={() => onAdd('next')} /> : null}
          </>
        ) : (
          <Chip c={c} testID="word-tajweed-single" label={s.removeSecond} onPress={onSingle} />
        )}
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollIn} nestedScrollEnabled>
        {notes.uncoloured ? <Text testID="word-tajweed-uncoloured" style={[styles.warn, { color: c.ink, backgroundColor: c.chip }]}>{s.uncoloured}</Text> : null}

        {notes.fatiha ? (
          <View testID="word-tajweed-fatiha" style={[styles.row, { borderColor: c.line }]}>
            <Text style={[styles.ruleName, { color: c.ink }]}>{s.fatiha}</Text>
            <Text testID="word-tajweed-original-fatiha" style={[styles.explain, { color: c.ink }]}>{FATIHA_TEXT[lang].general}</Text>
            {FATIHA_TEXT[lang][notes.fatiha] ? <Text testID="word-tajweed-original-fatiha-letters" style={[styles.explain, { color: c.ink }]}>{FATIHA_TEXT[lang][notes.fatiha]}</Text> : null}
          </View>
        ) : null}

        <RuleRows keys={keys} c={c} dark={dark} />

        {notes.notes.map((n) => (
          <View key={n} testID={`word-tajweed-note-${n}`} style={[styles.row, { borderColor: c.line }]}>
            <Text style={[styles.ruleName, { color: c.ink }]}>{s.note}</Text>
            <Text testID={`word-tajweed-original-note-${n}`} style={[styles.explain, { color: c.ink }]}>{WORD_NOTE_TEXT[lang][n]}</Text>
          </View>
        ))}

        {!keys.length && !notes.notes.length && !notes.fatiha && !notes.uncoloured ? <Text style={[styles.explain, { color: c.muted }]}>{s.noRule}</Text> : null}

        {counts && counts.length ? (
          <View testID="word-tajweed-ayah" style={styles.ayahBox}>
            <Text style={[styles.ruleName, { color: c.green }]}>{s.inAyah}</Text>
            <View style={styles.chips}>
              {counts.map(([r, n]) => (
                <View key={r} style={[styles.countChip, { backgroundColor: c.chip }]}>
                  <View style={[styles.dot, { backgroundColor: colors[r] }]} />
                  <Text style={[styles.countText, { color: c.ink }]}>{t.quran.tajweed.rules[TAJWEED_RULES[r]]}</Text>
                  <Text style={[styles.countText, { color: c.muted }]}>{placesOf(n)}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <Text testID="word-tajweed-original-sources" style={[styles.sources, { color: c.muted }]}>{s.sources}</Text>
      </ScrollView>

      <Text testID="word-tajweed-footer" style={[styles.footer, { color: c.ink, borderColor: c.line }]}>
        {s.footer}
      </Text>
    </BottomSheet>
  );
}

/**
 * A row per rule of a word: its colour, its name, the short explanation and the verses of «تحفة الأطفال»
 * and «الجزرية» it rests on (two shown, the rest on a tap). The word sheet's, and «تفاصيل التسميع»'s.
 */
export function RuleRows({ keys, c, dark, testPrefix = 'word-tajweed' }: { keys: readonly InfoKey[]; c: MushafColors; dark: boolean; testPrefix?: string }) {
  const { t, f, lang } = useUi();
  const s = t.quran.tajweed.word;
  const colors = tajweedColors(dark);
  const [allFor, setAllFor] = useState<InfoKey | null>(null);
  const nameOf = (k: InfoKey) => (k in t.quran.tajweed.rules ? t.quran.tajweed.rules[k as TajweedRule] : s.extra[k as keyof typeof s.extra]);
  const colorOf = (k: InfoKey) => {
    const i = TAJWEED_RULES.indexOf(k as TajweedRule);
    return i >= 0 ? colors[i] : null;
  };
  const refLine = (r: MatnRef) => (r.book === 'tuhfa' ? s.refTuhfa(f.num(r.n)) : s.refJazariyya(f.num(r.n)));
  return (
    <>
    {keys.map((k) => {
        const color = colorOf(k);
        const refs = TAJWEED_REFS[k];
        const shown = allFor === k ? refs : refs.slice(0, SHOWN);
        return (
          <View key={k} testID={`${testPrefix}-rule-${k}`} style={[styles.row, { borderColor: c.line }]}>
            <View style={styles.nameRow}>
              <View style={[styles.dot, color ? { backgroundColor: color } : { borderWidth: 1.5, borderColor: c.muted }]} />
              <Text style={[styles.ruleName, { color: c.ink }]}>{nameOf(k)}</Text>
            </View>
            {/* The explanations quote the Quran's words in Arabic in every language. */}
            <Text testID={`${testPrefix}-original-explain-${k}`} style={[styles.explain, { color: c.ink }]}>{TAJWEED_EXPLAIN[lang][k]}</Text>
            {shown.map((r) => {
              const v = matnVerse(r);
              return (
                <View key={`${r.book}${r.n}`} testID={`${testPrefix}-ref-${r.book}-${r.n}`} style={[styles.ref, { backgroundColor: c.panel, borderColor: c.line }]}>
                  <Text style={[styles.refFrom, { color: c.green }]}>{r.book === 'tuhfa' ? s.fromTuhfa : s.fromJazariyya}</Text>
                  {v ? (
                    <View testID={`${testPrefix}-original-${r.book}-${r.n}`} accessibilityLanguage="ar" accessible style={styles.verse}>
                      <Text style={[styles.half, { color: c.ink }]}>{v[0]}</Text>
                      <Text style={[styles.half, { color: c.ink }]}>{v[1]}</Text>
                    </View>
                  ) : null}
                  <Text style={[styles.refLine, { color: c.muted }]}>{refLine(r)}</Text>
                </View>
              );
            })}
            {refs.length > SHOWN && allFor !== k ? (
              <Pressable testID={`${testPrefix}-more-${k}`} accessibilityRole="button" onPress={() => setAllFor(k)} style={styles.more}>
                <Text style={[styles.moreText, { color: c.green }]}>{s.moreVerses(f.num(refs.length))}</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </>
  );
}

function Chip({ c, label, onPress, testID }: { c: MushafColors; label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={[styles.chip, { backgroundColor: c.chip }]}>
      <Text style={[styles.chipText, { color: c.ink }]} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  where: { fontFamily: FONTS.medium, fontSize: 12.5, textAlign: 'center', marginTop: 2 },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: FONTS.bold, fontSize: 17 },
  badge: { fontFamily: FONTS.medium, fontSize: 11, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  close: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', marginEnd: -10 },
  wordBox: { borderWidth: StyleSheet.hairlineWidth, borderRadius: RADIUS.control, paddingVertical: 10, paddingHorizontal: 12, alignItems: 'center' },
  word: { fontFamily: FONTS.mushaf, fontSize: 40, lineHeight: 76, writingDirection: 'rtl', textAlign: 'center' },
  // Android, word by word: the Text's 76 pitch at 40 (the words are 70 high), centred.
  wordRow: { justifyContent: 'center', paddingVertical: 3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 999, justifyContent: 'center' },
  chipText: { fontFamily: FONTS.medium, fontSize: 13 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  scrollIn: { gap: 10, paddingBottom: 6 },
  warn: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21, padding: 12, borderRadius: RADIUS.control, overflow: 'hidden' },
  // A little room on both sides: Arabic marks and quotes at a line's end reach past the text's box (320 px, 19 Dec).
  row: { gap: 6, paddingBottom: 10, paddingHorizontal: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  ruleName: { fontFamily: FONTS.semibold, fontSize: 15 },
  explain: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 23 },
  ref: { borderWidth: StyleSheet.hairlineWidth, borderRadius: RADIUS.control, padding: 10, gap: 4 },
  refFrom: { fontFamily: FONTS.medium, fontSize: 12 },
  verse: { gap: 2, alignItems: 'center', direction: 'rtl' },
  half: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 26, writingDirection: 'rtl', textAlign: 'center' },
  refLine: { fontFamily: FONTS.regular, fontSize: 12 },
  more: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  moreText: { fontFamily: FONTS.medium, fontSize: 13 },
  ayahBox: { gap: 8, paddingTop: 2 },
  countChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  countText: { fontFamily: FONTS.regular, fontSize: 12 },
  sources: { fontFamily: FONTS.regular, fontSize: 11.5, lineHeight: 19, paddingHorizontal: 4 },
  footer: { fontFamily: FONTS.medium, fontSize: 12.5, lineHeight: 20, paddingTop: 8, paddingHorizontal: 4, borderTopWidth: StyleSheet.hairlineWidth },
});
