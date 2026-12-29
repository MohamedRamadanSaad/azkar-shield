/**
 * «المكتبة الإسلامية» (Mohamed, 29 Dec; board 94CyxGoh3aQPT4Jok77LoG): its four libraries, a search over all of them,
 * and where he stopped; a library's books two covers a row (أ); and «المتون» by science. A book that is not on the
 * phone is dimmed with a download mark: a press brings it, and it opens.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ASK_BOOK_URL, LIBRARY_IDS, MUTUN_TOPICS, onShelf, searchBook, searchTitles, type LibraryBook, type LibraryId, type ShelfId, type TextHit } from '../../domain/library';
import { searchable } from '../../domain/hisn';
import { isRtl } from '../../domain/types';
import { listSep } from '../../i18n/format';
import { LIBRARY_TEXT } from '../../i18n/library';
import { coverUrl, readBook } from '../../services/library';
import { useApp } from '../../state/AppState';
import { useBackStep } from '../backSteps';
import { Icon } from '../components/Icon';
import { LoadingMark } from '../heavy';
import { FONTS, MIN_TOUCH, softCard } from '../theme';
import { useScreenSize } from '../useScreen';
import { useUi } from '../useUi';
import { Cover, Turning } from './Cover';
import { refreshLibrary, useLibrary } from './useLibrary';

/** Each library's own colour, deep enough for white words in light and dark alike. */
export const LIB_LOOK: Readonly<Record<ShelfId, { readonly bg: string; readonly tint: string }>> = {
  hadith: { bg: '#16423C', tint: '#9FE0CF' },
  fiqh: { bg: '#3A2F63', tint: '#CFC3F7' },
  woman: { bg: '#5A2744', tint: '#F6BFD9' },
  child: { bg: '#1D4568', tint: '#B5DCF9' },
  mutun: { bg: '#3B2A17', tint: '#F3CF97' },
};

export interface OpenBook {
  /** The book's own page: its cover and its index. */
  (id: number): void;
}
export interface OpenPlace {
  (id: number, at: number, block?: number): void;
}

export function useWords() {
  const ui = useUi();
  return { ...ui, w: LIBRARY_TEXT[ui.lang] };
}

