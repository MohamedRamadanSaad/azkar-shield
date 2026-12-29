/**
 * «المكتبة الإسلامية» (Mohamed, 29 Dec 2026; board «مكتبة راقية», أ «الرفوف»): a shelf for each subject with the books
 * standing on it, ours first and then the source's own list in the language he picks; a search over all of them; where he
 * stopped; and every book of a shelf on a page of its own.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ViewInstance } from 'react-native';
import { ASK_BOOK_URL, joinLists, LIST_LANGS, searchBook, searchTitles, SUBJECTS, subjectsOf, type LibraryBook, type ListLang, type Subject, type TextHit } from '../../domain/library';
import { searchable } from '../../domain/hisn';
import { isRtl } from '../../domain/types';
import { listSep } from '../../i18n/format';
import { LIBRARY_TEXT } from '../../i18n/library';
import { LIST_NAMES, SHELVES_TEXT } from '../../i18n/libraryShelves';
import { readBook } from '../../services/library';
import { useApp } from '../../state/AppState';
import { useBackStep } from '../backSteps';
import { Icon } from '../components/Icon';
import { LoadingMark } from '../heavy';
import { FONTS, MIN_TOUCH, softCard } from '../theme';
import { useScreenSize } from '../useScreen';
import { useUi } from '../useUi';
import { Cover, COVER_SHAPE } from './Cover';
import { leaveFrom } from './grow';
import { loadList, refreshLibrary, useLibrary, useShelves } from './useLibrary';

export interface OpenBook {
  /** The book's own page: its cover and its index. */
  (id: number): void;
}
export interface OpenPlace {
  (id: number, at: number, block?: number): void;
}

