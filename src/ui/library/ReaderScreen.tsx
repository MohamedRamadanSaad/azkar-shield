/**
 * Reading a book, in the way of رياض الصالحين (Mohamed, 29 Dec): the chapter's title, the star, the note and the
 * letters' size, the words in their card with the verses and the sayings coloured, the footnotes under them, and the
 * chapter before and after. A printed book shows its pages as they are, larger or smaller with the same buttons.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { bookSpans, chapterOfPage, LIBRARY_FONT_MAX, LIBRARY_FONT_MIN, placeKey, readAt, toggleFav, writeNote, type BookBlock, type BookChapter, type LibraryBook } from '../../domain/library';
import { bookNow, pageUri, readBook } from '../../services/library';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Chevron } from '../components/Chevron';
import { Icon, type IconName } from '../components/Icon';
import { LoadingMark } from '../heavy';
import { useGrowing } from '../screens/RiyadhChapterScreen';
import { RIYADH_STAR } from '../screens/RiyadhScreen';
import { FONTS, MIN_TOUCH, softCard, type Tokens } from '../theme';
import { useScreenSize } from '../useScreen';
import { useWords } from './LibraryScreens';
import { useLibrary } from './useLibrary';

const MARGIN = 12;
/** How much wider than the screen a printed page may be drawn. */
const ZOOMS = [1, 1.35, 1.75, 2.25] as const;

function Words({ text, c, size, num }: { text: string; c: Tokens; size: number; num: (n: string) => string }) {
  const verse = c.mode === 'dark' ? '#5EEAD4' : '#0F766E';
  return (
    <Text testID="book-words-arabic" style={[styles.para, { color: c.ink, fontSize: size, lineHeight: Math.round(size * 1.9) }]}>
      {bookSpans(text).map((s, i) => (s.k === 'plain' ? s.s : (
        <Text key={i} style={s.k === 'verse' ? { color: verse, fontFamily: FONTS.quran } : s.k === 'saying' ? { color: c.accent } : { color: c.muted, fontSize: Math.round(size * 0.72) }}>
          {s.k === 'ref' ? ` (${num(s.s)})` : s.s}
        </Text>
      )))}
    </Text>
  );
}

function Block({ b, c, size, num }: { b: BookBlock; c: Tokens; size: number; num: (n: string) => string }) {
  const { fontScale, width } = useScreenSize();
  if (b[0] === 'h') return <Text testID="book-heading-arabic" accessibilityRole="header" style={[styles.heading, { color: c.accent, fontSize: size - 1, lineHeight: Math.round(size * 1.7) }]}>{b[1]}</Text>;
  if (b[0] === 'v') {
    // A verse's two halves face each other where both have room, else one under the other.
    const side = width / fontScale >= 340 && size <= 18;
    const half = [styles.half, { color: c.ink, fontSize: size - (side ? 3 : 0), lineHeight: Math.round(size * 1.8) }];
    return (
      <View style={[side ? styles.verse : styles.verseTall, { borderBottomColor: c.line }]}>
        <Text testID="book-half-arabic" style={[half, side ? styles.grow : styles.firstHalf]}>{b[1]}</Text>
        <Text testID="book-half-arabic" style={[half, side ? styles.grow : styles.secondHalf]}>{b[2]}</Text>
      </View>
    );
  }
  if (b[0] === 'n') return null;
  return <Words text={b[1]} c={c} size={size} num={num} />;
}

interface Props {
  id: number;
  at: number;
  /** A paragraph found by the search, brought into view. */
  block?: number;
  onOpen: (at: number) => void;
  /** The book is not on the phone after all: its own page, to bring it again. */
  onMissing: () => void;
}