function SearchBox({ value, onChange, label, testID }: { value: string; onChange: (s: string) => void; label: string; testID: string }) {
  const { t, tokens: c } = useUi();
  return (
    <View style={[styles.search, { backgroundColor: c.card, borderColor: value ? c.accent : c.line }]}>
      <Icon name="search" size={20} color={c.muted} />
      <TextInput testID={testID} value={value} onChangeText={onChange} placeholder={label} placeholderTextColor={c.muted} accessibilityLabel={label} returnKeyType="search" style={[styles.input, { color: c.ink }]} />
      {value ? (
        <Pressable testID={`${testID}-clear`} accessibilityRole="button" accessibilityLabel={t.common.close} onPress={() => onChange('')} style={styles.clear}>
          <Icon name="close" size={18} color={c.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** The list could not come and none is kept, or it is on its way. */
function NoList() {
  const { w, tokens: c } = useWords();
  const { state } = useLibrary();
  if (state !== 'offline') return <LoadingMark icon="books" />;
  return (
    <View style={styles.none}>
      <Icon name="books" size={34} color={c.muted} />
      <Text testID="library-offline" style={[styles.noneText, { color: c.ink }]}>{w.offline}</Text>
      <Pressable testID="library-retry" accessibilityRole="button" onPress={() => void refreshLibrary()} style={[styles.retry, { backgroundColor: c.accent }]}>
        <Text style={[styles.retryText, { color: c.onAccent }]}>{w.retry}</Text>
      </Pressable>
    </View>
  );
}

/** Presses a book: opens it when it is here, else brings it and opens it, unless he has gone elsewhere meanwhile. */
function usePress(onBook: OpenBook) {
  const { isHere, bring, coming } = useLibrary();
  const here = useRef(true);
  const last = useRef<number | null>(null);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  return async (b: LibraryBook) => {
    last.current = b.id;
    if (isHere(b)) return onBook(b.id);
    if (coming[b.id] !== undefined) return;
    if ((await bring(b)) && here.current && last.current === b.id) onBook(b.id);
  };
}

function Failed({ of }: { of: readonly LibraryBook[] }) {
  const { w, tokens: c } = useWords();
  const { failed } = useLibrary();
  if (failed === null || !of.some((b) => b.id === failed)) return null;
  return <Text testID="library-failed" accessibilityLiveRegion="polite" style={[styles.failed, { color: c.ink, backgroundColor: c.accentSoft }]}>{w.failed}</Text>;
}

/** «أكمل من حيث توقفت». */
function Resume({ books, onPlace }: { books: readonly LibraryBook[]; onPlace: OpenPlace }) {
  const { settings } = useApp();
  const { w, f, lang, tokens: c } = useWords();
  const { isHere } = useLibrary();
  const last = settings.library.last;
  const book = last ? books.find((b) => b.id === last.id) : undefined;
  if (!last || !book || !isHere(book)) return null;
  const where = book.kind === 'pages' ? w.page(f.num(last.at), f.num(book.pages)) : book.toc[last.at]?.t;
  return (
    <Pressable testID="library-resume" accessibilityRole="button" onPress={() => onPlace(book.id, last.at)} style={[styles.resume, { backgroundColor: c.accentSoft }]}>
      <Cover book={book} width={42} radius={6} />
      <View style={styles.grow}>
        <Text style={[styles.resumeTop, { color: c.muted }]}>{w.resume}</Text>
        <Text testID="library-resume-arabic" style={[styles.resumeTitle, { color: c.ink }]}>{book.title}</Text>
        {where ? <Text testID={book.kind === 'pages' ? undefined : 'library-resume-at-arabic'} style={[styles.resumeTop, { color: c.muted }]}>{where}</Text> : null}
      </View>
      <Icon name={isRtl(lang) ? 'chevronLeft' : 'chevronRight'} size={18} color={c.muted} />
    </Pressable>
  );
}

/** «المتون» and the four libraries. */
export function LibraryScreen({ onShelfOpen, onBook, onPlace }: { onShelfOpen: (id: ShelfId) => void; onBook: OpenBook; onPlace: OpenPlace }) {
  const { w, f, lang, tokens: c } = useWords();
  const { books } = useLibrary();
  const [query, setQuery] = useState('');
  useBackStep(!!query, () => setQuery(''));
  const { width, fontScale } = useScreenSize();
  const roomy = width >= 350 && fontScale <= 1.2;
  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <SearchBox value={query} onChange={setQuery} label={w.search} testID="library-search" />
      </View>
      {!books.length ? (
        <NoList />
      ) : query.trim() ? (
        <Results books={books} query={query} onBook={onBook} onPlace={onPlace} />
      ) : (
        <ScrollView testID="library-screen" contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Resume books={books} onPlace={onPlace} />
          {(['mutun', ...LIBRARY_IDS] as const).map((id) => {
            const own = onShelf(books, id);
            const { name, sub } = id === 'mutun' ? { name: w.mutun, sub: w.mutunLead } : w.libs[id];
            if (!own.length) return null;
            const look = LIB_LOOK[id];
            // The colour of the library's own covers on its card: three, one over the other.
            const three = own.slice(0, 3);
            return (
              <Pressable
                key={id}
                testID={`library-${id}`}
                accessibilityRole="button"
                accessibilityLabel={`${w.title}${listSep(lang)}${name}${listSep(lang)}${w.count(own.length, f.num(own.length))}`}
                onPress={() => onShelfOpen(id)}
                style={({ pressed }) => [styles.lib, { backgroundColor: look.bg }, pressed && styles.pressed]}
              >
                <View style={styles.grow}>
                  <Text style={[styles.libTop, { color: look.tint }]}>{w.title}</Text>
                  <Text style={styles.libName}>{name}</Text>
                  <Text style={styles.libSub}>{sub}</Text>
                  <Text style={[styles.libCount, { color: look.tint }]}>{w.count(own.length, f.num(own.length))}</Text>
                </View>
                {roomy ? (
                  <View style={styles.fan}>
                    {[2, 1, 0].map((k) => (three[k] ? <Image key={k} source={{ uri: coverUrl(three[k]) }} accessibilityIgnoresInvertColors style={[styles.fanCover, FAN[k]]} /> : null))}
                  </View>
                ) : null}
              </Pressable>
            );
          })}
          <Pressable testID="library-ask" accessibilityRole="link" onPress={() => void Linking.openURL(ASK_BOOK_URL).catch(() => undefined)} style={({ pressed }) => [softCard(c, 18), styles.ask, pressed && styles.pressed]}>
            <Icon name="bookUpload" size={26} color={c.accent} />
            <View style={styles.grow}>
              <Text style={[styles.askName, { color: c.ink }]}>{w.ask}</Text>
              <Text style={[styles.resumeTop, { color: c.muted }]}>{w.askLead}</Text>
            </View>
            <Icon name={isRtl(lang) ? 'chevronLeft' : 'chevronRight'} size={18} color={c.muted} />
          </Pressable>
          <Text style={[styles.source, { color: c.muted }]}>{[w.source, w.arabicOnly].filter(Boolean).join('. ')}</Text>
        </ScrollView>
      )}
    </View>
  );
}

/** One library's books, two covers a row. */
export function ShelfScreen({ shelf, onBook }: { shelf: LibraryId; onBook: OpenBook }) {
  const { w, f, tokens: c } = useWords();
  const { books, isHere, coming } = useLibrary();
  const [only, setOnly] = useState<'all' | 'parents' | 'mine'>('all');
  const { width } = useScreenSize();
  const own = useMemo(() => onShelf(books, shelf), [books, shelf]);
  const parents = own.some((b) => b.parents);
  const shown = own.filter((b) => (only === 'parents' ? b.parents : only === 'mine' ? isHere(b) : parents ? !b.parents : true));
  const press = usePress(onBook);
  const across = width >= 600 ? 4 : 2;
  const cover = Math.floor((Math.min(width, 900) - 2 * 16 - (across - 1) * 14) / across);
  if (!own.length) return <NoList />;
  const chip = (id: typeof only, label: string) => (
    <Pressable key={id} testID={`shelf-${id}`} accessibilityRole="button" accessibilityState={{ selected: only === id }} onPress={() => setOnly(id)} style={[styles.chip, { backgroundColor: only === id ? c.accent : c.card }]}>
      <Text style={[styles.chipText, { color: only === id ? c.onAccent : c.ink }]}>{label}</Text>
    </Pressable>
  );
  return (
    <FlatList
      testID="library-shelf"
      key={across}
      data={shown}
      numColumns={across}
      keyExtractor={(b) => String(b.id)}
      columnWrapperStyle={styles.columns}
      contentContainerStyle={styles.shelf}
      ListHeaderComponent={
        <View style={styles.shelfTop}>
          <Text accessibilityRole="header" style={[styles.shelfName, { color: c.ink }]}>{w.libs[shelf].name}</Text>
          <View style={styles.chips}>
            {chip('all', parents ? w.libs[shelf].name : w.all)}
            {parents ? chip('parents', w.parents) : null}
            {chip('mine', w.mine)}
          </View>
          <Failed of={own} />
        </View>
      }
      ListEmptyComponent={<Text testID="shelf-empty" style={[styles.empty, { color: c.muted }]}>{w.mineEmpty}</Text>}
      renderItem={({ item: b }) => {
        const here = isHere(b);
        const part = coming[b.id];
        const mb = b.bytes / 1_048_576;
        const size = mb >= 1 ? w.size(f.num(Math.round(mb))) : w.sizeKb(f.num(Math.max(1, Math.round(b.bytes / 1024))));
        return (
          <Pressable
            testID={`book-${b.id}`}
            accessibilityRole="button"
            accessibilityLabel={here ? w.open(b.title) : part !== undefined ? w.downloading(b.title) : w.download(b.title)}
            accessibilityState={{ busy: part !== undefined }}
            onPress={() => void press(b)}
            style={({ pressed }) => [{ width: cover }, styles.book, pressed && styles.pressed]}
          >
            <Cover book={b} width={cover} here={here} coming={part} label={w.here} />
            <Text testID="book-title-arabic" style={[styles.bookTitle, { color: c.ink }]}>{b.title}</Text>
            <Text testID="book-by-arabic" style={[styles.bookBy, { color: c.muted }]}>{b.by}</Text>
            {here ? null : <Text style={[styles.bookBy, { color: c.muted }]}>{size}</Text>}
          </Pressable>
        );
      }}
    />
  );
}

/** «المتون», by science: a row each, brought by a press like the books. */
export function MutunScreen({ onBook, onPlace }: { onBook: OpenBook; onPlace: OpenPlace }) {
  const { w, f, lang, tokens: c } = useWords();
  const { books, isHere, coming } = useLibrary();
  const [query, setQuery] = useState('');
  useBackStep(!!query, () => setQuery(''));
  const own = useMemo(() => onShelf(books, 'mutun'), [books]);
  const press = usePress(onBook);
  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <SearchBox value={query} onChange={setQuery} label={w.searchMutun} testID="mutun-search" />
      </View>
      {!own.length ? (
        <NoList />
      ) : query.trim() ? (
        <Results books={own} query={query} onBook={onBook} onPlace={onPlace} />
      ) : (
        <ScrollView testID="mutun-screen" contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text style={[styles.lead, { color: c.muted }]}>{w.mutunLead}</Text>
          <Resume books={own} onPlace={onPlace} />
          <Failed of={own} />
          {MUTUN_TOPICS.map((topic) => {
            const list = own.filter((b) => b.topic === topic);
            if (!list.length) return null;
            return (
              <View key={topic} style={styles.group}>
                <Text accessibilityRole="header" style={[styles.heading, { color: c.muted }]}>{w.topics[topic]}</Text>
                {list.map((b) => {
                  const here = isHere(b);
                  const part = coming[b.id];
                  const n = b.toc.length;
                  return (
                    <Pressable
                      key={b.id}
                      testID={`matn-${b.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={here ? w.open(b.title) : part !== undefined ? w.downloading(b.title) : w.download(b.title)}
                      accessibilityState={{ busy: part !== undefined }}
                      onPress={() => void press(b)}
                      style={({ pressed }) => [softCard(c, 16), styles.matn, pressed && styles.pressed]}
                    >
                      <View style={[styles.matnIcon, { backgroundColor: LIB_LOOK.mutun.bg, opacity: here ? 1 : 0.5 }]}>
                        <Icon name="scroll" size={22} color={LIB_LOOK.mutun.tint} />
                      </View>
                      <View style={[styles.grow, !here && styles.dim]}>
                        <Text testID="matn-title-arabic" style={[styles.matnTitle, { color: c.ink }]}>{b.title}</Text>
                        <Text testID="matn-by-arabic" style={[styles.bookBy, { color: c.muted }]}>{b.by}</Text>
                        {n > 1 ? <Text style={[styles.bookBy, { color: c.muted }]}>{b.kind === 'pages' ? w.pages(b.pages, f.num(b.pages)) : w.chapters(n, f.num(n))}</Text> : null}
                      </View>
                      <View style={styles.matnEnd}>
                        {here ? <Icon name={isRtl(lang) ? 'chevronLeft' : 'chevronRight'} size={18} color={c.muted} /> : part !== undefined ? <Turning size={28} color={c.accent} track={c.line} /> : <Icon name="download" size={24} color={c.accent} />}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            );
          })}
          <Text style={[styles.source, { color: c.muted }]}>{[w.source, w.arabicOnly].filter(Boolean).join('. ')}</Text>
        </ScrollView>
      )}
    </View>
  );
}

/** The words found, marked in their line. */
export function Marked({ text, query, style, testID }: { text: string; query: string; style: object; testID?: string }) {
  const q = searchable(query);
  const words = text.split(' ');
  const many = q.split(' ').length;
  const on = new Set<number>();
  words.forEach((_, i) => {
    if (searchable(words.slice(i, i + many).join(' ')).includes(q)) for (let k = i; k < i + many; k += 1) if (many === 1 || q.includes(searchable(words[k])) || searchable(words[k]).includes(q.split(' ')[k - i])) on.add(k);
  });
  return (
    <Text testID={testID} style={style}>
      {words.map((x, i) => (
        <Text key={i} style={on.has(i) ? styles.mark : undefined}>{i < words.length - 1 ? `${x} ` : x}</Text>
      ))}
    </Text>
  );
}

/** Inside the books on the phone first, then titles and chapters of every book. */
function Results({ books, query, onBook, onPlace }: { books: readonly LibraryBook[]; query: string; onBook: OpenBook; onPlace: OpenPlace }) {
  const { w, tokens: c } = useWords();
  const { isHere, coming } = useLibrary();
  const press = usePress(onBook);
  const [inside, setInside] = useState<{ of: string; hits: readonly TextHit[] } | null>(null);
  const q = query.trim();
  const titles = useMemo(() => searchTitles(books, q), [books, q]);
  const here = useMemo(() => books.filter((b) => b.kind === 'text' && isHere(b)), [books, isHere]);
  useEffect(() => {
    let live = true;
    // Once he has stopped writing: every book on the phone is read through, one after the other.
    const timer = setTimeout(() => {
      void (async () => {
        const hits: TextHit[] = [];
        for (const b of here) {
          const chapters = await readBook(b);
          if (!live) return;
          if (chapters) hits.push(...searchBook(b.id, chapters, q));
          if (hits.length >= 60) break;
        }
        setInside({ of: q, hits });
      })();
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [here, q]);
  const waiting = q.length >= 2 && here.length > 0 && inside?.of !== q;
  const hits = inside?.of === q ? inside.hits : [];
  const byId = new Map(books.map((b) => [b.id, b]));
  return (
    <ScrollView testID="library-results" contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Failed of={books} />
      {waiting ? <ActivityIndicator color={c.accent} /> : null}
      {hits.length ? <Text accessibilityRole="header" style={[styles.heading, { color: c.muted }]}>{w.inBooks}</Text> : null}
      {hits.map((h, i) => {
        const b = byId.get(h.id)!;
        return (
          <Pressable key={`h${i}`} testID={`hit-${h.id}-${h.at}-${h.block}`} accessibilityRole="button" onPress={() => onPlace(h.id, h.at, h.block)} style={({ pressed }) => [softCard(c, 18), styles.hit, pressed && styles.pressed]}>
            <Cover book={b} width={58} radius={7} />
            <View style={styles.grow}>
              <Text testID="hit-title-arabic" style={[styles.matnTitle, { color: c.ink }]}>{b.title}</Text>
              <Text testID="hit-chapter-arabic" style={[styles.bookBy, { color: c.accent }]}>{h.chapter}</Text>
              <Marked testID="hit-words-arabic" text={h.snippet} query={q} style={[styles.hitText, { color: c.ink }]} />
            </View>
          </Pressable>
        );
      })}
      {titles.length ? <Text accessibilityRole="header" style={[styles.heading, { color: c.muted }]}>{w.inIndexes}</Text> : null}
      {titles.map(({ book: b, at }) => {
        const ready = isHere(b);
        const part = coming[b.id];
        const chapter = at === undefined ? undefined : b.toc[at];
        return (
          <Pressable
            key={`t${b.id}-${at ?? ''}`}
            testID={`title-${b.id}-${at ?? 'book'}`}
            accessibilityRole="button"
            accessibilityLabel={ready ? w.open(chapter?.t ?? b.title) : w.download(b.title)}
            onPress={() => (ready && at !== undefined ? onPlace(b.id, b.kind === 'pages' ? (chapter!.p ?? 1) : at) : void press(b))}
            style={({ pressed }) => [softCard(c, 18), styles.hit, styles.center, pressed && styles.pressed]}
          >
            <View style={ready ? undefined : styles.dim}><Cover book={b} width={48} radius={6} /></View>
            <View style={styles.grow}>
              <Marked testID="title-arabic" text={chapter?.t ?? b.title} query={q} style={[styles.matnTitle, { color: c.ink }]} />
              <Text testID="title-of-arabic" style={[styles.bookBy, { color: c.muted }]}>{chapter ? b.title : b.by}</Text>
            </View>
            {ready ? null : part !== undefined ? <Turning size={28} color={c.accent} track={c.line} /> : <Icon name="download" size={24} color={c.accent} />}
          </Pressable>
        );
      })}
      {!waiting && !hits.length && !titles.length ? <Text testID="library-no-results" style={[styles.empty, { color: c.muted }]}>{w.noResults}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  grow: { flex: 1, minWidth: 0 },
  center: { alignItems: 'center' },
  pressed: { opacity: 0.75 },
  dim: { opacity: 0.55 },
  top: { paddingHorizontal: 16, paddingBottom: 10 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1 },
  input: { flex: 1, minWidth: 0, height: 48, fontFamily: FONTS.regular, fontSize: 15, paddingVertical: 0 },
  clear: { width: MIN_TOUCH, height: MIN_TOUCH, marginEnd: -14, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 16, paddingBottom: 28, gap: 12 },
  none: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 28 },
  noneText: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 25, textAlign: 'center' },
  retry: { minHeight: MIN_TOUCH, paddingHorizontal: 22, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontFamily: FONTS.bold, fontSize: 14 },
  failed: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 21, borderRadius: 14, padding: 12, overflow: 'hidden' },
  resume: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18 },
  ask: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  askName: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 24 },
  resumeTop: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 19 },
  resumeTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 24 },
  lib: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 136, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 22, overflow: 'hidden' },
  libTop: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 21 },
  libName: { fontFamily: FONTS.bold, fontSize: 22, lineHeight: 34, color: '#FFFFFF' },
  libSub: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21, color: '#E4EAF7' },
  libCount: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 20, marginTop: 2 },
  fan: { width: 146, height: 110 },
  fanCover: { position: 'absolute', borderRadius: 6 },
  source: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 20, paddingHorizontal: 4 },
  shelf: { paddingHorizontal: 16, paddingBottom: 28, gap: 20, width: '100%', maxWidth: 932, alignSelf: 'center' },
  shelfTop: { gap: 10 },
  shelfName: { fontFamily: FONTS.bold, fontSize: 21, lineHeight: 32 },
  columns: { gap: 14, alignItems: 'flex-start' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: MIN_TOUCH, paddingHorizontal: 16, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 22 },
  book: { gap: 3 },
  bookTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 24, marginTop: 6 },
  bookBy: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 20 },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 28, paddingHorizontal: 20 },
  lead: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
  group: { gap: 8 },
  heading: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 22, paddingHorizontal: 4 },
  matn: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10, paddingHorizontal: 12 },
  matnIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  matnTitle: { fontFamily: FONTS.semibold, fontSize: 15.5, lineHeight: 25 },
  matnEnd: { width: 30, alignItems: 'center' },
  hit: { flexDirection: 'row', gap: 12, padding: 12 },
  hitText: { fontFamily: FONTS.regular, fontSize: 14.5, lineHeight: 26, writingDirection: 'rtl' },
  mark: { backgroundColor: '#F2D27A', color: '#1B1505' },
});

const FAN = [
  { width: 72, height: 102, left: 37, top: 4 },
  { width: 60, height: 85, left: 82, top: 14, transform: [{ rotate: '8deg' }] },
  { width: 60, height: 85, left: 4, top: 14, transform: [{ rotate: '-8deg' }] },
] as const;
