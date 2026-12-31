/**
 * «ملاحظاتي» and «علاماتي» of a book, side by side with how many there are of each (Mohamed, 31 Dec): a press opens
 * its list, with a search in what he wrote, and a press in the list goes to its place in the book.
 */
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { searchable } from '../../domain/hisn';
import type { BookMark, LibraryBook } from '../../domain/library';
import { listSep } from '../../i18n/format';
import { BottomSheet } from '../components/BottomSheet';
import { Icon, type IconName } from '../components/Icon';
import { FONTS, MIN_TOUCH, softCard } from '../theme';
import { useScreenSize } from '../useScreen';
import { chapterOfMark, MarkRow, MARK_COLOR } from './BookScreen';
import { useWords } from './LibraryScreens';

type Kind = 'notes' | 'marks';

/** A mark with words of his is a note; one without is a mark. */
export const ofKind = (marks: readonly BookMark[], kind: Kind): readonly BookMark[] => marks.filter((m) => (kind === 'notes' ? !!m.note : !m.note));

export function findMarks(book: LibraryBook, marks: readonly BookMark[], query: string): readonly BookMark[] {
  const q = searchable(query);
  return q ? marks.filter((m) => searchable(`${m.note} ${m.w ?? ''} ${book.toc[chapterOfMark(book, m)].t}`).includes(q)) : marks;
}

export function MyMarks({ book, marks, onGo }: { book: LibraryBook; marks: readonly BookMark[]; onGo: (m: BookMark) => void }) {
  const { w, v, f, lang, tokens: c, rtl } = useWords();
  const { height } = useScreenSize();
  const [open, setOpen] = useState<Kind | null>(null);
  // What was open stays in the sheet while it goes down.
  const [last, setLast] = useState<Kind>('notes');
  const [query, setQuery] = useState('');
  const mine = ofKind(marks, last);
  const found = useMemo(() => findMarks(book, mine, query), [book, mine, query]);
  const button = (kind: Kind, icon: IconName, label: string) => {
    const n = ofKind(marks, kind).length;
    return (
      <Pressable
        testID={`my-${kind}`}
        accessibilityRole="button"
        accessibilityLabel={`${label}${listSep(lang)}${f.num(n)}`}
        onPress={() => {
          setQuery('');
          setLast(kind);
          setOpen(kind);
        }}
        style={({ pressed }) => [softCard(c, 18), styles.button, pressed && styles.pressed]}
      >
        <View style={styles.head}>
          <Icon name={icon} size={22} color={MARK_COLOR} />
          <View style={[styles.count, { backgroundColor: n ? MARK_COLOR : c.bg }]}>
            <Text testID={`my-${kind}-count`} maxFontSizeMultiplier={1.2} style={[styles.countText, { color: n ? '#FFFFFF' : c.muted }]}>{f.num(n)}</Text>
          </View>
        </View>
        <Text style={[styles.label, { color: c.ink }]}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <>
      <View testID="book-marks" style={styles.row}>
        {button('notes', 'edit', v.notes)}
        {button('marks', 'bookmark', v.myMarks)}
      </View>
      <BottomSheet visible={open !== null} onClose={() => setOpen(null)} background={c.card} rtl={rtl} testID="my-marks-sheet">
        <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{last === 'notes' ? v.notes : v.myMarks}</Text>
        {mine.length ? (
          <View style={[styles.search, { backgroundColor: c.bg, borderColor: c.line }]}>
            <Icon name="search" size={18} color={c.muted} />
            <TextInput
              testID="my-marks-search"
              value={query}
              onChangeText={setQuery}
              placeholder={last === 'notes' ? v.findNote : v.findMark}
              placeholderTextColor={c.muted}
              accessibilityLabel={last === 'notes' ? v.findNote : v.findMark}
              returnKeyType="search"
              style={[styles.input, { color: c.ink }]}
            />
          </View>
        ) : null}
        <FlatList
          testID="my-marks-list"
          data={found}
          keyExtractor={(m) => String(m.id)}
          keyboardShouldPersistTaps="handled"
          style={{ maxHeight: Math.round(height * 0.55), flexGrow: 0 }}
          renderItem={({ item: m }) => (
            <MarkRow
              book={book}
              mark={m}
              page={book.kind === 'pages' ? f.num(m.at) : undefined}
              c={c}
              onPress={() => {
                setOpen(null);
                onGo(m);
              }}
            />
          )}
          ListEmptyComponent={<Text testID="my-marks-empty" style={[styles.empty, { color: c.muted }]}>{query ? w.noResults : w.marksEmpty}</Text>}
        />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  button: { flexGrow: 1, flexBasis: '45%', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 72, paddingHorizontal: 6, paddingVertical: 9 },
  // The number stands beside its icon.
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { textAlign: 'center', fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 23 },
  count: { minWidth: 26, height: 26, paddingHorizontal: 7, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: FONTS.bold, fontSize: 13, lineHeight: 20 },
  title: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 29 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1 },
  input: { flex: 1, minWidth: 0, height: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 14, paddingVertical: 0 },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24, textAlign: 'center', paddingVertical: 24 },
  pressed: { opacity: 0.85 },
});
