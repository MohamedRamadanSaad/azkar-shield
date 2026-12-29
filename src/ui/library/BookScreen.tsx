/** A book's own page: its cover, its author, going on from where he stopped, and its index. */
import { useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { searchable } from '../../domain/hisn';
import { chapterOfPage, marksOf, type BookMark, type LibraryBook } from '../../domain/library';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { LoadingMark } from '../heavy';
import { FONTS, MIN_TOUCH, softCard, type Tokens } from '../theme';
import { useScreenSize } from '../useScreen';
import { Cover, Turning } from './Cover';
import { useWords } from './LibraryScreens';
import { useLibrary } from './useLibrary';

export const MARK_COLOR = '#C2410C';

export interface ChapterRowProps {
  book: LibraryBook;
  at: number;
  num: string;
  page?: string;
  marked: boolean;
  here?: boolean;
  c: Tokens;
  onPress: () => void;
}
/** One chapter of the index: its number, its title, and its page in a printed book. A «كتاب» heads the chapters after it. */
export function ChapterRow({ book, at, num, page, marked, here = false, c, onPress }: ChapterRowProps) {
  const title = book.toc[at].t;
  const head = /^كتاب\s/.test(title);
  const ink = here ? c.onAccent : c.ink;
  return (
    <Pressable testID={`chapter-${at}`} accessibilityRole="button" accessibilityState={{ selected: here }} onPress={onPress} style={({ pressed }) => [styles.row, { borderBottomColor: c.line }, here && [styles.rowHere, { backgroundColor: c.accent }], pressed && styles.pressed]}>
      <View style={[styles.num, { backgroundColor: here ? 'rgba(255,255,255,0.18)' : c.accentSoft }]}>
        <Text style={[styles.numText, { color: here ? c.onAccent : c.accent }]}>{num}</Text>
      </View>
      <Text testID="chapter-title-arabic" style={[styles.rowTitle, head && styles.rowHead, { color: ink }]}>{title}</Text>
      {marked ? <Icon name="bookmark" size={16} color={here ? c.onAccent : MARK_COLOR} /> : null}
      {page ? <Text style={[styles.pageNo, { color: here ? c.onAccent : c.muted }]}>{page}</Text> : null}
    </Pressable>
  );
}

/** Where a chapter opens: its own place, or its page in a printed book. */
export const chapterOfMark = (b: LibraryBook, m: BookMark) => (b.kind === 'pages' ? chapterOfPage(b, m.at) : Math.min(m.at, b.toc.length - 1));

/** One of his marks: its note, or the words it is on, and where it is. */
export function MarkRow({ book, mark, page, c, onPress }: { book: LibraryBook; mark: BookMark; page?: string; c: Tokens; onPress: () => void }) {
  const where = book.toc[chapterOfMark(book, mark)].t;
  return (
    <Pressable testID={`go-mark-${mark.id}`} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, { borderBottomColor: c.line }, pressed && styles.pressed]}>
      <View style={[styles.num, { backgroundColor: MARK_COLOR }]}><Icon name={mark.note ? 'file' : 'bookmark'} size={16} color="#FFFFFF" /></View>
      <View style={styles.words}>
        <Text testID="mark-title-arabic" style={[styles.markTitle, { color: c.ink }]}>{mark.note || mark.w || where}</Text>
        {mark.note || mark.w ? <Text testID="mark-where-arabic" style={[styles.meta, { color: c.muted }]}>{where}</Text> : null}
      </View>
      {page ? <Text style={[styles.pageNo, { color: c.muted }]}>{page}</Text> : null}
    </Pressable>
  );
}

export const placeOf = (b: LibraryBook, at: number) => (b.kind === 'pages' ? (b.toc[at].p ?? 1) : at);

export function BookScreen({ id, onRead, onGone }: { id: number; onRead: (at: number, block?: number, y?: number) => void; onGone: () => void }) {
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
  const marks = marksOf(lib, id);
  const marked = new Set(marks.map((m) => chapterOfMark(book, m)));
  const go = async (at: number, block?: number, y?: number) => {
    if (here) return onRead(at, block, y);
    if (part !== undefined) return;
    if (await bring(book)) onRead(at, block, y);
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
            <View testID="book-source" style={[softCard(c, 18), styles.origin]}>
              {([[w.author, book.by], [w.publisher, book.pub]] as const).map(([k, v]) => (v ? (
                <View key={k} style={styles.fact}>
                  <Text style={[styles.factName, { color: c.muted }]}>{k}</Text>
                  <Text testID="book-fact-arabic" style={[styles.factText, { color: c.ink }]}>{v}</Text>
                </View>
              ) : null))}
              <View style={styles.fact}>
                <Text style={[styles.factName, { color: c.muted }]}>{w.from}</Text>
                <Text style={[styles.factText, { color: c.ink }]}>{book.owner ? w.owner : w.source.replace(/^[^:]*:\s*/, '')}</Text>
              </View>
              {book.url ? (
                <Pressable testID="book-source-open" accessibilityRole="link" accessibilityHint={book.url} onPress={() => void Linking.openURL(book.url).catch(() => undefined)} style={[styles.link, { borderTopColor: c.line }]}>
                  <Icon name="link" size={18} color={c.accent} />
                  <Text style={[styles.linkText, { color: c.accent }]}>{w.openSource}</Text>
                </Pressable>
              ) : null}
            </View>
            {marks.length ? (
              <>
                <Text accessibilityRole="header" style={[styles.heading, { color: c.ink }]}>{w.marks}</Text>
                <View testID="book-marks" style={[softCard(c, 18), styles.marks]}>
                  {marks.map((m) => <MarkRow key={m.id} book={book} mark={m} page={book.kind === 'pages' ? f.num(m.at) : undefined} c={c} onPress={() => void go(m.at, m.b, m.y)} />)}
                </View>
              </>
            ) : null}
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
          const p = book.toc[at].p;
          return <View style={[styles.rowBack, index === 0 && styles.rowFirst, index === rows.length - 1 && styles.rowLast, { backgroundColor: c.card }]}><ChapterRow book={book} at={at} num={f.num(at + 1)} page={p ? f.num(p) : undefined} marked={marked.has(at)} c={c} onPress={() => void go(placeOf(book, at))} /></View>;
        }}
        ListEmptyComponent={<Text style={[styles.empty, { color: c.muted }]}>{w.noResults}</Text>}
        ListFooterComponent={
          <View style={styles.foot}>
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
  origin: { paddingHorizontal: 14, paddingTop: 12, gap: 6 },
  fact: { flexDirection: 'row', gap: 10 },
  factName: { minWidth: 58, fontFamily: FONTS.regular, fontSize: 13, lineHeight: 22 },
  factText: { flex: 1, minWidth: 0, fontFamily: FONTS.medium, fontSize: 13.5, lineHeight: 22 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, borderTopWidth: StyleSheet.hairlineWidth, marginTop: 4 },
  linkText: { flex: 1, minWidth: 0, fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 22 },
  marks: { paddingHorizontal: 12, paddingVertical: 4 },
  markTitle: { fontFamily: FONTS.medium, fontSize: 14.5, lineHeight: 24, writingDirection: 'auto' },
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
