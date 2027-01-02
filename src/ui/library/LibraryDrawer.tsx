/** The open book's index from the side, as in رياض الصالحين (Mohamed, 29 Dec: «منيو فوق بتختصر شكل وتبويبات الكتاب»). */
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { searchable } from '../../domain/hisn';
import { chapterOfPage, marksOf } from '../../domain/library';
import { useApp } from '../../state/AppState';
import { Icon } from '../components/Icon';
import { SideDrawer } from '../components/SideDrawer';
import { FONTS, MIN_TOUCH } from '../theme';
import { chapterOfMark, ChapterRow, MarkRow, placeOf } from './BookScreen';
import { useWords } from './LibraryScreens';
import { useBook } from './useLibrary';

export function LibraryDrawer({ visible, onClose, id, onRead }: { visible: boolean; onClose: () => void; id: number; onRead: (at: number, block?: number, y?: number) => void }) {
  const { settings } = useApp();
  const { w, f, tokens: c } = useWords();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'index' | 'marks'>('index');
  const list = useRef<FlatList<number>>(null);
  const book = useBook(id);
  const lib = settings.library;
  const stopped = lib.at[id];
  const here = !book || stopped === undefined ? -1 : book.kind === 'pages' ? chapterOfPage(book, stopped) : stopped;
  useEffect(() => {
    if (!visible) return undefined;
    setQuery('');
    setTab('index');
    // The open chapter is brought into view.
    const timer = here > 6 ? setTimeout(() => list.current?.scrollToIndex({ index: here, viewPosition: 0.3, animated: false }), 60) : undefined;
    return () => clearTimeout(timer);
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => {
    const q = searchable(query);
    return (book?.toc ?? []).flatMap((e, at) => (!q || searchable(e.t).includes(q) ? [at] : []));
  }, [book, query]);
  if (!book) return null;
  const marks = marksOf(lib, id);
  const marked = new Set(marks.map((m) => chapterOfMark(book, m)));
  const chip = (x: typeof tab, label: string) => (
    <Pressable testID={`drawer-tab-${x}`} accessibilityRole="button" accessibilityState={{ selected: tab === x }} onPress={() => setTab(x)} style={[styles.chip, { backgroundColor: tab === x ? c.accent : c.card }]}>
      <Text style={[styles.chipText, { color: tab === x ? c.onAccent : c.ink }]}>{label}</Text>
    </Pressable>
  );
  return (
    <SideDrawer visible={visible} onClose={onClose} testID="library-drawer" tools="library-drawer" title={<Text accessibilityRole="header" style={[styles.title, { color: c.ink }]} testID="library-drawer-book-arabic">{book.title}</Text>}>
      <View style={styles.chips}>
        {chip('index', w.index)}
        {chip('marks', w.marks)}
      </View>
      {tab === 'marks' ? (
        <FlatList
          testID="drawer-marks"
          data={marks}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={[styles.empty, { color: c.muted }]}>{w.marksEmpty}</Text>}
          renderItem={({ item: m }) => (
            <MarkRow
              book={book}
              mark={m}
              page={book.kind === 'pages' ? f.num(m.at) : undefined}
              c={c}
              onPress={() => {
                onClose();
                onRead(m.at, m.b, m.y);
              }}
            />
          )}
        />
      ) : null}
      {tab === 'index' && book.toc.length > 12 ? (
        <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
          <Icon name="search" size={18} color={c.muted} />
          <TextInput testID="library-drawer-search" value={query} onChangeText={setQuery} placeholder={w.indexSearch} placeholderTextColor={c.muted} accessibilityLabel={w.indexSearch} style={[styles.input, { color: c.ink }]} />
        </View>
      ) : null}
      {tab === 'index' ? <FlatList
        ref={list}
        data={rows}
        keyExtractor={(at) => String(at)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        initialNumToRender={24}
        onScrollToIndexFailed={({ averageItemLength, index }) => list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false })}
        renderItem={({ item: at }) => {
          return (
            <ChapterRow
              book={book}
              at={at}
              num={f.num(at + 1)}
              marked={marked.has(at)}
              here={at === here}
              c={c}
              onPress={() => {
                onClose();
                onRead(placeOf(book, at));
              }}
            />
          );
        }}
      /> : null}
    </SideDrawer>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: FONTS.bold, fontSize: 21, lineHeight: 32 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, marginBottom: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1 },
  input: { flex: 1, minWidth: 0, height: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 14, paddingVertical: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, paddingBottom: 10 },
  chip: { maxWidth: '100%', minHeight: MIN_TOUCH, paddingVertical: 6, paddingHorizontal: 16, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 22 },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24, padding: 14 },
  list: { paddingHorizontal: 12, paddingBottom: 12 },
});