export function ReaderScreen({ id, at, block, onOpen, onMissing }: Props) {
  const { books, drop } = useLibrary();
  const book = books.find((b) => b.id === id);
  const [chapters, setChapters] = useState<BookChapter[] | null>(() => (book?.kind === 'text' ? bookNow(book) : null));
  const missing = useRef(() => undefined as void);
  missing.current = () => {
    drop(id);
    onMissing();
  };
  useEffect(() => {
    if (!book || book.kind !== 'text' || chapters) return undefined;
    let live = true;
    void readBook(book).then((x) => {
      if (!live) return;
      if (x) setChapters(x);
      else missing.current();
    });
    return () => {
      live = false;
    };
  }, [book, chapters]);
  if (!book) return <LoadingMark icon="books" />;
  if (book.kind === 'pages') return <PagesReader book={book} page={Math.max(1, Math.min(book.pages, at))} onMissing={() => missing.current()} />;
  if (!chapters) return <LoadingMark icon="books" />;
  return <TextReader book={book} chapters={chapters} at={Math.min(at, chapters.length - 1)} block={block} onOpen={onOpen} />;
}

/** The star, the note and the size, with the note's sheet. */
function Tools({ book, chapter, smaller, larger }: { book: LibraryBook; chapter: number; smaller: (() => void) | null; larger: (() => void) | null }) {
  const { settings, updateSettings } = useApp();
  const { t, w, tokens: c, rtl } = useWords();
  const key = placeKey(book.id, chapter);
  const fav = settings.library.fav.includes(key);
  const note = settings.library.notes[key] ?? '';
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const button = (icon: IconName, label: string, onPress: (() => void) | null, testID: string, on = false) => (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on, disabled: !onPress }} disabled={!onPress} onPress={onPress ?? undefined} style={[styles.tool, { backgroundColor: c.card, opacity: onPress ? 1 : 0.4 }]}>
      <Icon name={icon} size={18} color={on ? (icon === 'star' ? RIYADH_STAR : c.accent) : c.muted} fill={on && icon === 'star' ? RIYADH_STAR : 'none'} />
    </Pressable>
  );
  const save = (text: string) => {
    updateSettings((s) => ({ ...s, library: writeNote(s.library, key, text) }));
    setOpen(false);
  };
  return (
    <>
      <View style={styles.tools}>
        {button('star', fav ? w.favRemove : w.favAdd, () => updateSettings((s) => ({ ...s, library: toggleFav(s.library, key) })), 'reader-star', fav)}
        {button('file', w.note, () => { setDraft(note); setOpen(true); }, 'reader-note', !!note)}
        {button('textSmaller', w.smaller, smaller, 'reader-smaller')}
        {button('textLarger', w.larger, larger, 'reader-larger')}
      </View>
      {note ? (
        <Pressable testID="reader-note-shown" accessibilityRole="button" accessibilityLabel={w.note} onPress={() => { setDraft(note); setOpen(true); }} style={[styles.noteShown, { backgroundColor: c.accentSoft }]}>
          <Icon name="file" size={16} color={c.accent} />
          <Text testID="reader-note-arabic" style={[styles.noteText, { color: c.ink }]}>{note}</Text>
        </Pressable>
      ) : null}
      <BottomSheet visible={open} onClose={() => setOpen(false)} background={c.card} rtl={rtl} testID="reader-note-sheet">
        <Text style={[styles.sheetTitle, { color: c.ink }]}>{w.note}</Text>
        <TextInput testID="reader-note-input" value={draft} onChangeText={setDraft} multiline placeholder={w.notePlaceholder} placeholderTextColor={c.muted} accessibilityLabel={w.notePlaceholder} style={[styles.noteInput, { color: c.ink, borderColor: c.line, backgroundColor: c.bg }]} />
        <View style={styles.sheetRow}>
          {note ? <Pressable testID="reader-note-delete" accessibilityRole="button" onPress={() => save('')} style={[styles.sheetBtn, { borderColor: c.line }]}><Text style={[styles.sheetBtnText, { color: c.ink }]}>{t.riyadh.deleteNote}</Text></Pressable> : null}
          <View style={styles.grow} />
          <Pressable testID="reader-note-cancel" accessibilityRole="button" onPress={() => setOpen(false)} style={[styles.sheetBtn, { borderColor: c.line }]}><Text style={[styles.sheetBtnText, { color: c.ink }]}>{t.riyadh.cancel}</Text></Pressable>
          <Pressable testID="reader-note-save" accessibilityRole="button" onPress={() => save(draft)} style={[styles.sheetBtn, { backgroundColor: c.accent, borderColor: c.accent }]}><Text style={[styles.sheetBtnText, { color: c.onAccent }]}>{t.riyadh.save}</Text></Pressable>
        </View>
      </BottomSheet>
    </>
  );
}

