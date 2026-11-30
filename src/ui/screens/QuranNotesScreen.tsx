/**
 * «ملاحظاتي وعلاماتي»: the notes and marks written on ayahs in the reader,
 * newest first. Kept on the device only. Tapping one opens its page in the
 * reader at that ayah.
 */
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PAGE_STARTS } from '../../data/quranMeta';
import { pageOf, refOf, TOTAL_AYAHS } from '../../domain/wird';
import { useApp } from '../../state/AppState';
import { Segmented } from '../components/Segmented';
import { keyDate, suraName } from '../quranUi';
import { FONTS, softCard } from '../theme';
import { useUi } from '../useUi';

/** The ayahs of the page holding `g`, to open the reader there. */
export const pageAyahs = (g: number): number[] => {
  const p = pageOf(g);
  const from = PAGE_STARTS[p - 1];
  const to = p < PAGE_STARTS.length ? PAGE_STARTS[p] : TOTAL_AYAHS;
  return Array.from({ length: to - from }, (_, i) => from + i);
};

interface Props {
  onOpen: (ayahs: readonly number[], at: number) => void;
}

export function QuranNotesScreen({ onOpen }: Props) {
  const { settings } = useApp();
  const { t, f, tokens: c, lang } = useUi();
  const [tab, setTab] = useState<'notes' | 'marks'>('notes');
  const notes = settings.quranNotes;
  const marks = settings.quranMarks;
  const seg = { track: c.card, active: c.accent, activeInk: c.onAccent, ink: c.muted };
  const ref = (g: number) => {
    const r = refOf(g);
    return t.wird.ayah(suraName(r.sura, lang), r.aya);
  };

  return (
    <ScrollView testID="quran-notes" contentContainerStyle={styles.body}>
      <Text style={[styles.sub, { color: c.muted }]}>{t.wird.list.sub}</Text>
      <Segmented
        testID="notes-tab"
        label={t.wird.list.title}
        fill
        value={tab}
        onChange={setTab}
        colors={seg}
        options={[
          { value: 'notes', label: t.wird.list.notes(notes.length) },
          { value: 'marks', label: t.wird.list.marks(marks.length) },
        ]}
      />
      {tab === 'notes' ? (
        notes.length ? (
          notes.map((n) => (
            <Pressable key={n.g} testID={`note-${n.g}`} accessibilityRole="button" onPress={() => onOpen(pageAyahs(n.g), n.g)} style={[softCard(c, 18), styles.card]}>
              <View style={styles.between}>
                <Text style={[styles.ref, { color: c.accent }]}>{ref(n.g)}</Text>
                <Text style={[styles.small, { color: c.muted }]}>{f.gregorianFull(keyDate(n.at))}</Text>
              </View>
              <Text numberOfLines={4} style={[styles.note, { color: c.ink }]}>
                {n.text}
              </Text>
            </Pressable>
          ))
        ) : (
          <Text testID="notes-empty" style={[styles.empty, { color: c.muted }]}>{t.wird.list.emptyNotes}</Text>
        )
      ) : marks.length ? (
        <View style={[softCard(c, 18), styles.list]}>
          {marks.map((g, i) => (
            <Pressable key={g} testID={`mark-${g}`} accessibilityRole="button" onPress={() => onOpen(pageAyahs(g), g)} style={[styles.markRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.line }]}>
              <Text style={[styles.ref, { color: c.ink }]}>{ref(g)}</Text>
              <Text style={[styles.small, { color: c.muted }]}>{t.wird.reader.page(pageOf(g))}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text testID="marks-empty" style={[styles.empty, { color: c.muted }]}>{t.wird.list.emptyMarks}</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, paddingBottom: 32, gap: 10 },
  sub: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 20 },
  card: { padding: 14, gap: 6 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  ref: { fontFamily: FONTS.semibold, fontSize: 14 },
  small: { fontFamily: FONTS.regular, fontSize: 12 },
  note: { fontFamily: FONTS.regular, fontSize: 14.5, lineHeight: 22 },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 22, textAlign: 'center', paddingVertical: 30, paddingHorizontal: 10 },
  list: { paddingHorizontal: 14 },
  markRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 52, gap: 8 },
});
