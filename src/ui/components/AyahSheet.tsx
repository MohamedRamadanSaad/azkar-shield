/**
 * An ayah's sheet (from the mushaf's ayah menu): its tafsir, a mark, a note saved on the device
 * («ملاحظاتي وعلاماتي»), copy and share. The ayah and the tafsir stay Arabic and right-aligned in
 * every interface language.
 *
 * The tafsir (design أ, Mohamed 17 Dec): three buttons over one text, الميسر, المختصر and معاني
 * الكلمات, from QuranEnc.com. The sheet opens on the one chosen last (also set in the mushaf's
 * options). Under each text, as QuranEnc asks: the book, its publisher, the version and the source,
 * opening the book's page there. The texts are shown as published; معاني الكلمات's lines
 * «word: meaning» get the word in bold.
 *
 * A swipe, or the two buttons under the text, goes to the ayah before or after with the sheet open and
 * the same tafsir chosen (a user's letter, 25 Dec). The swipe
 * goes the way the two buttons point.
 */
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Animated, Linking, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { NOTE_MAX, noteOf, setNote, toggleMark } from '../../domain/quranNotes';
import { SARF_SOURCE } from '../../data/quranMeta';
import { sheetTab, sheetTabs, type SheetTab } from '../../domain/quranSettings';
import type { SarfRow } from '../../domain/sarf';
import { TOTAL_AYAHS, dateKeyOf, juzOf } from '../../domain/wird';
import type { AyahText } from '../../services/quranText';
import { useApp } from '../../state/AppState';
import { ARABIC_TEXT, ayahMark, suraName, tafsirCredit, tafsirVersion } from '../quranUi';
import { AyahNumberMark } from '../mushaf/QuranWord';
import { FONTS, MIN_TOUCH, RADIUS, nastaliq } from '../theme';
import { useSwipeCards, type SwipeIntent } from '../useSwipeCards';
import { useUi } from '../useUi';
import { BottomSheet } from './BottomSheet';
import { Icon, type IconName } from './Icon';
import { SarfTable } from './SarfTable';
import { Segmented } from './Segmented';
import { useBackStep } from '../backSteps';

/** The ayah's size; its number is drawn larger and bold, as in the mushaf (AyahNumberMark). */
const AYAH_SIZE = 23;

interface Props {
  /** The ayah it opens on. */
  ayah: AyahText | null;
  /** With the ayah it was left on. */
  onClose: (last: AyahText | null) => void;
  /** Open with the note editor (from the ayah menu's «ملاحظة»). */
  note?: boolean;
}

