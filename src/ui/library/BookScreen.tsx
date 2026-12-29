/** A book's own page: its cover, its author, going on from where he stopped, and its index. */
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { searchable } from '../../domain/hisn';
import { chapterOfPage, placeKey, type LibraryBook } from '../../domain/library';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { LoadingMark } from '../heavy';
import { RIYADH_STAR } from '../screens/RiyadhScreen';
import { FONTS, MIN_TOUCH, softCard, type Tokens } from '../theme';
import { useScreenSize } from '../useScreen';
import { Cover, Turning } from './Cover';
import { useWords } from './LibraryScreens';
import { useLibrary } from './useLibrary';

export interface ChapterRowProps {
  book: LibraryBook;
  at: number;
  num: string;
  page?: string;
  fav: boolean;
  noted: boolean;
  here?: boolean;
  c: Tokens;
  onPress: () => void;
}
/** One chapter of the index: its number, its title, and its page in a printed book. A «كتاب» heads the chapters after it. */
export function ChapterRow({ book, at, num, page, fav, noted, here = false, c, onPress }: ChapterRowProps) {
  const title = book.toc[at].t;
  const head = /^كتاب\s/.test(title);
  const ink = here ? c.onAccent : c.ink;
  return (
    <Pressable testID={`chapter-${at}`} accessibilityRole="button" accessibilityState={{ selected: here }} onPress={onPress} style={({ pressed }) => [styles.row, { borderBottomColor: c.line }, here && [styles.rowHere, { backgroundColor: c.accent }], pressed && styles.pressed]}>
      <View style={[styles.num, { backgroundColor: here ? 'rgba(255,255,255,0.18)' : c.accentSoft }]}>
        <Text style={[styles.numText, { color: here ? c.onAccent : c.accent }]}>{num}</Text>
      </View>
      <Text testID="chapter-title-arabic" style={[styles.rowTitle, head && styles.rowHead, { color: ink }]}>{title}</Text>
      {noted ? <Icon name="file" size={16} color={here ? c.onAccent : c.accent} /> : null}
      {fav ? <Icon name="star" size={16} color={here ? c.onAccent : RIYADH_STAR} fill={here ? c.onAccent : RIYADH_STAR} strokeWidth={1.6} /> : null}
      {page ? <Text style={[styles.pageNo, { color: here ? c.onAccent : c.muted }]}>{page}</Text> : null}
    </Pressable>
  );
}

/** Where a chapter opens: its own place, or its page in a printed book. */
export const placeOf = (b: LibraryBook, at: number) => (b.kind === 'pages' ? (b.toc[at].p ?? 1) : at);

