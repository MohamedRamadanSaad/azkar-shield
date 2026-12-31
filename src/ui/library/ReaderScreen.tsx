/**
 * Reading a book with the whole screen (Mohamed, 29 Dec: «تكبير بملء الشاشة لأن دي قراءة»): no app header and no tab
 * bar; a slim bar over the page and one under it, which step aside as he reads on and come back when he scrolls up.
 * A press anywhere puts a mark there or a note, and where he stopped is kept to the page, or to the paragraph.
 * A book is its own words, or its pages as they were printed.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Easing, FlatList, Image, PixelRatio, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type GestureResponderEvent, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bookSpans, blockWords, chapterOfPage, dropMark, LIBRARY_FONT_MAX, LIBRARY_FONT_MIN, markAt, marksOf, putMark, readAt, type BookBlock, type BookChapter, type BookMark, type LibraryBook } from '../../domain/library';
import { bookNow, drawnPage, isWhole, keepDrawn, pageUri, readBook } from '../../services/library';
import { toWesternDigitsAny } from '../../domain/arabic';
import { useApp } from '../../state/AppState';
import { useBackStep } from '../backSteps';
import { BottomSheet } from '../components/BottomSheet';
import { Chevron } from '../components/Chevron';
import { Icon, type IconName } from '../components/Icon';
import { LoadingMark } from '../heavy';
import { useGrowing } from '../screens/RiyadhChapterScreen';
import { FONTS, MIN_TOUCH, type Tokens } from '../theme';
import { physicalRight } from '../sides';
import { useScreenSize } from '../useScreen';
import { MARK_COLOR } from './BookScreen';
import { useWords } from './LibraryScreens';
import { useBook, useLibrary } from './useLibrary';

/** How much wider than the screen a printed page may be drawn. */
const ZOOMS = [1, 1.35, 1.75, 2.25] as const;
export const BAR = 58;
const GAP = 8;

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
  return b[0] === 'n' ? null : <Words text={b[1]} c={c} size={size} num={num} />;
}

interface Props {
  id: number;
  at: number;
  /** A paragraph (from the search, or a mark), and how far down a page a mark is: brought into view. */
  block?: number;
  y?: number;
  onOpen: (at: number) => void;
  onBack: () => void;
  onIndex: () => void;
  /** The book is not on the phone after all: its own page, to bring it again. */
  onMissing: () => void;
}

export function ReaderScreen(props: Props) {
  const { id, at, onMissing } = props;
  const { drop } = useLibrary();
  const book = useBook(id);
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
  if (!book || (book.kind === 'text' && !chapters)) return <LoadingMark icon="books" />;
  if (book.kind === 'pages') return <PagesReader {...props} book={book} at={Math.max(1, Math.min(book.pages, at))} onMissing={() => missing.current()} />;
  return <TextReader {...props} book={book} chapters={chapters!} at={Math.min(at, chapters!.length - 1)} />;
}

