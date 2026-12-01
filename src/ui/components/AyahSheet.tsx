/**
 * An ayah's sheet (from the mushaf's ayah menu): التفسير الميسر of it, a mark, a note saved on
 * the device («ملاحظاتي وعلاماتي»), copy and share. The ayah and the tafsir
 * stay Arabic and right-aligned in every interface language.
 */
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { NOTE_MAX, noteOf, setNote, toggleMark } from '../../domain/quranNotes';
import { dateKeyOf, juzOf } from '../../domain/wird';
import type { AyahText } from '../../services/quranText';
import { useApp } from '../../state/AppState';
import { ARABIC_TEXT, ayahMark, suraName } from '../quranUi';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';
import { BottomSheet } from './BottomSheet';
import { Icon, type IconName } from './Icon';

interface Props {
  ayah: AyahText | null;
  onClose: () => void;
  /** Open with the note editor (from the ayah menu's «ملاحظة»). */
  note?: boolean;
}

export function AyahSheet({ ayah, onClose, note: startNote = false }: Props) {
  const { settings, updateSettings, quran, clock } = useApp();
  const { t, tokens: c, rtl, lang } = useUi();
  const [tafsir, setTafsir] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const g = ayah?.g ?? -1;
  const note = ayah ? noteOf(settings.quranNotes, g) : null;
  const marked = settings.quranMarks.includes(g);

  useEffect(() => {
    setTafsir(null);
    setEditing(startNote);
    setCopied(false);
    setDraft(note?.text ?? '');
    if (!ayah) return undefined;
    let live = true;
    quran
      .tafsir(ayah.g)
      .then((x) => live && setTafsir(x))
      .catch(() => live && setTafsir(''));
    return () => {
      live = false;
    };
  }, [g]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ayah) return null;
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
      <Text style={[styles.actionText, { color: active ? c.accent : c.ink }]}>{label}</Text>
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
          <Text style={{ color: c.accent }}>{ayahMark(ayah.aya)}</Text>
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
          <Text style={[styles.boxTitle, { color: c.accent }]}>{t.wird.sheet.tafsir}</Text>
          <Text testID="ayah-tafsir-arabic" accessibilityLanguage="ar" style={[styles.tafsir, ARABIC_TEXT, { color: c.ink }]}>
            {tafsir === null ? t.wird.reader.loading : tafsir}
          </Text>
          <Text style={[styles.small, { color: c.muted }]}>{t.wird.sheet.tafsirSource}</Text>
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1, gap: 2 },
  title: { fontFamily: FONTS.bold, fontSize: 16 },
  small: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18 },
  close: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 0 },
  scrollBody: { gap: 12, paddingBottom: 6, paddingHorizontal: 6 },
  ayah: { fontFamily: FONTS.mushaf, fontSize: 23, lineHeight: 46 },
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
});
