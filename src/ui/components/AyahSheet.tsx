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
 */
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { NOTE_MAX, noteOf, setNote, toggleMark } from '../../domain/quranNotes';
import { SARF_SOURCE } from '../../data/quranMeta';
import { SHEET_TABS, type SheetTab } from '../../domain/quranSettings';
import type { SarfRow } from '../../domain/sarf';
import { dateKeyOf, juzOf } from '../../domain/wird';
import type { AyahText } from '../../services/quranText';
import { useApp } from '../../state/AppState';
import { ARABIC_TEXT, ayahMark, suraName, tafsirCredit, tafsirVersion } from '../quranUi';
import { NUMBER_SCALE } from '../mushaf/QuranWord';

/** The ayah's size; its number is drawn larger (NUMBER_SCALE), as in the mushaf. */
const AYAH_SIZE = 23;
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';
import { BottomSheet } from './BottomSheet';
import { Icon, type IconName } from './Icon';
import { SarfTable } from './SarfTable';
import { Segmented } from './Segmented';

interface Props {
  ayah: AyahText | null;
  onClose: () => void;
  /** Open with the note editor (from the ayah menu's «ملاحظة»). */
  note?: boolean;
}

export function AyahSheet({ ayah, onClose, note: startNote = false }: Props) {
  const { settings, updateSettings, quran, clock } = useApp();
  const { t, tokens: c, rtl, lang } = useUi();
  const book: SheetTab = settings.quran.tafsir;
  const [tafsir, setTafsir] = useState<string | null>(null);
  const [sarf, setSarf] = useState<SarfRow[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const g = ayah?.g ?? -1;
  const note = ayah ? noteOf(settings.quranNotes, g) : null;
  const marked = settings.quranMarks.includes(g);

  useEffect(() => {
    setEditing(startNote);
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
    <BottomSheet visible onClose={onClose} background={c.card} rtl={rtl} maxHeight="88%" testID="ayah-sheet">
      <View style={styles.head}>
        <View style={styles.grow}>
          <Text testID="ayah-sheet-title" style={[styles.title, { color: c.ink }]}>{t.wird.sheet.title(suraName(ayah.sura, lang), ayah.aya)}</Text>
          <Text style={[styles.small, { color: c.muted }]}>{t.wird.sheet.where(ayah.page, juzOf(ayah.g))}</Text>
        </View>
        <Pressable testID="ayah-sheet-close" accessibilityRole="button" accessibilityLabel={t.wird.sheet.close} onPress={onClose} style={[styles.close, { backgroundColor: c.bg }]}>
          <Icon name="close" size={18} color={c.ink} />
        </Pressable>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
        <Text testID="ayah-sheet-quran" accessibilityLanguage="ar" style={[styles.ayah, ARABIC_TEXT, { color: c.ink }]}>
          {ayah.text}
          <Text style={{ color: c.accent, fontSize: AYAH_SIZE * NUMBER_SCALE }}>{ayahMark(ayah.aya)}</Text>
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
            options={SHEET_TABS.map((x) => ({ value: x, label: x === 'sarf' ? t.wird.sheet.sarf.tab : t.wird.sheet.books[x].tab }))}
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
            <Text testID="ayah-tafsir-arabic" accessibilityLanguage="ar" style={[styles.tafsir, ARABIC_TEXT, { color: c.ink }]}>
              {book === 'seraj' ? wordLines(tafsir, c.accent) : tafsir}
            </Text>
          )}
          {/* The credit opens the book's page at QuranEnc, where a note on the text is reported. */}
          <Pressable accessibilityRole="link" accessibilityHint={credit.url} onPress={() => Linking.openURL(credit.url).catch(() => undefined)}>
            <Text testID="ayah-tafsir-credit" style={[styles.credit, { color: c.muted }]}>{credit.text}</Text>
          </Pressable>
        </View>
      </ScrollView>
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
  scroll: { flexGrow: 0 },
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