/** The chapter before and the one after. */
function Around({ chapter, count, go, middle }: { chapter: number; count: number; go: (chapter: number) => void; middle: string }) {
  const { w, tokens: c, rtl } = useWords();
  if (count < 2 && !middle) return null;
  const has = { prev: chapter > 0, next: chapter < count - 1 };
  return (
    <View style={[styles.nav, { borderTopColor: c.line }]}>
      {has.prev ? (
        <Pressable testID="reader-prev" accessibilityRole="button" onPress={() => go(chapter - 1)} style={[styles.navBtn, { backgroundColor: c.card }]}>
          <Chevron direction={rtl ? 'right' : 'left'} color={c.ink} size={16} />
          <Text style={[styles.navText, { color: c.ink }]}>{w.prev}</Text>
        </Pressable>
      ) : <View style={styles.grow} />}
      {middle ? <Text testID="reader-place" style={[styles.navMid, { color: c.muted }]}>{middle}</Text> : null}
      {has.next ? (
        <Pressable testID="reader-next" accessibilityRole="button" onPress={() => go(chapter + 1)} style={[styles.navBtn, styles.navEnd, { backgroundColor: c.card }]}>
          <Text style={[styles.navText, { color: c.ink }]}>{w.next}</Text>
          <Chevron direction={rtl ? 'left' : 'right'} color={c.ink} size={16} />
        </Pressable>
      ) : <View style={styles.grow} />}
    </View>
  );
}

