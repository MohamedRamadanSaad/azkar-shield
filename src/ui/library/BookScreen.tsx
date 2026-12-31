/** A book's own page: its cover over its own colours, reading it here, its file at the source, a comment on it, its index, and the books like it. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, FlatList, Image, Linking, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View, type ViewInstance } from 'react-native';
import { searchable } from '../../domain/hisn';
import { chapterOfPage, marksOf, onSubject, readable, subjectsOf, type BookMark, type BookYear, type LibraryBook, type ListLang, type Subject } from '../../domain/library';
import { listSep } from '../../i18n/format';
import { BEFORE_TEXT } from '../../i18n/libraryBefore';
import { LIST_NAMES } from '../../i18n/libraryShelves';
import { aboutBook, coverUrl, pageOf, sendComment } from '../../services/library';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Icon, type IconName } from '../components/Icon';
import { LoadingMark } from '../heavy';
import { FONTS, MIN_TOUCH, softCard, type Tokens } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useScreenSize } from '../useScreen';
import { Before, useBookInfo } from './Before';
import { Cover, COVER_SHAPE, Turning } from './Cover';
import { cameFrom } from './grow';
import { Shelf, useWords } from './LibraryScreens';
import { bookIn, useBook, useLibrary, othersOf, useOthersSoon, useShelves } from './useLibrary';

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

type Ask = { subject?: Subject; by?: string };
interface BookProps {
  id: number;
  onRead: (at: number, block?: number, y?: number) => void;
  onBook: (id: number) => void;
  onAll: (ask: Ask) => void;
}
export function BookScreen(props: BookProps) {
  const book = useBook(props.id);
  return book ? <BookPage {...props} book={book} /> : <LoadingMark icon="books" />;
}

/** The cover, coming from where it stood on the shelf. */
function GrowingCover({ book, width }: { book: LibraryBook; width: number }) {
  const still = useReducedMotion();
  const box = useRef<ViewInstance>(null);
  const [from] = useState(cameFrom);
  const [start, setStart] = useState<{ x: number; y: number; scale: number } | null>(null);
  const grow = useRef(new Animated.Value(still || !from ? 1 : 0)).current;
  const placed = useRef(false);
  const place = () => {
    if (!from || still || placed.current) return;
    placed.current = true;
    box.current?.measureInWindow((x, y, w) => {
      // Of its middle, since a view grows from there.
      const middle = { x: x + w / 2, y: y + (w * COVER_SHAPE) / 2 };
      setStart({ x: from.x + from.width / 2 - middle.x, y: from.y + (from.width * COVER_SHAPE) / 2 - middle.y, scale: from.width / (w || width) });
      Animated.timing(grow, { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    });
  };
  const at = start ?? { x: 0, y: 0, scale: 1 };
  const way = (a: number, b: number) => grow.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  return (
    <View ref={box} collapsable={false} onLayout={place}>
      <Animated.View testID="book-cover" style={{ opacity: from && !still && !start ? 0 : 1, transform: [{ translateX: way(at.x, 0) }, { translateY: way(at.y, 0) }, { scale: way(at.scale, 1) }] }}>
        <Cover book={book} width={width} radius={8} />
      </Animated.View>
    </View>
  );
}

const DEEP = '#08402F';
const ON_DEEP = '#DCEFE5';
const GOLD = '#E9C46A';

function BookPage({ id, onRead, onBook, onAll, book }: BookProps & { book: LibraryBook }) {
  const { settings, updateSettings } = useApp();
  const { w, v, f, lang, tokens: c, rtl } = useWords();
  const { all } = useShelves();
  const { isHere, coming, failed, bring, drop } = useLibrary();
  const { width, fontScale } = useScreenSize();
  const [query, setQuery] = useState('');
  const [asking, setAsking] = useState(false);
  const [commenting, setCommenting] = useState(false);
  const [says, setAbout] = useState('');
  const info = useBookInfo(book);
  // Some of the source's words on a book are a dot alone.
  const about = info?.about || (says.length > 15 ? says : '');
  const b = BEFORE_TEXT[lang];
  const year = (y: BookYear | null | undefined) => [y?.hijri ? b.hijri(f.num(y.hijri)) : '', y?.gregorian ? b.gregorian(f.num(y.gregorian)) : ''].filter(Boolean).join(listSep(lang));
  useEffect(() => {
    let live = true;
    void aboutBook(book).then((x) => { if (live) setAbout(x); });
    return () => { live = false; };
  }, [book]);
  const rows = useMemo(() => {
    // A book with no index of its own has one line, its name: nothing to show.
    if (book.toc.length < 2) return [];
    const q = searchable(query);
    return book.toc.flatMap((e, at) => (!q || searchable(e.t).includes(q) ? [at] : []));
  }, [book, query]);
  const subject = subjectsOf(book)[0];
  const near = useMemo(() => onSubject(all, subject).filter((b) => b.id !== book.id).slice(0, 12), [all, subject, book.id]);
  const can = readable(book);
  const here = isHere(book);
  const part = coming[id];
  useOthersSoon(can && !here);
  const [others, setOthers] = useState<readonly (readonly [ListLang, number])[]>([]);
  const [to, setTo] = useState<{ at: number; block?: number; y?: number } | null>(null);
  const [picked, setPicked] = useState<readonly number[]>([id]);
  const lib = settings.library;
  const saved = lib.saved.includes(id);
  const stopped = lib.at[id];
  const stoppedAt = stopped === undefined ? undefined : book.kind === 'pages' ? chapterOfPage(book, stopped) : Math.min(stopped, book.toc.length - 1);
  const marks = marksOf(lib, id);
  const marked = new Set(marks.map((m) => chapterOfMark(book, m)));
  const go = async (at: number, block?: number, y?: number) => {
    if (here) return onRead(at, block, y);
    if (part !== undefined) return;
    // The source has it in other languages too: he says which (Mohamed, 31 Dec), this one chosen already.
    const also = await othersOf(book);
    if (also.length) {
      setOthers(also);
      setPicked([id]);
      setTo({ at, block, y });
      return;
    }
    if (await bring(book)) onRead(at, block, y);
  };
  const bringPicked = async () => {
    const place = to;
    setTo(null);
    const mine = picked.includes(id);
    const rest = others.filter(([, x]) => picked.includes(x));
    const read = mine ? await bring(book) : false;
    if (read && place) onRead(place.at, place.block, place.y);
    // One after the other, while he reads.
    for (const [l, x] of rest) {
      const b = await bookIn(l, x);
      if (b) await bring(b);
    }
  };
  const open = (url: string) => void Linking.openURL(url).catch(() => undefined);
  const start = stopped === undefined || stoppedAt === undefined ? placeOf(book, 0) : book.kind === 'pages' ? Math.min(stopped, book.pages) : stoppedAt;
  const cover = Math.min(170, Math.round(width * (fontScale > 1.2 ? 0.38 : 0.42)));
  const ground = coverUrl(book);
  const chapters = book.toc.length > 1;
  const begin = part !== undefined
    ? (part > 0 ? `${v.bringing} ${f.percent(Math.floor(part * 100))}` : v.bringing)
    : stopped === undefined ? (book.subjects && book.files!.length > 1 ? `${v.read} ${v.volume(f.num(1))}` : v.read) : book.kind === 'pages' ? v.goOn(f.num(start)) : w.resume;
  const act = (icon: IconName, label: string, onPress: () => void, testID: string, on = false) => (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={({ pressed }) => [softCard(c, 18), styles.act, fontScale > 1.2 && styles.actWide, on && { backgroundColor: c.accentSoft }, pressed && styles.pressed]}>
      <Icon name={icon} size={21} color={c.accent} />
      <Text style={[styles.actText, { color: c.ink }]}>{label}</Text>
    </Pressable>
  );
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
            <View style={styles.hero}>
              <View style={[StyleSheet.absoluteFill, styles.ground]}>
                {ground ? <Image source={{ uri: ground }} blurRadius={18} resizeMode="cover" style={[StyleSheet.absoluteFill, styles.blur]} accessibilityIgnoresInvertColors /> : null}
              </View>
              <GrowingCover book={book} width={cover} />
              <Text testID="book-title-arabic" accessibilityRole="header" style={styles.title}>{book.title}</Text>
              {book.by ? (
                <Pressable testID="book-author" accessibilityRole="button" accessibilityLabel={v.by(book.by)} onPress={() => onAll({ by: book.by })} style={styles.author}>
                  <Text testID="book-by-arabic" style={styles.by}>{book.by}</Text>
                </Pressable>
              ) : null}
              <View style={styles.pills}>
                <Pressable testID="book-subject" accessibilityRole="button" onPress={() => onAll({ subject })} style={[styles.pill, styles.pillGold]}><Text style={styles.pillGoldText}>{v.subjects[subject]}</Text></Pressable>
                {book.pages ? <View style={styles.pill}><Text style={styles.pillText}>{w.pages(book.pages, f.num(book.pages))}</Text></View> : null}
                {chapters && book.kind === 'text' ? <View style={styles.pill}><Text style={styles.pillText}>{w.chapters(book.toc.length, f.num(book.toc.length))}</Text></View> : null}
              </View>
            </View>
            {failed === id ? <Text testID="library-failed" accessibilityLiveRegion="polite" style={[styles.notice, { color: c.ink, backgroundColor: c.accentSoft }]}>{w.failed}</Text> : null}
            {can ? (
              <>
                <Pressable testID="book-start" accessibilityRole="button" accessibilityState={{ busy: part !== undefined }} onPress={() => void go(start)} style={({ pressed }) => [styles.start, { backgroundColor: c.accent }, pressed && styles.pressed]}>
                  {part !== undefined ? <Turning size={22} color={c.onAccent} track="rgba(255,255,255,0.3)" /> : <Icon name="book" size={20} color={c.onAccent} />}
                  <Text testID="book-start-text" style={[styles.startText, { color: c.onAccent }]}>{begin}</Text>
                </Pressable>
                {chapters && stoppedAt !== undefined ? <Text testID="book-stopped-arabic" style={[styles.stopped, { color: c.muted }]}>{book.toc[stoppedAt].t}</Text> : null}
                {here ? null : <Text testID="book-once" style={[styles.stopped, { color: c.muted }]}>{v.once}</Text>}
              </>
            ) : (
              <>
                <Text testID="book-only" style={[styles.notice, { color: c.ink, backgroundColor: c.accentSoft }]}>{book.reserved ? v.reserved : v.noFile}</Text>
                <Pressable testID="book-at-source" accessibilityRole="link" onPress={() => open(book.url)} style={({ pressed }) => [styles.start, { backgroundColor: c.accent }, pressed && styles.pressed]}>
                  <Icon name="external" size={20} color={c.onAccent} />
                  <Text style={[styles.startText, { color: c.onAccent }]}>{v.only}</Text>
                </Pressable>
              </>
            )}
            {/* His own notes come before all that is said of the book (Mohamed, 31 Dec): one look, one press. */}
            {marks.length ? (
              <>
                <Text accessibilityRole="header" style={[styles.heading, { color: c.ink }]}>{v.notes}</Text>
                <View testID="book-marks" style={[softCard(c, 18), styles.marks]}>
                  {marks.map((m) => <MarkRow key={m.id} book={book} mark={m} page={book.kind === 'pages' ? f.num(m.at) : undefined} c={c} onPress={() => void go(m.at, m.b, m.y)} />)}
                </View>
              </>
            ) : null}
            {!book.reserved && book.files?.length ? (
              <View testID="book-files" style={styles.files}>
                {book.files.length > 1 ? <Text style={[styles.heading, styles.whole, { color: c.ink }]}>{v.download}</Text> : null}
                {book.files.map((url, i) => (
                  <Pressable key={url} testID={`book-file-${i}`} accessibilityRole="link" accessibilityHint={url} onPress={() => open(url)} style={({ pressed }) => [styles.file, book.files!.length === 1 && styles.fileOne, { borderColor: c.accent }, pressed && styles.pressed]}>
                    <Icon name="download" size={20} color={c.accent} />
                    <Text style={[styles.fileText, { color: c.accent }]}>{book.files!.length === 1 ? v.download : v.volume(f.num(i + 1))}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <View style={styles.acts}>
              {act('bookmark', saved ? v.kept : v.keep, () => updateSettings((s) => ({ ...s, library: { ...s.library, saved: saved ? s.library.saved.filter((x) => x !== id) : [id, ...s.library.saved] } })), 'book-save', saved)}
              {act('share', v.share, () => void Share.share({ message: `${book.title}\n${pageOf(book)}` }).catch(() => undefined), 'book-share')}
              {act('ask', v.comment, () => setCommenting(true), 'book-comment')}
            </View>
            {about ? (
              <>
                <Text accessibilityRole="header" style={[styles.heading, { color: c.ink }]}>{v.about}</Text>
                <Text testID="book-about-arabic" style={[softCard(c, 18), styles.about, { color: c.ink }]}>{about}</Text>
              </>
            ) : null}
            <View testID="book-source" style={[softCard(c, 18), styles.origin]}>
              {([
                [w.author, book.by], [b.translator, info?.translator], [b.reviewer, info?.reviewer], [w.publisher, book.pub || info?.publisher],
                [b.edition, info?.edition ? `${b.editions[info.edition.number - 1]}${listSep(lang)}${year(info.edition.year)}` : ''], [b.introDate, year(info?.introDate)],
                [b.listed, info?.listed ? b.gregorian(f.num(info.listed)) : ''],
              ] as const).map(([k, x]) => (x ? (
                <View key={k} style={styles.fact}>
                  <Text style={[styles.factName, { color: c.muted }]}>{k}</Text>
                  <Text testID="book-fact-arabic" style={[styles.factText, { color: c.ink }]}>{x}</Text>
                </View>
              ) : null))}
              <View style={styles.fact}>
                <Text style={[styles.factName, { color: c.muted }]}>{w.from}</Text>
                <Text style={[styles.factText, { color: c.ink }]}>{book.owner ? w.owner : w.source.replace(/^[^:]*:\s*/, '')}</Text>
              </View>
              {book.url ? (
                <Pressable testID="book-source-open" accessibilityRole="link" accessibilityHint={book.url} onPress={() => open(book.url)} style={[styles.link, { borderTopColor: c.line }]}>
                  <Icon name="link" size={18} color={c.accent} />
                  <Text style={[styles.linkText, { color: c.accent }]}>{w.openSource}</Text>
                </Pressable>
              ) : null}
            </View>
            {info?.authorBio ? (
              <>
                <Text accessibilityRole="header" style={[styles.heading, { color: c.ink }]}>{b.whose}</Text>
                <Text testID="book-bio-arabic" style={[softCard(c, 18), styles.about, { color: c.ink }]}>{info.authorBio}</Text>
              </>
            ) : null}
            {info ? <Before book={book} info={chapters ? { ...info, index: [], indexPages: [] } : info} onPage={(page) => void go(page)} /> : null}
            {chapters ? <Text accessibilityRole="header" style={[styles.heading, { color: c.ink }]}>{w.index}</Text> : null}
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
        ListEmptyComponent={chapters ? <Text style={[styles.empty, { color: c.muted }]}>{w.noResults}</Text> : undefined}
        ListFooterComponent={
          <View style={styles.foot}>
            {near.length ? <View style={styles.near}><Shelf id="near" name={v.near} books={near} onBook={onBook} /></View> : null}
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
      <BottomSheet visible={to !== null} onClose={() => setTo(null)} background={c.card} rtl={rtl} testID="book-langs-sheet">
        <Text accessibilityRole="header" style={[styles.ask, { color: c.ink }]}>{v.bringTitle}</Text>
        <Text testID="book-langs-ask" style={[styles.langsAsk, { color: c.muted }]}>{v.bringOthers}</Text>
        {([[book.lang ?? 'ar', id], ...others] as const).map(([l, x]) => {
          const on = picked.includes(x);
          return (
            <Pressable key={x} testID={`book-lang-${l}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={LIST_NAMES[l]} onPress={() => setPicked(on ? picked.filter((p) => p !== x) : [...picked, x])} style={[styles.langRow, { borderColor: on ? c.accent : c.line, backgroundColor: on ? c.accentSoft : c.bg }]}>
              <View style={[styles.tick, { borderColor: on ? c.accent : c.muted, backgroundColor: on ? c.accent : 'transparent' }]}>{on ? <Icon name="check" size={15} color={c.onAccent} strokeWidth={3} /> : null}</View>
              <Text testID="library-lang-latin" style={[styles.langName, { color: c.ink }]}>{LIST_NAMES[l]}</Text>
            </Pressable>
          );
        })}
        <Pressable testID="book-langs-go" accessibilityRole="button" accessibilityState={{ disabled: !picked.length }} disabled={!picked.length} onPress={() => void bringPicked()} style={[styles.start, { backgroundColor: c.accent }, !picked.length && styles.off]}>
          <Icon name="download" size={20} color={c.onAccent} />
          <Text style={[styles.startText, { color: c.onAccent }]}>{v.bringNow}</Text>
        </Pressable>
      </BottomSheet>
      <CommentSheet book={book} visible={commenting} onClose={() => setCommenting(false)} lang={lang === 'ar' ? 'ar' : 'en'} />
      <BottomSheet visible={asking} onClose={() => setAsking(false)} background={c.card} rtl={rtl} testID="book-remove-sheet">
        <Text style={[styles.ask, { color: c.ink }]}>{w.removeAsk}</Text>
        <View style={styles.askRow}>
          <Pressable testID="book-keep" accessibilityRole="button" onPress={() => setAsking(false)} style={[styles.askBtn, { backgroundColor: c.accent }]}>
            <Text style={[styles.askText, { color: c.onAccent }]}>{w.keep}</Text>
          </Pressable>
          <Pressable testID="book-remove-yes" accessibilityRole="button" onPress={() => { setAsking(false); drop(id); }} style={[styles.askBtn, { backgroundColor: c.bg }]}>
            <Text style={[styles.askText, { color: c.ink }]}>{w.removeYes}</Text>
          </Pressable>
        </View>
      </BottomSheet>
    </>
  );
}

/** «علّق»: a word on the book to the people of the site, with an address for the answer if he wants one. */
function CommentSheet({ book, visible, onClose, lang }: { book: LibraryBook; visible: boolean; onClose: () => void; lang: 'ar' | 'en' }) {
  const { v, tokens: c, rtl } = useWords();
  const [words, setWords] = useState('');
  const [email, setEmail] = useState('');
  const [wrong, setWrong] = useState('');
  const [state, setState] = useState<'write' | 'sending' | 'sent'>('write');
  const close = () => {
    onClose();
    if (state === 'sent') setState('write');
  };
  const send = async () => {
    if (state === 'sending') return;
    if (words.trim().length < 10) return setWrong(v.short);
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setWrong(v.badEmail);
    setWrong('');
    setState('sending');
    const bad = await sendComment(book, words, email, lang);
    if (bad) {
      setState('write');
      return setWrong(v[bad]);
    }
    setWords('');
    setState('sent');
  };
  const field = [styles.field, { color: c.ink, borderColor: c.line, backgroundColor: c.bg }];
  return (
    <BottomSheet visible={visible} onClose={close} background={c.card} rtl={rtl} testID="comment-sheet">
      {state === 'sent' ? (
        <View style={styles.sent}>
          <Icon name="check" size={34} color={c.accent} strokeWidth={2.6} />
          <Text testID="comment-sent" accessibilityLiveRegion="polite" style={[styles.ask, styles.middle, { color: c.ink }]}>{v.thanks}</Text>
        </View>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
          <Text accessibilityRole="header" style={[styles.heading, { color: c.ink }]}>{v.commentTitle}</Text>
          <Text testID="comment-book-arabic" style={[styles.commentBook, { color: c.accent }]}>{book.title}</Text>
          <Text style={[styles.meta, { color: c.muted }]}>{v.commentLead}</Text>
          <TextInput testID="comment-words" value={words} onChangeText={setWords} multiline maxLength={3000} placeholder={v.message} placeholderTextColor={c.muted} accessibilityLabel={v.message} style={[field, styles.tallField]} />
          <TextInput testID="comment-email" value={email} onChangeText={setEmail} maxLength={200} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder={v.email} placeholderTextColor={c.muted} accessibilityLabel={v.email} style={field} />
          {wrong ? <Text testID="comment-wrong" accessibilityLiveRegion="polite" style={[styles.notice, { color: c.ink, backgroundColor: c.accentSoft }]}>{wrong}</Text> : null}
          <Pressable testID="comment-send" accessibilityRole="button" accessibilityState={{ busy: state === 'sending' }} onPress={() => void send()} style={({ pressed }) => [styles.start, { backgroundColor: c.accent }, pressed && styles.pressed]}>
            {state === 'sending' ? <Turning size={22} color={c.onAccent} track="rgba(255,255,255,0.3)" /> : <Icon name="ask" size={20} color={c.onAccent} />}
            <Text style={[styles.startText, { color: c.onAccent }]}>{v.send}</Text>
          </Pressable>
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  langsAsk: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 23 },
  langRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5 },
  tick: { width: 24, height: 24, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  langName: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 26 },
  off: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
  list: { paddingHorizontal: 16, paddingBottom: 28 },
  headGap: { gap: 12, paddingBottom: 10 },
  hero: { alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 22, paddingBottom: 18 },
  ground: { borderRadius: 26, overflow: 'hidden', backgroundColor: DEEP },
  blur: { opacity: 0.32 },
  author: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 10 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8 },
  pill: { minHeight: 32, borderRadius: 16, paddingHorizontal: 13, justifyContent: 'center', backgroundColor: '#1C5443' },
  pillText: { fontFamily: FONTS.semibold, fontSize: 12.5, lineHeight: 21, color: '#FFFFFF' },
  pillGold: { minHeight: MIN_TOUCH, borderRadius: 22, backgroundColor: GOLD },
  pillGoldText: { fontFamily: FONTS.bold, fontSize: 13, lineHeight: 21, color: '#12241D' },
  files: { gap: 8, flexDirection: 'row', flexWrap: 'wrap' },
  file: { minHeight: 48, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  whole: { width: '100%' },
  fileOne: { flexGrow: 1 },
  fileText: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 14, lineHeight: 23 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  act: { flexGrow: 1, flexBasis: '28%', minHeight: 72, paddingHorizontal: 6, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', gap: 5 },
  actWide: { flexBasis: '45%' },
  actText: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 21, textAlign: 'center' },
  about: { padding: 14, fontFamily: FONTS.regular, fontSize: 14.5, lineHeight: 26, writingDirection: 'auto' },
  near: { marginHorizontal: -16, paddingBottom: 16 },
  form: { gap: 10, paddingHorizontal: 3 },
  commentBook: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 24, writingDirection: 'auto' },
  field: { minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, fontFamily: FONTS.regular, fontSize: 15, lineHeight: 24 },
  tallField: { minHeight: 120, maxHeight: 220, paddingVertical: 12, textAlignVertical: 'top' },
  sent: { alignItems: 'center', gap: 10, paddingVertical: 24 },
  middle: { textAlign: 'center' },
  words: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 32, textAlign: 'center', color: '#FFFFFF', marginTop: 8 },
  by: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 23, textAlign: 'center', color: ON_DEEP },
  meta: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 20 },
  notice: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 21, borderRadius: 14, padding: 12, overflow: 'hidden' },
  start: { minHeight: 50, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  startText: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24 },
  stopped: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21, textAlign: 'center', marginTop: -4 },
  origin: { paddingHorizontal: 14, paddingTop: 12, gap: 6 },
  fact: { flexDirection: 'row', gap: 10 },
  factName: { minWidth: 92, fontFamily: FONTS.regular, fontSize: 13, lineHeight: 22 },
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