export function AyahSheet({ ayah: opened, onClose, note: startNote = false }: Props) {
  const { settings, updateSettings, quran, clock } = useApp();
  const { t, tokens: c, rtl, lang } = useUi();
  const book: SheetTab = sheetTab(settings.quran.tafsir, lang);
  const [tafsir, setTafsir] = useState<string | null>(null);
  const [sarf, setSarf] = useState<SarfRow[] | null>(null);
  const [editing, setEditing] = useState(false);
  useBackStep(!!opened && editing && !startNote, () => setEditing(false));
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const [moved, setMoved] = useState<AyahText | null>(null);
  const ayah = opened && (moved ?? opened);
  const g = ayah?.g ?? -1;
  const close = () => onClose(ayah);
  // A note being written is not swiped away.
  const canGo = (to: SwipeIntent) => !editing && (to === 'next' ? g < TOTAL_AYAHS - 1 : g > 0);
  const go = (to: SwipeIntent) =>
    quran
      .ayahs([g + (to === 'next' ? 1 : -1)])
      .then(([next]) => next && setMoved(next))
      .catch(() => undefined);
  const swipe = useSwipeCards({ rtl, canGo, onSwipe: go });
  const note = ayah ? noteOf(settings.quranNotes, g) : null;
  const marked = settings.quranMarks.includes(g);

  useEffect(() => {
    setEditing(startNote && !moved);
    setCopied(false);
    setDraft(note?.text ?? '');
  }, [g]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setTafsir(null);
    setSarf(null);
    if (g < 0) return undefined;
    let live = true;
    if (book === 'sarf')
      quran
        .sarf(g)
        .then((x) => live && setSarf(x))
        .catch(() => live && setSarf([]));
    else
      quran
        .tafsir(g, book)
        .then((x) => live && setTafsir(x))
        .catch(() => live && setTafsir(''));
    return () => {
      live = false;
    };
  }, [g, book]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ayah) return null;
  const credit = book === 'sarf' ? { text: t.wird.sheet.sarf.credit(tafsirVersion(SARF_SOURCE.version, lang)), url: SARF_SOURCE.url } : tafsirCredit(book, t, lang);
  const chooseBook = (b: SheetTab) => updateSettings((s) => ({ ...s, quran: { ...s.quran, tafsir: b } }));
  const plain = `${ayah.text}${ayahMark(ayah.aya)}\n[${t.wird.ayah(suraName(ayah.sura, lang), ayah.aya)}]`;
  const save = () => {
    updateSettings((s) => ({ ...s, quranNotes: setNote(s.quranNotes, g, draft, dateKeyOf(clock())) }));
    setEditing(false);
  };
  const remove = () => {
    updateSettings((s) => ({ ...s, quranNotes: setNote(s.quranNotes, g, '', dateKeyOf(clock())) }));
    setDraft('');
    setEditing(false);
  };
  const copy = () =>
    Clipboard.setStringAsync(plain)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      })
      .catch(() => undefined);

  const action = (icon: IconName, label: string, onPress: () => void, testID: string, active = false) => (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={[styles.action, { backgroundColor: active ? c.accentSoft : c.bg }]}>
      <Icon name={icon} size={20} color={active ? c.accent : c.ink} fill={active && icon === 'bookmark' ? c.accent : 'none'} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.actionText, { color: active ? c.accent : c.ink }]}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <BottomSheet visible onClose={close} background={c.card} rtl={rtl} maxHeight="88%" testID="ayah-sheet">
      <View style={styles.head}>
        <View style={styles.grow}>
          <Text testID="ayah-sheet-title" style={[styles.title, { color: c.ink }]}>{t.wird.sheet.title(suraName(ayah.sura, lang), ayah.aya)}</Text>
          <Text style={[styles.small, { color: c.muted }]}>{t.wird.sheet.where(ayah.page, juzOf(ayah.g))}</Text>
        </View>
        <Pressable testID="ayah-sheet-close" accessibilityRole="button" accessibilityLabel={t.wird.sheet.close} onPress={close} style={[styles.close, { backgroundColor: c.bg }]}>
          <Icon name="close" size={18} color={c.ink} />
        </Pressable>
      </View>
      <Animated.View testID="ayah-sheet-swipe" {...swipe.panHandlers} style={[styles.swipe, swipe.style]}>
      <ScrollView key={g} style={styles.scroll} contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
        <Text testID="ayah-sheet-quran" accessibilityLanguage="ar" style={[styles.ayah, ARABIC_TEXT, { color: c.ink }]}>
          {ayah.text}
          <AyahNumberMark aya={ayah.aya} size={AYAH_SIZE} color={c.accent} />
        </Text>
        <View style={styles.actions}>
          {action('bookmark', marked ? t.wird.sheet.marked : t.wird.sheet.mark, () => updateSettings((s) => ({ ...s, quranMarks: toggleMark(s.quranMarks, g) })), 'ayah-mark', marked)}
          {action('plus', t.wird.sheet.note, () => (setDraft(note?.text ?? ''), setEditing(true)), 'ayah-note', !!note)}
          {action('copy', copied ? t.wird.sheet.copied : t.wird.sheet.copy, copy, 'ayah-copy', copied)}
          {action('share', t.wird.sheet.share, () => Share.share({ message: plain }).catch(() => undefined), 'ayah-share')}
        </View>

        {editing ? (
          <View style={[styles.box, { borderColor: c.accent }]}>
            <Text style={[styles.boxTitle, { color: c.ink }]}>{t.wird.sheet.myNote}</Text>
            <TextInput
              testID="ayah-note-input"
              multiline
              autoFocus
              maxLength={NOTE_MAX}
              value={draft}
              onChangeText={setDraft}
              placeholder={t.wird.sheet.notePlaceholder}
              placeholderTextColor={c.muted}
              style={[styles.input, { color: c.ink, backgroundColor: c.bg }]}
            />
            <View style={styles.row}>
              <Pressable testID="ayah-note-save" accessibilityRole="button" onPress={save} style={[styles.btn, { backgroundColor: c.accent }]}>
                <Text style={[styles.btnText, { color: c.onAccent }]}>{t.wird.sheet.save}</Text>
              </Pressable>
              {note ? (
                <Pressable testID="ayah-note-delete" accessibilityRole="button" onPress={remove} style={[styles.btn, { backgroundColor: c.bg }]}>
                  <Text style={[styles.btnText, { color: c.ink }]}>{t.wird.sheet.remove}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : note ? (
          <Pressable testID="ayah-note-original" onPress={() => (setDraft(note.text), setEditing(true))} style={[styles.box, { borderColor: c.line }]}>
            <Text style={[styles.boxTitle, { color: c.ink }]}>{t.wird.sheet.myNote}</Text>
            <Text style={[styles.noteText, { color: c.ink }]}>{note.text}</Text>
          </Pressable>
        ) : null}

        <View style={[styles.box, { borderColor: c.line, backgroundColor: c.bg }]}>
          <Segmented
            testID="ayah-tafsir-books"
            label={t.wird.sheet.tafsir}
            fill
            maxScale={1.3}
            lines={2}
            value={book}
            onChange={chooseBook}
            options={sheetTabs(lang).map((x) => ({ value: x, label: x === 'sarf' ? t.wird.sheet.sarf.tab : t.wird.sheet.books[x].tab }))}
            colors={{ track: c.accentSoft, active: c.accent, activeInk: c.onAccent, ink: c.ink }}
          />
          {book === 'sarf' ? (
            sarf === null ? (
              <Text style={[styles.tafsir, { color: c.muted }]}>{t.wird.reader.loading}</Text>
            ) : (
              <SarfTable ayahText={ayah.text} rows={sarf} />
            )
          ) : tafsir === null ? (
            <Text style={[styles.tafsir, { color: c.muted }]}>{t.wird.reader.loading}</Text>
          ) : !tafsir.trim() ? (
            <Text testID="ayah-tafsir-empty" style={[styles.tafsir, { color: c.muted }]}>{t.wird.sheet.noWords}</Text>
          ) : (
            <Text testID="ayah-tafsir-arabic" accessibilityLanguage={book === 'junagarhi' ? 'ur' : 'ar'} style={[styles.tafsir, ARABIC_TEXT, book === 'junagarhi' && nastaliq('ur', 16), { color: c.ink }]}>
              {book === 'seraj' ? wordLines(tafsir, c.accent) : tafsir}
            </Text>
          )}
          {/* The credit opens the book's page at QuranEnc, where a note on the text is reported. */}
          <Pressable accessibilityRole="link" accessibilityHint={credit.url} onPress={() => Linking.openURL(credit.url).catch(() => undefined)}>
            <Text testID="ayah-tafsir-credit" style={[styles.credit, { color: c.muted }]}>{credit.text}</Text>
          </Pressable>
        </View>
      </ScrollView>
      </Animated.View>
      <View style={styles.turn}>
        {(['prev', 'next'] as const).map((to) => (
          <Pressable
            key={to}
            testID={`ayah-sheet-${to}`}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canGo(to) }}
            disabled={!canGo(to)}
            onPress={() => {
              void go(to);
              swipe.enter(to);
            }}
            style={[styles.turnBtn, { backgroundColor: c.bg, opacity: canGo(to) ? 1 : 0.4 }]}
          >
            {to === 'prev' ? <Icon name={rtl ? 'chevronRight' : 'chevronLeft'} size={16} color={c.accent} /> : null}
            <Text numberOfLines={2} style={[styles.turnText, { color: c.ink }]}>{`${t.quran.listen[to]} `}</Text>
            {to === 'next' ? <Icon name={rtl ? 'chevronLeft' : 'chevronRight'} size={16} color={c.accent} /> : null}
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}

/** معاني الكلمات: each line «word: meaning», the word in bold; every character as published. */
function wordLines(text: string, accent: string) {
  return text.split(/\r?\n/).map((line, i, all) => {
    const at = line.indexOf(':');
    const end = i < all.length - 1 ? '\n' : '';
    return at > 0 ? (
      <Text key={i}>
        <Text style={[styles.word, { color: accent }]}>{line.slice(0, at)}</Text>
        {line.slice(at)}
        {end}
      </Text>
    ) : (
      <Text key={i}>{line + end}</Text>
    );
  });
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1, gap: 2 },
  title: { fontFamily: FONTS.bold, fontSize: 16 },
  small: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18 },
  close: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  swipe: { flexShrink: 1 },
  scroll: { flexGrow: 0 },
  turn: { flexDirection: 'row', gap: 8 },
  turnBtn: { flex: 1, minHeight: MIN_TOUCH, borderRadius: RADIUS.control, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 8 },
  turnText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 13.5, textAlign: 'center' },
  scrollBody: { gap: 12, paddingBottom: 6, paddingHorizontal: 6 },
  ayah: { fontFamily: FONTS.mushaf, fontSize: AYAH_SIZE, lineHeight: 46 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, minHeight: 58, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 2 },
  actionText: { fontFamily: FONTS.semibold, fontSize: 11.5, textAlign: 'center' },
  box: { borderWidth: 1, borderRadius: RADIUS.control, padding: 12, gap: 8 },
  boxTitle: { fontFamily: FONTS.bold, fontSize: 14 },
  input: { minHeight: 90, borderRadius: 10, padding: 10, fontFamily: FONTS.regular, fontSize: 15, textAlignVertical: 'top' },
  noteText: { fontFamily: FONTS.regular, fontSize: 14.5, lineHeight: 22 },
  row: { flexDirection: 'row', gap: 8 },
  btn: { flex: 1, minHeight: MIN_TOUCH, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontFamily: FONTS.bold, fontSize: 14 },
  tafsir: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 27 },
  word: { fontFamily: FONTS.bold },
  credit: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20, textDecorationLine: 'underline' },
});
