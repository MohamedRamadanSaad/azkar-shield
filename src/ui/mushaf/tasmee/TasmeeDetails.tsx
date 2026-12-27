/**
 * «تفاصيل التسميع» (Mohamed, 20 Dec, design ب): a saved tasmee's ayahs with the places noted marked as on
 * the page while reciting (a different word and a pronunciation note underlined, a word not heard shaded,
 * something added marked at the foot before the word). A tap on a marked word opens its place: what was
 * noted, «الصحيح» in the mushaf's font with its tajweed colours, a button to hear the recording from there,
 * and «أحكام هذه الكلمة» with the verses of «تحفة الأطفال» and «الجزرية» and their short explanations.
 *
 * The tasmee notes words (a different one, one not heard, one added), never how a rule was performed, so
 * the rules are listed for review, and the limits line says so. What the engine heard is never shown as
 * text. Records from before 1.2.8 (216) kept only their counts.
 */
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { pageOf } from '../../../domain/wird';
import { wordRules } from '../../../domain/wordTajweed';
import { tajweedColors } from '../../../domain/tajweed';
import type { NoteKind, SavedNote, TasmeeRecord } from '../../../domain/tasmee';
import type { QuranText } from '../../../services/quranText';
import { RuleRows } from '../../components/WordTajweedSheet';
import { Icon } from '../../components/Icon';
import { FONTS, MIN_TOUCH } from '../../theme';
import { ayahWordsOn, type AyahWord } from '../MushafPage';
import type { MushafColors } from '../mushafArt';
import { QuranWords, QuranWordText, splitAyahNumber, tajweedColoursDrawn } from '../QuranWord';
import { styles as sheet } from './tasmeeStyles';

/** The ayahs of a saved tasmee that have places noted, in order. */
export const notedAyahs = (notes: readonly SavedNote[]) => [...new Set(notes.map((n) => n.g))].sort((a, b) => a - b);

/** The notes on one word (an addition is noted on the word it comes before). */
export const notesOn = (notes: readonly SavedNote[], g: number, w: number) => notes.filter((n) => n.g === g && n.w === w);