export function BookScreen({ id, onRead, onGone }: { id: number; onRead: (at: number) => void; onGone: () => void }) {
  const { settings } = useApp();
  const { w, f, tokens: c, rtl } = useWords();
  const { books, isHere, coming, failed, bring, drop } = useLibrary();
  const { width, fontScale } = useScreenSize();
  const [query, setQuery] = useState('');
  const [asking, setAsking] = useState(false);
  const book = books.find((b) => b.id === id);
  const rows = useMemo(() => {
    const q = searchable(query);
    return (book?.toc ?? []).flatMap((e, at) => (!q || searchable(e.t).includes(q) ? [at] : []));
  }, [book, query]);
  if (!book) return <LoadingMark icon="books" />;
  const here = isHere(book);
  const part = coming[id];
  const lib = settings.library;
  const stopped = lib.at[id];
  const stoppedAt = stopped === undefined ? undefined : book.kind === 'pages' ? chapterOfPage(book, stopped) : Math.min(stopped, book.toc.length - 1);
  const go = async (at: number) => {
    if (here) return onRead(at);
    if (part !== undefined) return;
    if (await bring(book)) onRead(at);
  };
  const start = stopped === undefined || stoppedAt === undefined ? placeOf(book, 0) : book.kind === 'pages' ? Math.min(stopped, book.pages) : stoppedAt;
  const cover = Math.min(150, Math.round(width * (fontScale > 1.2 ? 0.28 : 0.34)));
  return (
    <>
      <FlatList
        testID="library-book"
        data={rows}
        keyExtractor={(at) => String(at)}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={16}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.headGap}>
            <View style={[softCard(c, 22), styles.head]}>
              <Cover book={book} width={cover} radius={10} here={here} coming={part} />
              <View style={styles.words}>
                <Text testID="book-title-arabic" accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{book.title}</Text>
                <Text testID="book-by-arabic" style={[styles.by, { color: c.muted }]}>{book.by}</Text>
                <Text style={[styles.meta, { color: c.muted }]}>{w.chapters(book.toc.length, f.num(book.toc.length))}</Text>
                {book.kind === 'pages' ? <Text style={[styles.meta, { color: c.muted }]}>{w.pages(book.pages, f.num(book.pages))}</Text> : null}
              </View>
            </View>
            {failed === id ? <Text testID="library-failed" accessibilityLiveRegion="polite" style={[styles.notice, { color: c.ink, backgroundColor: c.accentSoft }]}>{w.failed}</Text> : null}
            <Pressable testID="book-start" accessibilityRole="button" accessibilityState={{ busy: part !== undefined }} onPress={() => void go(start)} style={({ pressed }) => [styles.start, { backgroundColor: c.accent }, pressed && styles.pressed]}>
              {part !== undefined ? <Turning size={22} color={c.onAccent} track="rgba(255,255,255,0.3)" /> : <Icon name={here ? 'book' : 'download'} size={20} color={c.onAccent} />}
              <Text style={[styles.startText, { color: c.onAccent }]}>{here ? (stopped === undefined ? w.begin : w.resume) : w.downloadOpen}</Text>
            </Pressable>
            {here && stoppedAt !== undefined ? <Text testID="book-stopped-arabic" style={[styles.stopped, { color: c.muted }]}>{book.toc[stoppedAt].t}</Text> : null}
            <Text accessibilityRole="header" style={[styles.heading, { color: c.ink }]}>{w.index}</Text>
            {book.toc.length > 12 ? (
              <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
                <Icon name="search" size={18} color={c.muted} />
                <TextInput testID="book-search" value={query} onChangeText={setQuery} placeholder={w.indexSearch} placeholderTextColor={c.muted} accessibilityLabel={w.indexSearch} style={[styles.input, { color: c.ink }]} />
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item: at, index }) => {
          const key = placeKey(id, at);
          const p = book.toc[at].p;
          return <View style={[styles.rowBack, index === 0 && styles.rowFirst, index === rows.length - 1 && styles.rowLast, { backgroundColor: c.card }]}><ChapterRow book={book} at={at} num={f.num(at + 1)} page={p ? f.num(p) : undefined} fav={lib.fav.includes(key)} noted={!!lib.notes[key]} c={c} onPress={() => void go(placeOf(book, at))} /></View>;
        }}
        ListEmptyComponent={<Text style={[styles.empty, { color: c.muted }]}>{w.noResults}</Text>}
        ListFooterComponent={
          <View style={styles.foot}>
            <Text style={[styles.meta, { color: c.muted }]}>{w.source}</Text>
            <Text style={[styles.meta, { color: c.muted }]}>{w.caveat}</Text>
            {here ? (
              <Pressable testID="book-remove" accessibilityRole="button" onPress={() => setAsking(true)} style={styles.remove}>
                <Icon name="trash" size={18} color={c.muted} />
                <Text style={[styles.removeText, { color: c.muted }]}>{w.remove}</Text>
              </Pressable>
            ) : null}
          </View>
        }
      />
      <BottomSheet visible={asking} onClose={() => setAsking(false)} background={c.card} rtl={rtl} testID="book-remove-sheet">
        <Text style={[styles.ask, { color: c.ink }]}>{w.removeAsk}</Text>
        <View style={styles.askRow}>
          <Pressable testID="book-keep" accessibilityRole="button" onPress={() => setAsking(false)} style={[styles.askBtn, { backgroundColor: c.accent }]}>
            <Text style={[styles.askText, { color: c.onAccent }]}>{w.keep}</Text>
          </Pressable>
          <Pressable testID="book-remove-yes" accessibilityRole="button" onPress={() => { setAsking(false); drop(id); onGone(); }} style={[styles.askBtn, { backgroundColor: c.bg }]}>
            <Text style={[styles.askText, { color: c.ink }]}>{w.removeYes}</Text>
          </Pressable>
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },
  list: { paddingHorizontal: 16, paddingBottom: 28 },
  headGap: { gap: 12, paddingBottom: 10 },
  head: { flexDirection: 'row', gap: 14, padding: 14, alignItems: 'center' },
  words: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 29 },
  by: { fontFamily: FONTS.medium, fontSize: 13.5, lineHeight: 22 },
  meta: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 20 },
  notice: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 21, borderRadius: 14, padding: 12, overflow: 'hidden' },
  start: { minHeight: 50, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  startText: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24 },
  stopped: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21, textAlign: 'center', marginTop: -4 },
  heading: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 27, marginTop: 4 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1 },
  input: { flex: 1, minWidth: 0, height: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 14, paddingVertical: 0 },
  rowBack: { paddingHorizontal: 10 },
  rowFirst: { borderTopStartRadius: 18, borderTopEndRadius: 18, paddingTop: 4 },
  rowLast: { borderBottomStartRadius: 18, borderBottomEndRadius: 18, paddingBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 8, paddingHorizontal: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  rowHere: { borderRadius: 12, borderBottomWidth: 0 },
  num: { minWidth: 34, height: 28, paddingHorizontal: 6, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: FONTS.bold, fontSize: 12 },
  rowTitle: { flex: 1, minWidth: 0, fontFamily: FONTS.medium, fontSize: 14.5, lineHeight: 24 },
  rowHead: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 26 },
  pageNo: { fontFamily: FONTS.medium, fontSize: 12 },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 20 },
  foot: { gap: 6, paddingTop: 16 },
  remove: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, alignSelf: 'flex-start' },
  removeText: { fontFamily: FONTS.semibold, fontSize: 14 },
  ask: { fontFamily: FONTS.medium, fontSize: 16, lineHeight: 27 },
  askRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  askBtn: { flexGrow: 1, minHeight: MIN_TOUCH, paddingHorizontal: 16, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  askText: { fontFamily: FONTS.bold, fontSize: 14 },
});