export function useWords() {
  const ui = useUi();
  return { ...ui, w: LIBRARY_TEXT[ui.lang], v: SHELVES_TEXT[ui.lang] };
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

/** A book standing on a shelf. Its cover goes with him into its page. */
function Standing({ book: b, width, onBook }: { book: LibraryBook; width: number; onBook: OpenBook }) {
  const { tokens: c, lang } = useWords();
  const cover = useRef<ViewInstance>(null);
  const open = () => {
    cover.current?.measureInWindow((x, y, w) => leaveFrom({ x, y, width: w }));
    onBook(b.id);
  };
  return (
    <Pressable testID={`book-${b.id}`} accessibilityRole="button" accessibilityLabel={b.by ? `${b.title}${listSep(lang)}${b.by}` : b.title} onPress={open} style={({ pressed }) => [{ width }, pressed && styles.lifted]}>
      <View ref={cover} collapsable={false} style={styles.stand}><Cover book={b} width={width} radius={6} /></View>
      <Text testID="shelf-title-arabic" numberOfLines={3} style={[styles.standName, { color: c.ink }]}>{b.title}</Text>
    </Pressable>
  );
}

/** One shelf: a subject's first books standing on their board, and the way to all of them. */
export function Shelf({ id, name, count, books, onAll, onBook }: { id: string; name: string; count?: string; books: readonly LibraryBook[]; onAll?: () => void; onBook: OpenBook }) {
  const { w, tokens: c, lang } = useWords();
  const { width } = useScreenSize();
  const cover = width >= 600 ? 136 : 112;
  const tall = Math.round(cover * COVER_SHAPE);
  return (
    <View testID={`shelf-${id}`}>
      <View style={styles.shelfHead}>
        <View style={styles.shelfWords}>
          <Text accessibilityRole="header" style={[styles.shelfName, { color: c.ink }]}>{name}</Text>
          {count ? <Text style={[styles.shelfCount, { color: c.muted }]}>{count}</Text> : null}
        </View>
        {onAll ? (
          <Pressable testID={`shelf-all-${id}`} accessibilityRole="button" accessibilityLabel={`${w.all}${listSep(lang)}${name}`} onPress={onAll} style={styles.shelfAll}>
            <Text style={[styles.shelfAllText, { color: c.accent }]}>{w.all}</Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelfBooks}>
        {/* The board goes under every book and between them, so it moves with them. */}
        <View pointerEvents="none" style={[styles.board, { top: tall }]}>
          <View style={[styles.boardTop, { backgroundColor: '#F0DFB4' }]} />
          <View style={[styles.boardFace, { backgroundColor: '#CFA95A' }]} />
          <View style={[styles.boardFoot, { backgroundColor: '#A67C33' }]} />
        </View>
        {books.slice(0, ON_SHELF).map((b) => <Standing key={b.id} book={b} width={cover} onBook={onBook} />)}
      </ScrollView>
    </View>
  );
}
const ON_SHELF = 12;

/** The languages of the books. */
function Langs({ lang, onPick }: { lang: ListLang; onPick: (l: ListLang) => void }) {
  const { v, tokens: c } = useWords();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={v.langOf} style={styles.langs} contentContainerStyle={styles.chipsRow}>
      {LIST_LANGS.map((l) => (
        <Pressable key={l} testID={`library-lang-${l}`} accessibilityRole="radio" accessibilityState={{ selected: l === lang }} onPress={() => onPick(l)} style={[styles.chip, { backgroundColor: l === lang ? c.accent : c.card }]}>
          <Text testID="library-lang-latin" style={[styles.chipText, { color: l === lang ? c.onAccent : c.ink }]}>{LIST_NAMES[l]}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const HERO = '#08402F';
/** «الرفوف» (Mohamed, 29 Dec; board «مكتبة راقية», أ): a search over all, where he stopped, and a shelf for each subject. */
export function LibraryScreen({ onAll, onBook, onPlace }: { onAll: (ask: { subject?: Subject; mine?: 'here' | 'saved' }) => void; onBook: OpenBook; onPlace: OpenPlace }) {
  const { w, v, f, lang: ui, tokens: c } = useWords();
  const { settings } = useApp();
  const { books, all, lang, setLang, waiting, lost, isHere, lists } = useShelves();
  const [query, setQuery] = useState('');
  useBackStep(!!query, () => setQuery(''));
  const count = (n: number) => w.count(n, f.num(n));
  // Whatever its language, what is on the phone or saved has its own shelf.
  const every = useMemo(() => joinLists(books, Object.values(lists).flatMap((l) => l ?? [])), [books, lists]);
  const here = useMemo(() => every.filter(isHere), [every, isHere]);
  const saved = useMemo(() => settings.library.saved.flatMap((id) => every.find((b) => b.id === id) ?? []), [every, settings.library.saved]);
  const shelves = useMemo(() => {
    const by = new Map<Subject, LibraryBook[]>();
    for (const b of all) {
      for (const x of subjectsOf(b)) {
        const list = by.get(x);
        if (list) list.push(b);
        else by.set(x, [b]);
      }
    }
    return [
      ...(here.length ? [{ id: 'here', name: v.mine, list: here, ask: { mine: 'here' as const } }] : []),
      ...(saved.length ? [{ id: 'saved', name: v.saved, list: saved, ask: { mine: 'saved' as const } }] : []),
      ...SUBJECTS.flatMap((x) => (by.has(x) ? [{ id: x as string, name: v.subjects[x], list: by.get(x)!, ask: { subject: x } }] : [])),
    ];
  }, [all, here, saved, v]);
  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <View style={styles.hero}>
          {all.length ? <Text testID="library-lead" style={styles.heroLead}>{v.lead(count(all.length))}</Text> : null}
          <SearchBox value={query} onChange={setQuery} label={v.search} testID="library-search" />
        </View>
      </View>
      {query.trim() ? (
        <Results books={all} query={query} onBook={onBook} onPlace={onPlace} />
      ) : (
        <FlatList
          testID="library-screen"
          data={shelves}
          keyExtractor={(x) => x.id}
          contentContainerStyle={styles.shelves}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={3}
          maxToRenderPerBatch={2}
          windowSize={5}
          ListHeaderComponent={
            <View style={styles.shelvesTop}>
              <View style={styles.side}><Resume books={every} onPlace={onPlace} /></View>
              <Langs lang={lang} onPick={setLang} />
              {lost ? <View style={styles.side}><ListLost lang={lang} /></View> : null}
            </View>
          }
          renderItem={({ item: x }) => <Shelf id={x.id} name={x.name} count={count(x.list.length)} books={x.list} onAll={() => onAll(x.ask)} onBook={onBook} />}
          ListFooterComponent={
            <View style={styles.side}>
              {waiting || (!all.length && !lost) ? <View style={styles.waiting}><LoadingMark icon="books" /></View> : null}
              <Pressable testID="library-ask" accessibilityRole="link" onPress={() => void Linking.openURL(ASK_BOOK_URL).catch(() => undefined)} style={({ pressed }) => [softCard(c, 18), styles.ask, pressed && styles.pressed]}>
                <Icon name="bookUpload" size={26} color={c.accent} />
                <View style={styles.grow}>
                  <Text style={[styles.askName, { color: c.ink }]}>{w.ask}</Text>
                  <Text style={[styles.resumeTop, { color: c.muted }]}>{w.askLead}</Text>
                </View>
                <Icon name={isRtl(ui) ? 'chevronLeft' : 'chevronRight'} size={18} color={c.muted} />
              </Pressable>
              <Text style={[styles.source, { color: c.muted }]}>{w.source}</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

/** The list could not come and none is kept. */
function ListLost({ lang }: { lang: ListLang }) {
  const { w, tokens: c } = useWords();
  const { state } = useLibrary();
  const again = () => {
    if (state === 'offline') void refreshLibrary();
    void loadList(lang);
  };
  return (
    <View style={[softCard(c, 18), styles.lost]}>
      <Text testID="library-offline" style={[styles.noneText, { color: c.ink }]}>{w.offline}</Text>
      <Pressable testID="library-retry" accessibilityRole="button" onPress={again} style={[styles.retry, { backgroundColor: c.accent }]}>
        <Text style={[styles.retryText, { color: c.onAccent }]}>{w.retry}</Text>
      </Pressable>
    </View>
  );
}

/** Every book of a subject, of an author, on the phone or saved, with a search inside them. */
export function AllBooksScreen({ subject, by, mine, onBook }: { subject?: Subject; by?: string; mine?: 'here' | 'saved'; onBook: OpenBook }) {
  const { w, v, f, tokens: c } = useWords();
  const { settings } = useApp();
  const { books, lists, all, isHere, waiting } = useShelves();
  const [query, setQuery] = useState('');
  useBackStep(!!query, () => setQuery(''));
  const q = useLater(query.trim(), 200);
  const own = useMemo(() => {
    if (!mine) return all.filter((b) => (!subject || subjectsOf(b).includes(subject)) && (!by || b.by.includes(by)));
    const every = joinLists(books, Object.values(lists).flatMap((l) => l ?? []));
    return mine === 'here' ? every.filter(isHere) : settings.library.saved.flatMap((id) => every.find((b) => b.id === id) ?? []);
  }, [all, books, lists, subject, by, mine, isHere, settings.library.saved]);
  const shown = useMemo(() => (q ? searchTitles(own, q, 400).flatMap((x) => (x.at === undefined ? [x.book] : [])) : own), [own, q]);
  const name = mine === 'here' ? v.mine : mine === 'saved' ? v.saved : by ? v.by(by) : subject ? v.subjects[subject] : v.allBooks;
  return (
    <FlatList
      testID="library-all"
      data={shown}
      keyExtractor={(b) => String(b.id)}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.body}
      initialNumToRender={8}
      windowSize={7}
      ListHeaderComponent={
        <View style={styles.allTop}>
          <Text testID={by ? 'all-name-arabic' : undefined} accessibilityRole="header" style={[styles.shelfName, { color: c.ink }]}>{name}</Text>
          <SearchBox value={query} onChange={setQuery} label={v.search} testID="all-search" />
          <Text testID="all-count" style={[styles.shelfCount, { color: c.muted }]}>{w.count(shown.length, f.num(shown.length))}</Text>
        </View>
      }
      ListEmptyComponent={waiting ? <LoadingMark icon="books" /> : <Text testID="shelf-empty" style={[styles.empty, { color: c.muted }]}>{mine && !q ? w.mineEmpty : v.none}</Text>}
      renderItem={({ item: b }) => (
        <Pressable testID={`book-${b.id}`} accessibilityRole="button" onPress={() => onBook(b.id)} style={({ pressed }) => [softCard(c, 18), styles.hit, pressed && styles.pressed]}>
          <Cover book={b} width={60} radius={6} />
          <View style={[styles.grow, styles.rowWords]}>
            <Text testID="book-title-arabic" style={[styles.matnTitle, { color: c.ink }]}>{b.title}</Text>
            {b.by ? <Text testID="book-by-arabic" style={[styles.bookBy, { color: c.muted }]}>{b.by}</Text> : null}
            {b.kind === 'pages' && b.pages ? <Text style={[styles.bookBy, { color: c.accent }]}>{w.pages(b.pages, f.num(b.pages))}</Text> : null}
          </View>
        </Pressable>
      )}
    />
  );
}

/** What he is writing, once he has stopped for a moment. */
function useLater(value: string, ms: number): string {
  const [late, setLate] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setLate(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return late;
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
  const { w, v, tokens: c } = useWords();
  const { isHere } = useLibrary();
  const [inside, setInside] = useState<{ of: string; hits: readonly TextHit[] } | null>(null);
  const q = useLater(query.trim(), 200);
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
        const chapter = at === undefined ? undefined : b.toc[at];
        return (
          <Pressable
            key={`t${b.id}-${at ?? ''}`}
            testID={`title-${b.id}-${at ?? 'book'}`}
            accessibilityRole="button"
            accessibilityLabel={w.open(chapter?.t ?? b.title)}
            onPress={() => (ready && at !== undefined ? onPlace(b.id, b.kind === 'pages' ? (chapter!.p ?? 1) : at) : onBook(b.id))}
            style={({ pressed }) => [softCard(c, 18), styles.hit, styles.center, pressed && styles.pressed]}
          >
            <Cover book={b} width={48} radius={6} />
            <View style={styles.grow}>
              <Marked testID="title-arabic" text={chapter?.t ?? b.title} query={q} style={[styles.matnTitle, { color: c.ink }]} />
              <Text testID="title-of-arabic" style={[styles.bookBy, { color: c.muted }]}>{chapter ? b.title : b.by}</Text>
            </View>
          </Pressable>
        );
      })}
      {!waiting && !hits.length && !titles.length ? <Text testID="library-no-results" style={[styles.empty, { color: c.muted }]}>{v.none}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  grow: { flex: 1, minWidth: 0 },
  center: { alignItems: 'center' },
  pressed: { opacity: 0.75 },
  top: { paddingHorizontal: 16, paddingBottom: 10 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1 },
  input: { flex: 1, minWidth: 0, height: 48, fontFamily: FONTS.regular, fontSize: 15, paddingVertical: 0 },
  clear: { width: MIN_TOUCH, height: MIN_TOUCH, marginEnd: -14, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 16, paddingBottom: 28, gap: 12 },
  noneText: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 25, textAlign: 'center' },
  retry: { minHeight: MIN_TOUCH, paddingHorizontal: 22, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontFamily: FONTS.bold, fontSize: 14 },
  resume: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18 },
  ask: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  askName: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 24 },
  resumeTop: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 19 },
  resumeTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 24 },
  source: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 20, paddingHorizontal: 4 },
  hero: { borderRadius: 24, padding: 16, gap: 12, backgroundColor: HERO },
  heroLead: { fontFamily: FONTS.medium, fontSize: 14.5, lineHeight: 24, color: '#DCEFE5' },
  shelves: { paddingBottom: 28, gap: 14 },
  shelvesTop: { gap: 14 },
  side: { paddingHorizontal: 16, gap: 12 },
  langs: { flexGrow: 0 },
  chipsRow: { paddingHorizontal: 16, gap: 8 },
  waiting: { minHeight: 220 },
  lost: { padding: 16, gap: 12, alignItems: 'center' },
  shelfHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, minHeight: MIN_TOUCH },
  shelfWords: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  shelfName: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 19, lineHeight: 30 },
  shelfCount: { flexShrink: 1, fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
  shelfAll: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  shelfAllText: { fontFamily: FONTS.bold, fontSize: 14, lineHeight: 22 },
  shelfBooks: { paddingHorizontal: 18, paddingTop: 6, gap: 18, minWidth: '100%' },
  board: { position: 'absolute', start: 0, end: 0, marginTop: 6, height: 12 },
  boardTop: { height: 2 },
  boardFace: { height: 6 },
  boardFoot: { height: 4 },
  stand: { shadowColor: '#2B1D06', shadowOpacity: 0.35, shadowRadius: 7, shadowOffset: { width: 0, height: 4 } },
  lifted: { transform: [{ translateY: -6 }] },
  standName: { fontFamily: FONTS.semibold, fontSize: 13.5, lineHeight: 22, marginTop: 20 },
  allTop: { gap: 10, paddingBottom: 2 },
  rowWords: { justifyContent: 'center', gap: 2 },
  chip: { minHeight: MIN_TOUCH, paddingHorizontal: 16, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 22 },
  bookBy: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 20 },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 28, paddingHorizontal: 20 },
  heading: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 22, paddingHorizontal: 4 },
  matnTitle: { fontFamily: FONTS.semibold, fontSize: 15.5, lineHeight: 25 },
  hit: { flexDirection: 'row', gap: 12, padding: 12 },
  hitText: { fontFamily: FONTS.regular, fontSize: 14.5, lineHeight: 26, writingDirection: 'rtl' },
  mark: { backgroundColor: '#F2D27A', color: '#1B1505' },
});