/** The words of the given ayahs with their tajweed runs, from the pages they are on (an ayah may go on to the next page). */
export function useAyahWords(quran: QuranText, gs: readonly number[]): Map<number, AyahWord[]> | null {
  const [words, setWords] = useState<Map<number, AyahWord[]> | null>(null);
  const key = gs.join(',');
  useEffect(() => {
    let live = true;
    setWords(null);
    if (!gs.length) {
      setWords(new Map());
      return;
    }
    const pages = [...new Set(gs.flatMap((g) => [pageOf(g), pageOf(g) + 1]))].filter((p) => p >= 1 && p <= 604);
    void Promise.all(pages.map((p) => quran.page(p).then((lines) => [p, lines] as const)))
      .then((all) => {
        if (!live) return;
        const byPage = new Map(all);
        const m = new Map<number, AyahWord[]>();
        for (const g of gs) m.set(g, [...ayahWordsOn(byPage.get(pageOf(g)) ?? [], g), ...ayahWordsOn(byPage.get(pageOf(g) + 1) ?? [], g)]);
        setWords(m);
      })
      .catch(() => live && setWords(new Map()));
    return () => {
      live = false;
    };
  }, [quran, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return words;
}

interface Marks {
  readonly mark: string;
  readonly markBg: string;
}

/** The kind that decides a word's look when it carries several notes: what was said first, the voice's last. */
const LOOK_ORDER: readonly NoteKind[] = ['different', 'notHeard', 'pron'];

/** The saved tasmee's ayahs, its marked words tappable. */
export function DetailsAyahs({
  rec,
  words,
  c,
  marks,
  kindName,
  ayahRef,
  onWord,
}: {
  rec: TasmeeRecord & { notes: readonly SavedNote[] };
  words: Map<number, AyahWord[]>;
  c: MushafColors;
  marks: Marks;
  kindName: (k: NoteKind) => string;
  ayahRef: (g: number) => string;
  onWord: (g: number, w: number) => void;
}) {
  const gs = useMemo(() => notedAyahs(rec.notes), [rec.notes]);
  return (
    <>
      {gs.map((g) => {
        const list = words.get(g) ?? [];
        return (
          <View key={g} testID={`tasmee-detail-ayah-${g}`} style={[sheet.card, { borderColor: c.line, backgroundColor: c.page }]}>
            <Text style={[sheet.hint, { color: c.muted }]}>{ayahRef(g)}</Text>
            {/* The mushaf's words (Arabic in every language: the audit's «arabic» container). */}
            <View testID={`tasmee-detail-arabic-${g}`} style={styles.row}>
              {list.map((word, w) => {
                const here = notesOn(rec.notes, g, w);
                const look = LOOK_ORDER.find((k) => here.some((n) => n.k === k)) ?? null;
                const added = here.some((n) => n.k === 'added');
                const marked = look !== null || added;
                const [plain] = splitAyahNumber(word.text);
                const draw = (
                  <QuranWordText
                    draw={{ word: word.text, lead: 1, trail: 1, runs: null, colors: null, bold: false, fontFamily: FONTS.mushaf, fontSize: 22, ink: c.ink }}
                    style={[styles.word, { color: c.ink }]}
                  />
                );
                if (!marked) return <View key={w}>{draw}</View>;
                return (
                  <Pressable
                    key={w}
                    testID={`tasmee-detail-word-${g}-${w}`}
                    accessibilityRole="button"
                    accessibilityLanguage="ar"
                    accessibilityLabel={`${here.map((n) => kindName(n.k)).join('، ')}: ${plain}`}
                    onPress={() => onWord(g, w)}
                    hitSlop={4}
                    style={[styles.marked, look === 'notHeard' && { backgroundColor: marks.markBg }]}
                  >
                    {draw}
                    {look === 'different' || look === 'pron' ? <View pointerEvents="none" style={[styles.underline, look === 'pron' && styles.underlineLight, { borderColor: marks.mark }]} /> : null}
                    {/* Something added before the word: a small triangle at the foot of the gap, touching no letter. */}
                    {added ? <View pointerEvents="none" style={[styles.added, { borderBottomColor: marks.mark }]} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </>
  );
}

/** One place: what was noted, the right word, the recording from there, and the word's rules. */
export function DetailsWord({
  notes,
  word,
  next,
  where,
  c,
  dark,
  texts,
  canPlay,
  onPlay,
}: {
  notes: readonly SavedNote[];
  word: AyahWord | undefined;
  next: AyahWord | undefined;
  where: string;
  c: MushafColors;
  dark: boolean;
  texts: {
    kindName: (k: NoteKind) => string;
    explain: (n: SavedNote) => string;
    experimental: string;
    fixed: string;
    fixedText: string;
    correct: string;
    playHere: string;
    noPlay: string;
    rulesTitle: string;
    rulesNote: string;
    noRule: string;
    sources: string;
    footer: string;
  };
  canPlay: boolean;
  onPlay: (t: number) => void;
}) {
  const plain = word ? splitAyahNumber(word.text)[0] : '';
  const colours = tajweedColoursDrawn ? tajweedColors(dark) : null;
  // The rules only where their colours are drawn (Islamic review, 20 Dec: never the rules without their colours).
  const keys = word && tajweedColoursDrawn ? wordRules([{ text: plain, runs: word.runs }], next) : [];
  const t = notes.find((n) => n.t !== undefined)?.t;
  return (
    <>
      {notes.map((n, i) => (
        <View key={i} testID={`tasmee-detail-note-${n.k}`} style={styles.noteRow}>
          <View style={styles.kindRow}>
            <View style={[styles.kind, { backgroundColor: c.chip }]}>
              <Text style={[sheet.small, { color: c.ink }]}>{texts.kindName(n.k)}</Text>
            </View>
            {n.f ? (
              <View testID="tasmee-detail-fixed" style={[styles.kind, { backgroundColor: c.hl }]}>
                <Text style={[sheet.small, { color: c.ink }]}>{`✓ ${texts.fixed}`}</Text>
              </View>
            ) : null}
            {n.k === 'pron' ? (
              <View style={[styles.kind, { backgroundColor: c.chip }]}>
                <Text style={[sheet.small, { color: c.ink }]}>{texts.experimental}</Text>
              </View>
            ) : null}
          </View>
          <Text style={[sheet.body, { color: c.ink }]}>{texts.explain(n)}</Text>
          {n.f ? <Text style={[sheet.body, { color: c.ink }]}>{texts.fixedText}</Text> : null}
        </View>
      ))}

      <View style={[styles.correctBox, { backgroundColor: c.page, borderColor: c.line }]}>
        <Text style={[sheet.small, { color: c.green }]}>{texts.correct}</Text>
        {word ? (
          <QuranWords
            testID="tasmee-detail-arabic-correct"
            words={[{ text: plain, runs: word.runs }]}
            colors={colours}
            fontFamily={FONTS.mushaf}
            fontSize={38}
            ink={c.ink}
            textStyle={styles.big}
            rowStyle={styles.bigRow}
          />
        ) : null}
        <Text style={[sheet.small, { color: c.muted }]}>{where}</Text>
      </View>

      {canPlay && t !== undefined ? (
        <Pressable
          testID="tasmee-detail-play"
          accessibilityRole="button"
          onPress={() => onPlay(t)}
          style={[styles.play, { backgroundColor: c.green }]}
        >
          <Icon name="play" size={18} color={c.onGreen} />
          <Text style={[sheet.btnText, { color: c.onGreen }]}>{texts.playHere}</Text>
        </Pressable>
      ) : (
        <Text testID="tasmee-detail-noplay" style={[sheet.small, { color: c.muted }]}>
          {texts.noPlay}
        </Text>
      )}

      {tajweedColoursDrawn ? (
        <View testID="tasmee-detail-rules" style={styles.rules}>
          <Text style={[sheet.rowLabel, { color: c.ink }]}>{texts.rulesTitle}</Text>
          <Text style={[sheet.small, { color: c.muted }]}>{texts.rulesNote}</Text>
          {keys.length ? <RuleRows keys={keys} c={c} dark={dark} testPrefix="tasmee-detail" /> : <Text style={[sheet.body, { color: c.muted }]}>{texts.noRule}</Text>}
          <Text style={[sheet.small, { color: c.muted }]}>{texts.sources}</Text>
          <Text style={[sheet.small, { color: c.ink }]}>{texts.footer}</Text>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', direction: 'rtl', flexWrap: 'wrap', rowGap: 2 },
  word: { fontFamily: FONTS.mushaf, fontSize: 22, lineHeight: 42, writingDirection: 'rtl', includeFontPadding: false },
  marked: { borderRadius: 6, minHeight: MIN_TOUCH, justifyContent: 'center' },
  underline: { position: 'absolute', start: 4, end: 4, bottom: 4, borderBottomWidth: 2 },
  underlineLight: { borderBottomWidth: 1.25, opacity: 0.6 },
  added: { position: 'absolute', end: -3, bottom: 2, width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderBottomWidth: 6, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  noteRow: { gap: 4 },
  kindRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  kind: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  correctBox: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center', gap: 2 },
  big: { fontFamily: FONTS.mushaf, fontSize: 38, lineHeight: 72, writingDirection: 'rtl', textAlign: 'center' },
  bigRow: { justifyContent: 'center', paddingVertical: 3 },
  play: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: MIN_TOUCH, borderRadius: 12, paddingHorizontal: 14 },
  rules: { gap: 8 },
});