function TextReader({ book, chapters, at, block, onOpen }: { book: LibraryBook; chapters: readonly BookChapter[]; at: number; block?: number; onOpen: (at: number) => void }) {
  const { settings, updateSettings } = useApp();
  const { w, f, tokens: c } = useWords();
  const chapter = chapters[at];
  const size = 18 + settings.library.font * 2;
  const scroll = useRef<ScrollViewInstance>(null);
  const card = useRef(0);
  const found = useRef<number | null>(null);
  useEffect(() => {
    updateSettings((s) => { const library = readAt(s.library, book.id, at); return library === s.library ? s : { ...s, library }; });
  }, [book.id, at, updateSettings]);
  const setFont = (d: number) => updateSettings((s) => ({ ...s, library: { ...s.library, font: Math.max(LIBRARY_FONT_MIN, Math.min(LIBRARY_FONT_MAX, s.library.font + d)) } }));
  const num = useCallback((n: string) => f.num(Number(n)), [f]);
  // The «كتاب» this chapter is in, over its title.
  const over = useMemo(() => {
    if (/^كتاب\s/.test(chapter.t)) return null;
    for (let i = at - 1; i >= 0; i -= 1) if (/^كتاب\s/.test(chapters[i].t)) return chapters[i].t;
    return null;
  }, [chapters, at, chapter]);
  const drawn = useGrowing(chapter.b.length, at, block === undefined);
  const notes = chapter.b.filter((b): b is Extract<BookBlock, readonly ['n', number, string]> => b[0] === 'n');
  const body = chapter.b.some((b) => b[0] !== 'n');
  return (
    <View style={styles.root}>
      <ScrollView
        ref={scroll}
        key={at}
        testID="library-reader"
        contentContainerStyle={styles.list}
        onContentSizeChange={() => {
          if (found.current !== null) scroll.current?.scrollTo({ y: Math.max(0, card.current + found.current - 24), animated: false });
        }}
      >
        <View style={styles.head}>
          <Text testID="reader-book-arabic" style={[styles.over, { color: c.muted }]}>{over ? `${book.title}، ${over}` : book.title}</Text>
          <Text testID="reader-title-arabic" accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{chapter.t}</Text>
        </View>
        <Tools book={book} chapter={at} smaller={settings.library.font > LIBRARY_FONT_MIN ? () => setFont(-1) : null} larger={settings.library.font < LIBRARY_FONT_MAX ? () => setFont(1) : null} />
        {body ? (
          <View testID="reader-card" onLayout={(e) => { card.current = e.nativeEvent.layout.y; }} style={[softCard(c, 20), styles.card]}>
            {chapter.b.slice(0, drawn).map((b, i) => (b[0] === 'n' ? null : (
              <View key={i} onLayout={i === block ? (e) => { found.current = e.nativeEvent.layout.y; } : undefined} style={i === block ? [styles.found, { backgroundColor: c.accentSoft }] : undefined}>
                <Block b={b} c={c} size={size} num={num} />
              </View>
            )))}
          </View>
        ) : null}
        {notes.length && drawn >= chapter.b.length ? (
          <View style={[softCard(c, 20), styles.card, styles.notes]}>
            <Text accessibilityRole="header" style={[styles.notesHead, { color: c.muted }]}>{w.footnotes}</Text>
            {notes.map((n, i) => (
              <Text key={i} testID="book-footnote-arabic" style={[styles.para, { color: c.muted, fontSize: size - 4, lineHeight: Math.round((size - 4) * 1.75) }]}>{`(${f.num(n[1])}) ${n[2]}`}</Text>
            ))}
          </View>
        ) : null}
        <Text style={[styles.source, { color: c.muted }]}>{w.source}</Text>
      </ScrollView>
      <Around chapter={at} count={chapters.length} go={onOpen} middle="" />
    </View>
  );
}