/** The bars show at first and at both ends, step aside going down, and come back going up. */
function useBars() {
  const [shown, setShown] = useState(true);
  const slide = useRef(new Animated.Value(1)).current;
  const last = useRef(0);
  // A long title or a large text setting makes the upper bar taller: the page begins under it.
  const [top, setTop] = useState(BAR);
  // Only his own finger hides them: a page brought to its place opens with its two bars.
  const held = useRef(false);
  useEffect(() => {
    Animated.timing(slide, { toValue: shown ? 1 : 0, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [shown, slide]);
  const onScroll = useCallback((y: number, room: number) => {
    const d = y - last.current;
    if (!held.current) {
      last.current = y;
      return;
    }
    if (y < 40 || y > room - 24) setShown(true);
    else if (Math.abs(d) < 10) return;
    else setShown(d < 0);
    last.current = y;
  }, []);
  return { shown, slide, onScroll, top, setTop, hold: useCallback(() => { held.current = true; }, []), show: useCallback(() => { held.current = false; setShown(true); }, []) };
}

interface FrameProps {
  title: string;
  over: string;
  bars: ReturnType<typeof useBars>;
  onBack: () => void;
  onIndex: () => void;
  smaller: (() => void) | null;
  larger: (() => void) | null;
  chapter: number;
  count: number;
  go: (chapter: number) => void;
  place: string;
  /** Pressing the page's number: to another by its number. */
  onPlace?: () => void;
  ground: string;
  children: ReactNode;
}
/** The page with its two bars over it. */
function Frame({ title, over, bars, onBack, onIndex, smaller, larger, chapter, count, go, place, onPlace, ground, children }: FrameProps) {
  const { t, w, v, tokens: c, rtl } = useWords();
  const tool = (icon: IconName, label: string, press: (() => void) | null, testID: string) => (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !press }} disabled={!press} onPress={press ?? undefined} style={[styles.tool, !press && styles.off]}>
      <Icon name={icon} size={21} color={c.ink} />
    </Pressable>
  );
  const step = (to: number, label: string, testID: string, back: boolean) => (
    <Pressable testID={testID} accessibilityRole="button" disabled={to < 0 || to >= count} onPress={() => go(to)} style={[styles.step, !back && styles.stepEnd, (to < 0 || to >= count) && styles.gone]}>
      {back ? <Chevron direction={rtl ? 'right' : 'left'} color={c.ink} size={15} /> : null}
      <Text style={[styles.stepText, { color: c.ink }]}>{label}</Text>
      {back ? null : <Chevron direction={rtl ? 'left' : 'right'} color={c.ink} size={15} />}
    </Pressable>
  );
  const bar = { backgroundColor: c.card, borderColor: c.line };
  return (
    <View style={[styles.root, { backgroundColor: ground }]}>
      {children}
      <Animated.View testID="reader-top" onLayout={(e) => bars.setTop(Math.max(BAR, Math.round(e.nativeEvent.layout.height)))} pointerEvents={bars.shown ? 'auto' : 'none'} style={[styles.top, bar, { opacity: bars.slide, transform: [{ translateY: bars.slide.interpolate({ inputRange: [0, 1], outputRange: [-bars.top - 20, 0] }) }] }]}>
        <Pressable testID="reader-back" accessibilityRole="button" accessibilityLabel={t.common.back} onPress={onBack} style={styles.tool}>
          <Chevron direction={rtl ? 'right' : 'left'} color={c.ink} size={20} />
        </Pressable>
        <View style={styles.titles}>
          <Text testID="reader-title-arabic" accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{title}</Text>
          {over ? <Text testID="reader-book-arabic" style={[styles.over, { color: c.muted }]}>{over}</Text> : null}
        </View>
        {tool('textSmaller', w.smaller, smaller, 'reader-smaller')}
        {tool('textLarger', w.larger, larger, 'reader-larger')}
        {tool('contents', w.index, onIndex, 'library-menu')}
      </Animated.View>
      <Animated.View testID="reader-bottom" pointerEvents={bars.shown ? 'auto' : 'none'} style={[styles.bottom, bar, { opacity: bars.slide, transform: [{ translateY: bars.slide.interpolate({ inputRange: [0, 1], outputRange: [BAR + 20, 0] }) }] }]}>
        {step(chapter - 1, w.prev, 'reader-prev', true)}
        {place ? (
          <Pressable testID="reader-to" accessibilityRole="button" accessibilityLabel={v.toPage} disabled={!onPlace} onPress={onPlace} style={styles.placePress}>
            <Text testID="reader-place" style={[styles.place, { color: onPlace ? c.accent : c.muted }]}>{place}</Text>
          </Pressable>
        ) : null}
        {step(chapter + 1, w.next, 'reader-next', false)}
      </Animated.View>
    </View>
  );
}

/** Where he pressed: the mark to be, or the one already there. */
type Spot = Omit<BookMark, 'id' | 'note'> & { readonly top: number; readonly old?: BookMark };

/** The two choices beside the place pressed, and the note's sheet. */
function useSpots(book: LibraryBook) {
  const { settings, updateSettings } = useApp();
  const { t, w, tokens: c, rtl } = useWords();
  const { height } = useScreenSize();
  const marks = marksOf(settings.library, book.id);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [writing, setWriting] = useState<Spot | null>(null);
  const [draft, setDraft] = useState('');
  // The page is under the phone's status bar; a press is measured from the top of the window.
  const { top: under, bottom: below } = useSafeAreaInsets();
  const [menuTall, setMenuTall] = useState(120);
  useBackStep(!!spot, () => setSpot(null));
  const close = useCallback(() => setSpot(null), []);
  const press = (e: GestureResponderEvent, at: number, p: { x?: number; y?: number; b?: number; w?: string }) => {
    setSpot({ at, ...p, top: e.nativeEvent.pageY - under, old: markAt(marks, at, p) });
  };
  const save = (s: Spot, note: string) => {
    const { top: _t, old, ...m } = s;
    updateSettings((x) => ({ ...x, library: putMark(x.library, book.id, old ? { ...old, note } : { ...m, id: Date.now(), note }) }));
    setSpot(null);
    setWriting(null);
  };
  const remove = (m: BookMark) => {
    updateSettings((x) => ({ ...x, library: dropMark(x.library, book.id, m.id) }));
    setSpot(null);
    setWriting(null);
  };
  const write = (s: Spot) => {
    setDraft(s.old?.note ?? '');
    setSpot(null);
    setWriting(s);
  };
  const choice = (icon: IconName, label: string, onPress: () => void, testID: string) => (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.choice, pressed && { backgroundColor: c.accentSoft }]}>
      <Icon name={icon} size={20} color={icon === 'bookmark' ? MARK_COLOR : c.accent} />
      <Text style={[styles.choiceText, { color: c.ink }]}>{label}</Text>
    </Pressable>
  );
  const layer = (
    <>
      {spot ? (
        <View style={StyleSheet.absoluteFill}>
          <Pressable testID="spot-close" accessibilityRole="button" accessibilityLabel={w.close} onPress={close} style={StyleSheet.absoluteFill} />
          <View testID="spot-menu" onLayout={(e) => setMenuTall(Math.round(e.nativeEvent.layout.height))} style={[styles.menu, { backgroundColor: c.card, borderColor: c.line, top: Math.max(BAR + 8, Math.min(height - under - below - menuTall - BAR - 8, spot.top - 20)) }]}>
            {spot.old?.note ? <Text testID="spot-note-arabic" numberOfLines={5} style={[styles.menuNote, { color: c.ink }]}>{spot.old.note}</Text> : null}
            {spot.old ? null : choice('bookmark', w.markHere, () => save(spot, ''), 'spot-mark')}
            {choice('file', spot.old?.note ? w.editNote : w.noteHere, () => write(spot), 'spot-note')}
            {spot.old ? choice('trash', w.removeMark, () => remove(spot.old!), 'spot-remove') : null}
          </View>
        </View>
      ) : null}
      <BottomSheet visible={!!writing} onClose={() => setWriting(null)} background={c.card} rtl={rtl} testID="reader-note-sheet">
        <Text style={[styles.sheetTitle, { color: c.ink }]}>{w.note}</Text>
        <TextInput testID="reader-note-input" value={draft} onChangeText={setDraft} multiline autoFocus placeholder={w.notePlaceholder} placeholderTextColor={c.muted} accessibilityLabel={w.notePlaceholder} style={[styles.noteInput, { color: c.ink, borderColor: c.line, backgroundColor: c.bg }]} />
        <View style={styles.sheetRow}>
          <View style={styles.grow} />
          <Pressable testID="reader-note-cancel" accessibilityRole="button" onPress={() => setWriting(null)} style={[styles.sheetBtn, { borderColor: c.line }]}><Text style={[styles.sheetBtnText, { color: c.ink }]}>{t.riyadh.cancel}</Text></Pressable>
          <Pressable testID="reader-note-save" accessibilityRole="button" onPress={() => writing && save(writing, draft)} style={[styles.sheetBtn, { backgroundColor: c.accent, borderColor: c.accent }]}><Text style={[styles.sheetBtnText, { color: c.onAccent }]}>{t.riyadh.save}</Text></Pressable>
        </View>
      </BottomSheet>
    </>
  );
  return { marks, press, close, layer, hint: !settings.library.tapped };
}