function PagesReader({ book, page, onMissing }: { book: LibraryBook; page: number; onMissing: () => void }) {
  const { updateSettings } = useApp();
  const { w, f, tokens: c } = useWords();
  const { width } = useScreenSize();
  const [now, setNow] = useState(page);
  const [zoom, setZoom] = useState(0);
  const list = useRef<FlatList<number>>(null);
  const side = useRef<ScrollViewInstance>(null);
  const wide = Math.min(width, 760) - 2 * MARGIN;
  const paper = Math.round(wide * ZOOMS[zoom]);
  const step = Math.round(paper * book.shape) + 10;
  const pages = useMemo(() => Array.from({ length: book.pages }, (_, i) => i + 1), [book.pages]);
  // Kept once he rests on a page, not with every one that passes.
  useEffect(() => {
    const timer = setTimeout(() => updateSettings((s) => { const library = readAt(s.library, book.id, now); return library === s.library ? s : { ...s, library }; }), 400);
    return () => clearTimeout(timer);
  }, [book.id, now, updateSettings]);
  const chapter = chapterOfPage(book, now);
  const to = (p: number) => {
    list.current?.scrollToOffset({ offset: (p - 1) * step, animated: false });
    setNow(p);
  };
  const resize = (z: number) => {
    setZoom(z);
    const next = Math.round(Math.round(wide * ZOOMS[z]) * book.shape) + 10;
    // The same page stays in view, and the middle of it.
    requestAnimationFrame(() => {
      list.current?.scrollToOffset({ offset: (now - 1) * next, animated: false });
      side.current?.scrollTo({ x: (Math.round(wide * ZOOMS[z]) - wide) / 2, animated: false });
    });
  };
  return (
    <View style={styles.root}>
      <View style={styles.pagesHead}>
        <Text testID="reader-title-arabic" accessibilityRole="header" style={[styles.pagesTitle, { color: c.ink }]}>{book.toc[chapter].t}</Text>
        <Tools book={book} chapter={chapter} smaller={zoom > 0 ? () => resize(zoom - 1) : null} larger={zoom < ZOOMS.length - 1 ? () => resize(zoom + 1) : null} />
      </View>
      <ScrollView ref={side} horizontal scrollEnabled={zoom > 0} showsHorizontalScrollIndicator={false} contentContainerStyle={{ width: Math.max(width, paper + 2 * MARGIN) }} style={styles.grow}>
        <FlatList
          ref={list}
          testID="library-pages"
          data={pages}
          extraData={paper}
          keyExtractor={(p) => String(p)}
          getItemLayout={(_, i) => ({ length: step, offset: step * i, index: i })}
          initialScrollIndex={page - 1}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={5}
          scrollEventThrottle={64}
          onScroll={(e) => {
            const p = Math.max(1, Math.min(book.pages, Math.floor((e.nativeEvent.contentOffset.y + step * 0.45) / step) + 1));
            if (p !== now) setNow(p);
          }}
          renderItem={({ item: p }) => (
            <View style={[styles.page, { height: step }]}>
              <Image source={{ uri: pageUri(book, p) }} accessibilityLabel={w.page(f.num(p), f.num(book.pages))} resizeMode="contain" onError={onMissing} style={[styles.paper, { width: paper, height: step - 10 }]} />
            </View>
          )}
        />
      </ScrollView>
      <Around chapter={chapter} count={book.toc.length} go={(i) => to(book.toc[i].p ?? 1)} middle={`${f.num(now)} / ${f.num(book.pages)}`} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  grow: { flex: 1, minWidth: 0 },
  list: { paddingHorizontal: 16, paddingBottom: 24, gap: 12 },
  head: { gap: 2, paddingTop: 4 },
  over: { fontFamily: FONTS.medium, fontSize: 12.5, lineHeight: 20, writingDirection: 'rtl' },
  title: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 32, writingDirection: 'rtl' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tool: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  noteShown: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 12, borderRadius: 14 },
  noteText: { flex: 1, minWidth: 0, fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21, writingDirection: 'auto' },
  card: { padding: 16, gap: 12 },
  para: { fontFamily: FONTS.regular, writingDirection: 'rtl' },
  heading: { fontFamily: FONTS.bold, writingDirection: 'rtl' },
  found: { borderRadius: 12, marginHorizontal: -8, paddingHorizontal: 8, paddingVertical: 4 },
  verse: { flexDirection: 'row', direction: 'rtl', gap: 12, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  verseTall: { direction: 'rtl', paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  half: { fontFamily: FONTS.quran, writingDirection: 'rtl', textAlign: 'center' },
  firstHalf: { alignSelf: 'flex-start' },
  secondHalf: { alignSelf: 'flex-end' },
  notes: { gap: 6 },
  notesHead: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 21 },
  source: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 20 },
  pagesHead: { paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  pagesTitle: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 26, writingDirection: 'rtl' },
  page: { alignItems: 'center' },
  paper: { backgroundColor: '#FFFFFF', borderRadius: 6 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  navBtn: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14 },
  navEnd: { justifyContent: 'flex-end' },
  navText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 12.5, lineHeight: 19 },
  navMid: { fontFamily: FONTS.semibold, fontSize: 12.5 },
  sheetTitle: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 26 },
  noteInput: { minHeight: 140, maxHeight: 280, borderWidth: 1, borderRadius: 14, padding: 12, fontFamily: FONTS.regular, fontSize: 15, lineHeight: 24, textAlignVertical: 'top' },
  sheetRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  sheetBtn: { minHeight: MIN_TOUCH, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1.5, justifyContent: 'center' },
  sheetBtnText: { fontFamily: FONTS.bold, fontSize: 14 },
});