/** Said until he has put his first mark. */
function Hint() {
  const { w, tokens: c } = useWords();
  return (
    <View testID="reader-hint" style={[styles.hint, { backgroundColor: c.accentSoft }]}>
      <Icon name="bookmark" size={18} color={MARK_COLOR} />
      <Text style={[styles.hintText, { color: c.ink }]}>{w.tapHint}</Text>
    </View>
  );
}

function TextReader({ book, chapters, at, block, onOpen, onBack, onIndex }: Props & { book: LibraryBook; chapters: readonly BookChapter[] }) {
  const { settings, updateSettings } = useApp();
  const { w, f, tokens: c } = useWords();
  const chapter = chapters[at];
  const size = 19 + settings.library.font * 2;
  const bars = useBars();
  const spots = useSpots(book);
  const scroll = useRef<ScrollViewInstance>(null);
  const tops = useRef(new Map<number, number>());
  const body = useRef(0);
  // Brought into view once: what was searched or marked, else the paragraph he stopped at.
  const [resume] = useState(() => block ?? (settings.library.at[book.id] === at ? (settings.library.pos[book.id] ?? 0) : 0));
  const placed = useRef(resume === 0 && block === undefined);
  const keep = useCallback((pos: number) => updateSettings((s) => { const library = readAt(s.library, book.id, at, pos); return library === s.library ? s : { ...s, library }; }), [book.id, at, updateSettings]);
  useEffect(() => keep(resume), [keep, resume]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const moved = (y: number, room: number) => {
    bars.onScroll(y, room);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      let first = 0;
      for (const [i, top] of tops.current) if (top + body.current <= y + bars.top + 24 && i > first) first = i;
      keep(first);
    }, 350);
  };
  const setFont = (d: number) => updateSettings((s) => ({ ...s, library: { ...s.library, font: Math.max(LIBRARY_FONT_MIN, Math.min(LIBRARY_FONT_MAX, s.library.font + d)) } }));
  const num = useCallback((n: string) => f.num(Number(n)), [f]);
  // The «كتاب» this chapter is in, over its title.
  const over = useMemo(() => {
    if (/^كتاب\s/.test(chapter.t)) return book.title;
    for (let i = at - 1; i >= 0; i -= 1) if (/^كتاب\s/.test(chapters[i].t)) return `${book.title}، ${chapters[i].t}`;
    return book.title;
  }, [chapters, at, chapter, book.title]);
  const drawn = useGrowing(chapter.b.length, at, placed.current);
  const notes = chapter.b.filter((b): b is Extract<BookBlock, readonly ['n', number, string]> => b[0] === 'n');
  const here = new Map(spots.marks.filter((m) => m.at === at && m.b !== undefined).map((m) => [m.b!, m]));
  return (
    <Frame
      title={chapter.t} over={over} bars={bars} onBack={onBack} onIndex={onIndex} ground={c.card}
      smaller={settings.library.font > LIBRARY_FONT_MIN ? () => setFont(-1) : null} larger={settings.library.font < LIBRARY_FONT_MAX ? () => setFont(1) : null}
      chapter={at} count={chapters.length} go={onOpen} place={chapters.length > 1 ? `${f.num(at + 1)} / ${f.num(chapters.length)}` : ''}
    >
      <ScrollView
        ref={scroll}
        testID="library-reader"
        contentContainerStyle={[styles.words, { paddingTop: bars.top + 14 }]}
        scrollEventThrottle={48}
        onScrollBeginDrag={() => { bars.hold(); spots.close(); }}
        onScroll={(e) => moved(e.nativeEvent.contentOffset.y, e.nativeEvent.contentSize.height - e.nativeEvent.layoutMeasurement.height)}
        onContentSizeChange={() => {
          const top = tops.current.get(resume);
          if (placed.current || top === undefined) return;
          placed.current = true;
          scroll.current?.scrollTo({ y: Math.max(0, body.current + top - bars.top - 16), animated: false });
        }}
      >
        {spots.hint ? <Hint /> : null}
        <Text testID="book-chapter-arabic" style={[styles.chapter, { color: c.ink }]}>{chapter.t}</Text>
        <View testID="reader-card" onLayout={(e) => { body.current = e.nativeEvent.layout.y; }} style={styles.blocks}>
          {chapter.b.slice(0, drawn).map((b, i) => {
            if (b[0] === 'n') return null;
            const m = here.get(i);
            return (
              <Pressable
                key={i}
                testID={`para-${i}`}
                accessibilityHint={w.tapHint}
                onPress={(e) => spots.press(e, at, { b: i, w: blockWords(b).split(' ').slice(0, 9).join(' ') })}
                onLayout={(e) => tops.current.set(i, e.nativeEvent.layout.y)}
                style={[styles.block, (i === block || m) && { backgroundColor: c.accentSoft }]}
              >
                <Block b={b} c={c} size={size} num={num} />
                {m ? (
                  <View testID={`mark-${m.id}`} style={styles.under}>
                    <Icon name="bookmark" size={18} color={MARK_COLOR} fill={MARK_COLOR} />
                    {m.note ? <Text testID="mark-note-arabic" style={[styles.underText, { color: c.ink }]}>{m.note}</Text> : null}
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
        {notes.length && drawn >= chapter.b.length ? (
          <View style={[styles.notes, { borderTopColor: c.line }]}>
            <Text accessibilityRole="header" style={[styles.notesHead, { color: c.muted }]}>{w.footnotes}</Text>
            {notes.map((n, i) => (
              <Text key={i} testID="book-footnote-arabic" style={[styles.para, { color: c.muted, fontSize: size - 4, lineHeight: Math.round((size - 4) * 1.75) }]}>{`(${f.num(n[1])}) ${n[2]}`}</Text>
            ))}
          </View>
        ) : null}
        <Text style={[styles.source, { color: c.muted }]}>{book.owner ? `${w.from}: ${w.owner}` : w.source}</Text>
      </ScrollView>
      {spots.layer}
    </Frame>
  );
}

/** A page of the source's own file: drawn when he rests near it, on white paper until then. */
function DrawnPage({ book, page, width, height }: { book: LibraryBook; page: number; width: number; height: number }) {
  const { v, tokens: c } = useWords();
  const [uri, setUri] = useState<string | null>(null);
  const [lost, setLost] = useState(false);
  const sharp = Math.min(1800, Math.round(width * PixelRatio.get()));
  useEffect(() => {
    let live = true;
    // Not the ones that only pass while he scrolls far.
    const timer = setTimeout(() => {
      void drawnPage(book, page, sharp).then((x) => {
        if (!live) return;
        if (x) setUri(x);
        setLost(!x);
      });
    }, 90);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [book, page, sharp]);
  return (
    <View style={[styles.paper, styles.drawn, { width, height }]}>
      {uri ? <Image source={{ uri }} resizeMode="contain" fadeDuration={120} style={{ width, height }} /> : lost ? <Text testID="page-lost" style={styles.lost}>{v.noPage}</Text> : <ActivityIndicator size="large" color={c.accent} />}
    </View>
  );
}

function PagesReader({ book, at, y, onBack, onIndex, onMissing }: Props & { book: LibraryBook }) {
  const { updateSettings } = useApp();
  const { w, v, f, tokens: c, rtl } = useWords();
  const { width, height } = useScreenSize();
  const bars = useBars();
  const spots = useSpots(book);
  const [now, setNow] = useState(at);
  const [zoom, setZoom] = useState(0);
  const list = useRef<FlatList<number>>(null);
  const side = useRef<ScrollViewInstance>(null);
  const base = Math.min(width, 820);
  const paper = Math.round(base * ZOOMS[zoom]);
  const tall = Math.round(paper * book.shape);
  const step = tall + GAP;
  const pages = useMemo(() => Array.from({ length: book.pages }, (_, i) => i + 1), [book.pages]);
  // Kept once he rests on a page, not with every one that passes.
  useEffect(() => {
    const timer = setTimeout(() => updateSettings((s) => { const library = readAt(s.library, book.id, now); return library === s.library ? s : { ...s, library }; }), 400);
    return () => clearTimeout(timer);
  }, [book.id, now, updateSettings]);
  const offsetOf = useCallback((p: number, s: number, down = 0) => Math.max(0, (p - 1) * s + down * (s - GAP) - (down ? height * 0.3 : 0)), [height]);
  // Placed once the upper bar's height is known: the page under it, or a mark in the upper part of the screen.
  // Only until he moves it himself: the title of another chapter can be two lines and the bar taller, and that sent him
  // back to the page he had opened (Mohamed, 31 Dec).
  const moved = useRef(false);
  // The room over the first page stays as it was then too, so nothing under his finger shifts.
  const room = useRef(BAR);
  if (!moved.current) room.current = bars.top;
  useEffect(() => {
    if (moved.current || (y === undefined && bars.top === BAR)) return undefined;
    const id = requestAnimationFrame(() => list.current?.scrollToOffset({ offset: offsetOf(at, step, y), animated: false }));
    return () => cancelAnimationFrame(id);
  }, [bars.top]); // eslint-disable-line react-hooks/exhaustive-deps
  const chapter = chapterOfPage(book, now);
  // Its file may have left the phone: then its own page, to bring it again.
  const gone = useRef(onMissing);
  useEffect(() => {
    keepDrawn(book.id);
    if (book.subjects && !isWhole(book)) gone.current();
  }, [book]);
  const [asking, setAsking] = useState(false);
  const [typed, setTyped] = useState('');
  const wanted = Number(toWesternDigitsAny(typed) || NaN);
  const to = (p: number) => {
    moved.current = true;
    bars.show();
    list.current?.scrollToOffset({ offset: offsetOf(p, step), animated: false });
    setNow(p);
  };
  const resize = (z: number) => {
    moved.current = true;
    bars.show();
    setZoom(z);
    const wide = Math.round(base * ZOOMS[z]);
    // The same page stays in view, and the middle of it.
    requestAnimationFrame(() => {
      list.current?.scrollToOffset({ offset: offsetOf(now, Math.round(wide * book.shape) + GAP), animated: false });
      side.current?.scrollTo({ x: (wide - base) / 2, animated: false });
    });
  };
  return (
    <Frame
      title={book.toc[chapter].t} over={book.toc.length > 1 ? book.title : book.by} bars={bars} onBack={onBack} onIndex={onIndex} ground={c.mode === 'dark' ? c.bg : '#ECEAE3'}
      smaller={zoom > 0 ? () => resize(zoom - 1) : null} larger={zoom < ZOOMS.length - 1 ? () => resize(zoom + 1) : null}
      chapter={chapter} count={book.toc.length} go={(i) => to(book.toc[i].p ?? 1)} place={`${f.num(now)} / ${f.num(book.pages)}`} onPlace={() => { setTyped(''); setAsking(true); }}
    >
      <ScrollView ref={side} horizontal scrollEnabled={zoom > 0} showsHorizontalScrollIndicator={false} contentContainerStyle={{ width: Math.max(width, paper) }} style={styles.grow}>
        <FlatList
          ref={list}
          testID="library-pages"
          data={pages}
          extraData={[paper, spots.marks]}
          keyExtractor={(p) => String(p)}
          ListHeaderComponent={<View style={{ height: room.current }} />}
          ListFooterComponent={<View style={{ height: BAR }} />}
          // Without the room over the first page, so a page opened at begins under the bar, not behind it.
          getItemLayout={(_, i) => ({ length: step, offset: step * i, index: i })}
          initialScrollIndex={at > 1 ? at - 1 : undefined}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={5}
          scrollEventThrottle={48}
          onScrollBeginDrag={() => { moved.current = true; bars.hold(); spots.close(); }}
          onScroll={(e) => {
            const s = e.nativeEvent;
            bars.onScroll(s.contentOffset.y, s.contentSize.height - s.layoutMeasurement.height);
            const p = Math.max(1, Math.min(book.pages, Math.floor((s.contentOffset.y + step * 0.45) / step) + 1));
            if (p !== now) setNow(p);
          }}
          renderItem={({ item: p }) => (
            <View style={[styles.page, { height: step }]}>
              <Pressable
                testID={`page-${p}`}
                accessibilityRole="button"
                accessibilityLabel={w.page(f.num(p), f.num(book.pages))}
                accessibilityHint={w.tapHint}
                onPress={(e) => spots.press(e, p, { x: Math.max(0, Math.min(1, e.nativeEvent.locationX / paper || 0)), y: Math.max(0, Math.min(1, e.nativeEvent.locationY / tall || 0)) })}
                style={{ width: paper, height: tall }}
              >
                {book.subjects ? <DrawnPage book={book} page={p} width={paper} height={tall} /> : <Image source={{ uri: pageUri(book, p) }} resizeMode="contain" onError={onMissing} style={[styles.paper, { width: paper, height: tall }]} />}
                <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                  {spots.marks.filter((m) => m.at === p && m.x !== undefined).map((m) => (
                    // At the page's edge, with a faint band over its line: nothing covers the words.
                    <View key={m.id} testID={`mark-${m.id}`} style={[styles.band, { top: m.y! * tall - 13 }]}>
                      <View style={[styles.pin, physicalRight(rtl, 0)]}><Icon name={m.note ? 'file' : 'bookmark'} size={14} color="#FFFFFF" strokeWidth={2} /></View>
                    </View>
                  ))}
                </View>
              </Pressable>
            </View>
          )}
        />
      </ScrollView>
      {spots.hint && bars.shown ? <View pointerEvents="none" style={styles.hintOver}><Hint /></View> : null}
      {spots.layer}
      <BottomSheet visible={asking} onClose={() => setAsking(false)} background={c.card} rtl={rtl} testID="to-page-sheet">
        <Text style={[styles.sheetTitle, { color: c.ink }]}>{v.toPage}</Text>
        <View style={styles.sheetRow}>
          <TextInput testID="to-page" value={typed} onChangeText={setTyped} keyboardType="number-pad" autoFocus maxLength={4} placeholder={`${f.num(1)} - ${f.num(book.pages)}`} placeholderTextColor={c.muted} accessibilityLabel={v.toPage} style={[styles.toField, { color: c.ink, borderColor: c.line, backgroundColor: c.bg }]} />
          <Pressable testID="to-page-go" accessibilityRole="button" disabled={!(wanted >= 1 && wanted <= book.pages)} onPress={() => { setAsking(false); to(wanted); }} style={[styles.sheetBtn, { borderColor: c.accent, backgroundColor: c.accent }, !(wanted >= 1 && wanted <= book.pages) && styles.off]}>
            <Text style={[styles.sheetBtnText, { color: c.onAccent }]}>{v.go}</Text>
          </Pressable>
        </View>
      </BottomSheet>
    </Frame>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  grow: { flex: 1, minWidth: 0 },
  top: { position: 'absolute', top: 0, start: 0, end: 0, minHeight: BAR, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  bottom: { position: 'absolute', bottom: 0, start: 0, end: 0, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, borderTopWidth: StyleSheet.hairlineWidth },
  tool: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.3 },
  gone: { opacity: 0 },
  titles: { flex: 1, minWidth: 0 },
  title: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 23, writingDirection: 'auto' },
  over: { fontFamily: FONTS.regular, fontSize: 11.5, lineHeight: 16, writingDirection: 'auto' },
  step: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6 },
  stepEnd: { justifyContent: 'flex-end' },
  stepText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 12.5, lineHeight: 19 },
  place: { fontFamily: FONTS.semibold, fontSize: 12.5 },
  words: { paddingHorizontal: 16, paddingBottom: BAR + 24, gap: 10 },
  chapter: { fontFamily: FONTS.bold, fontSize: 21, lineHeight: 34, writingDirection: 'rtl' },
  blocks: { gap: 6 },
  block: { borderRadius: 12, marginHorizontal: -8, paddingHorizontal: 8, paddingVertical: 3 },
  para: { fontFamily: FONTS.regular, writingDirection: 'rtl' },
  heading: { fontFamily: FONTS.bold, writingDirection: 'rtl' },
  verse: { flexDirection: 'row', direction: 'rtl', gap: 12, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  verseTall: { direction: 'rtl', paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  half: { fontFamily: FONTS.quran, writingDirection: 'rtl', textAlign: 'center' },
  firstHalf: { alignSelf: 'flex-start' },
  secondHalf: { alignSelf: 'flex-end' },
  under: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingTop: 6, paddingBottom: 4 },
  underText: { flex: 1, minWidth: 0, fontFamily: FONTS.medium, fontSize: 14, lineHeight: 23, writingDirection: 'auto' },
  notes: { gap: 6, marginTop: 8, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  notesHead: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 21 },
  source: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 20 },
  page: { alignItems: 'center' },
  paper: { backgroundColor: '#FFFFFF' },
  drawn: { alignItems: 'center', justifyContent: 'center' },
  lost: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 24, color: '#12241D', textAlign: 'center', padding: 20 },
  toField: { flex: 1, minWidth: 0, minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, fontFamily: FONTS.semibold, fontSize: 17 },
  placePress: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  band: { position: 'absolute', start: 0, end: 0, height: 26, backgroundColor: 'rgba(194,65,12,0.13)' },
  pin: { position: 'absolute', top: 1, width: 22, height: 24, backgroundColor: MARK_COLOR, alignItems: 'center', justifyContent: 'center' },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14 },
  hintText: { flex: 1, minWidth: 0, fontFamily: FONTS.medium, fontSize: 13, lineHeight: 21 },
  hintOver: { position: 'absolute', start: 12, end: 12, bottom: BAR + 8 },
  menu: { position: 'absolute', alignSelf: 'center', minWidth: 220, maxWidth: 340, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, padding: 6, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 14 },
  menuNote: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 23, paddingHorizontal: 12, paddingVertical: 8, writingDirection: 'auto' },
  choice: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, borderRadius: 13 },
  choiceText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 24 },
  sheetTitle: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 26 },
  noteInput: { minHeight: 120, maxHeight: 280, borderWidth: 1, borderRadius: 14, padding: 12, fontFamily: FONTS.regular, fontSize: 15, lineHeight: 24, textAlignVertical: 'top' },
  sheetRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  sheetBtn: { minHeight: MIN_TOUCH, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1.5, justifyContent: 'center' },
  sheetBtnText: { fontFamily: FONTS.bold, fontSize: 14 },
});
