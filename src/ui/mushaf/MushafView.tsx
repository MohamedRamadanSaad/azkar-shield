/**
 * The mushaf: its 604 pages, swiped one by one like a book (the next page on
 * the left) or stacked one under another, each with its page number and the
 * right/left book glyph under it. Pages are read from the database as they come
 * into view and kept for the session.
 *
 * Used by «القرآن الكريم» (free reading from any page) and by the wird reader
 * (today's portion, with «قرأت ورد اليوم» outside this view).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { pageOf } from '../../domain/wird';
import { LoadingMarkSoon } from '../heavy';
import type { MushafLine, QuranText } from '../../services/quranText';
import { useApp } from '../../state/AppState';
import { BookPager } from './BookPager';
import type { MushafLook } from '../../domain/quranSettings';
import { insetsOf, linePlace, linesOf, MIN_PITCH, MushafPage, REFERENCE_EM, type AyahWord, type Follow, type MushafPageProps, type Tints } from './MushafPage';
import { PageSide, PlainPageFoot, type MushafColors } from './mushafArt';

export const TOTAL_MUSHAF_PAGES = 604;
const FOOTER_H = 44;
const GAP = 10;
/** The pages kept read at the same time. */
export const KEPT_PAGES = 60;

// Kept per source: Hafs's database, or a downloaded riwaya (each has its own lines on the same 604 pages).
const caches = new WeakMap<object, Map<number, MushafLine[]>>();
const loadings = new WeakMap<object, Map<number, Promise<MushafLine[]>>>();
const cacheOf = (quran: object) => {
  let m = caches.get(quran);
  if (!m) caches.set(quran, (m = new Map()));
  return m;
};
/** A page's lines, from memory when already read. */
export function loadPage(quran: Pick<QuranText, 'page'>, n: number): Promise<MushafLine[]> {
  const cache = cacheOf(quran);
  let loading = loadings.get(quran);
  if (!loading) loadings.set(quran, (loading = new Map()));
  const hit = cache.get(n);
  if (hit) return Promise.resolve(hit);
  let p = loading.get(n);
  if (!p) {
    p = quran.page(n).then((lines) => {
      if (lines.length) {
        cache.set(n, lines);
        // The first read of those kept goes: turning through the whole mushaf does not fill the phone's memory.
        if (cache.size > KEPT_PAGES) for (const old of cache.keys()) { cache.delete(old); break; }
      }
      loading?.delete(n);
      return lines;
    });
    loading.set(n, p);
  }
  return p;
}

export type MushafMode = 'pages' | 'scroll';

interface Props {
  readonly page: number;
  readonly mode: MushafMode;
  readonly c: MushafColors;
  readonly tints: Tints;
  readonly onAyah: (g: number, words?: readonly AyahWord[]) => void;
  /** «تجويد الكلمة»: a long press on a word while the colours are on. */
  readonly onWordLong?: MushafPageProps['onWordLong'];
  readonly onPage: (page: number) => void;
  readonly ayahLabel: (g: number) => string;
  readonly pageNumber: (n: number) => string;
  readonly sideLabel: (n: number) => string;
  /** Ask the view to move to this page (e.g. when recitation turns the page); `at` makes repeated asks distinct. */
  readonly goTo?: { readonly page: number; readonly at: number } | null;
  /** Full screen: the page alone, without the number and side marker under it. */
  readonly full?: boolean;
  /** Green frame (default) or plain. */
  readonly look?: MushafLook;
  readonly bold?: boolean;
  /** The plain look's footer: where the page starts in its hizb («ثلاثة أرباع الحزب ٥٦»). */
  readonly quarterLabel?: (n: number) => string;
  /** Another riwaya (Mohamed, 15 Dec): its pages, its font and its sura ayah counts. Hafs by default. */
  readonly source?: Pick<QuranText, 'page'>;
  /** The place being heard or recited: where the page is taller than its room, it moves by itself to keep it in view. */
  readonly follow?: Follow | null;
  readonly font?: string;
  readonly suraAyas?: readonly number[];
}

export function MushafView({ page, mode, c, tints, onAyah, onWordLong, onPage, ayahLabel, pageNumber, sideLabel, goTo, full = false, look = 'green', bold = false, quarterLabel, source, font, suraAyas, follow = null }: Props) {
  const footerH = full ? 0 : FOOTER_H;
  const app = useApp();
  const quran = source ?? app.quran;
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const list = useRef<FlatList<number>>(null);
  // On the phone, pages are swiped in BookPager (a native right-to-left pager). Here (the web
  // gallery) a horizontal list is laid out left to right, with the pages listed last to first
  // so page 1 is at the right end and the next page on the left.
  const flip = mode === 'pages';
  const data = useMemo(() => Array.from({ length: TOTAL_MUSHAF_PAGES }, (_, i) => (flip ? TOTAL_MUSHAF_PAGES - i : i + 1)), [flip]);
  const indexOf = useCallback((n: number) => (flip ? TOTAL_MUSHAF_PAGES - n : n - 1), [flip]);
  const pageH = size ? (mode === 'pages' ? size.h - footerH : Math.max(size.h - footerH, size.w * 1.55)) : 0;
  const itemLen = size ? (mode === 'pages' ? size.w : pageH + footerH + GAP) : 0;

  const onViewable = useRef(({ viewableItems }: { viewableItems: { item: number; isViewable: boolean }[] }) => {
    const first = viewableItems.find((v) => v.isViewable)?.item;
    if (first) onPageRef.current(first);
  }).current;
  const onPageRef = useRef(onPage);
  onPageRef.current = onPage;
  const viewConfig = useRef({ itemVisiblePercentThreshold: 55 }).current;

  useEffect(() => {
    if (goTo && list.current && size) list.current.scrollToIndex({ index: indexOf(goTo.page), animated: true });
  }, [goTo, size, indexOf]);

  const followPage = follow ? pageOf(follow.g) : 0;
  const at = useMemo(() => follow, [follow?.g, follow?.w]); // eslint-disable-line react-hooks/exhaustive-deps
  // Pages one under the other: the whole list moves.
  const offset = useRef(0);
  useEffect(() => {
    if (mode !== 'scroll' || !at || !size) return undefined;
    let live = true;
    void loadPage(quran, followPage)
      .then((lines) => {
        const l = live ? linesOf(lines, at) : null;
        if (!l) return;
        const { top, pitch } = linePlace(lines, followPage, pageH - 8, look);
        const y = keepInView(itemLen * (followPage - 1) + 8 + top, l, pitch, offset.current, size.h);
        if (y !== null) list.current?.scrollToOffset({ offset: y, animated: true });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [mode, at, followPage, size, quran, pageH, itemLen, look]);

  const renderItem = useCallback(
    ({ item }: { item: number }) => (
      <PageItem
        n={item}
        quran={quran}
        w={size?.w ?? 0}
        h={pageH}
        c={c}
        tints={tints}
        onAyah={onAyah}
        onWordLong={onWordLong}
        ayahLabel={ayahLabel}
        pageNumber={pageNumber}
        sideLabel={sideLabel}
        gap={mode === 'scroll' ? GAP : 0}
        footerH={footerH}
        look={look}
        bold={bold}
        quarterLabel={quarterLabel}
        font={font}
        suraAyas={suraAyas}
        follow={item === followPage ? at : null}
      />
    ),
    [quran, size, pageH, c, tints, onAyah, onWordLong, ayahLabel, pageNumber, sideLabel, mode, footerH, look, bold, quarterLabel, font, suraAyas, followPage, at],
  );

  return (
    <View testID="mushaf-view" style={styles.root} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {size && mode === 'pages' && BookPager ? (
        <BookPager page={Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, page))} count={TOTAL_MUSHAF_PAGES} renderPage={(n) => renderItem({ item: n })} onPage={onPage} goTo={goTo} />
      ) : size ? (
        <FlatList
          key={mode}
          ref={list}
          testID="mushaf-list"
          data={data}
          keyExtractor={String}
          renderItem={renderItem}
          onScroll={({ nativeEvent: e }) => (offset.current = e.contentOffset.y)}
          scrollEventThrottle={64}
          horizontal={mode === 'pages'}
          style={flip ? styles.ltr : undefined}
          pagingEnabled={mode === 'pages'}
          showsHorizontalScrollIndicator={false}
          getItemLayout={(_, index) => ({ length: itemLen, offset: itemLen * index, index })}
          initialScrollIndex={indexOf(Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, page)))}
          onScrollToIndexFailed={(e) => setTimeout(() => list.current?.scrollToIndex({ index: e.index, animated: false }), 80)}
          initialNumToRender={mode === 'pages' ? 1 : 2}
          maxToRenderPerBatch={2}
          windowSize={mode === 'pages' ? 3 : 5}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={viewConfig}
        />
      ) : null}
    </View>
  );
}

/**
 * Where to move so that the lines `l` show, with two more after them for what comes next; null when they do already.
 * The first line goes a quarter down from the top, so what was just said stays in sight.
 */
export function keepInView(start: number, l: readonly [number, number], pitch: number, offset: number, room: number): number | null {
  const first = start + l[0] * pitch;
  const last = start + (l[1] + 1) * pitch;
  if (first >= offset && last + 2 * pitch <= offset + room) return null;
  // An ayah longer than the room: its beginning is enough.
  if (first >= offset && first <= offset + room * 0.3) return null;
  return Math.max(0, first - room * 0.25);
}

function PageItem(p: {
  n: number;
  quran: Pick<QuranText, 'page'>;
  w: number;
  h: number;
  c: MushafColors;
  tints: Tints;
  onAyah: (g: number, words?: readonly AyahWord[]) => void;
  onWordLong?: MushafPageProps['onWordLong'];
  ayahLabel: (g: number) => string;
  pageNumber: (n: number) => string;
  sideLabel: (n: number) => string;
  gap: number;
  footerH: number;
  look: MushafLook;
  bold: boolean;
  quarterLabel?: (n: number) => string;
  font?: string;
  suraAyas?: readonly number[];
  follow: Follow | null;
}) {
  const [lines, setLines] = useState<MushafLine[] | null>(() => cacheOf(p.quran).get(p.n) ?? null);
  // The plain page nearly reaches the screen's edges; the framed page keeps 10 on each side for its band.
  const pageW = p.w - (p.look === 'plain' ? 10 : 20);
  // The height 15 lines need at the size the width allows (MIN_PITCH × the font apart), frame included.
  const needH = useMemo(() => {
    if (!lines) return 0;
    const inset = insetsOf(p.look);
    const em = lines.reduce((m, l) => (l.k === 'txt' ? Math.max(m, l.dw ?? l.w) : m), 0) || REFERENCE_EM;
    const fs = (pageW - 2 * inset.x) / (em * 1.02);
    return Math.ceil(15 * fs * MIN_PITCH + 2 * inset.y);
  }, [lines, pageW, p.look]);
  // Only when even the close pitch does not fit (very short screens) the page scrolls, and then
  // at the roomier 1.7 it had: scrolling anyway, the lines may breathe.
  const scrollH = Math.ceil(((needH - 2 * insetsOf(p.look).y) * 1.7) / MIN_PITCH + 2 * insetsOf(p.look).y);
  useEffect(() => {
    let live = true;
    if (!lines)
      loadPage(p.quran, p.n)
        .then((l) => live && setLines(l))
        .catch(() => live && setLines([]));
    return () => {
      live = false;
    };
  }, [p.n, p.quran, lines]);
  // A page taller than its room moves with the place being heard or recited (Mohamed, 27 Dec: «لما الآية تكون تحت
  // المصحف يعمل سكرول لوحده»), and stays where the reader put it while that place is in view.
  const scroller = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const tall = !!lines && needH > p.h - 8;
  useEffect(() => {
    if (!tall || !lines || !p.follow) return;
    const l = linesOf(lines, p.follow);
    if (!l) return;
    const { top, pitch } = linePlace(lines, p.n, scrollH, p.look);
    const y = keepInView(8 + top, l, pitch, offset.current, p.h);
    if (y !== null) scroller.current?.scrollTo({ y, animated: true });
  }, [tall, lines, p.follow, p.n, p.h, p.look, scrollH]);
  return (
    <View style={{ width: p.w, height: p.h + p.footerH + p.gap, paddingBottom: p.gap }}>
      {lines && needH > p.h - 8 ? (
        // A short screen: the page keeps a readable size and scrolls, instead of squeezing its lines.
        <ScrollView ref={scroller} onScroll={({ nativeEvent: e }) => (offset.current = e.contentOffset.y)} scrollEventThrottle={64} testID={`mushaf-page-scroll-${p.n}`} style={{ height: p.h }} contentContainerStyle={styles.pageScroll} nestedScrollEnabled>
          <MushafPage page={p.n} lines={lines} width={pageW} height={scrollH} c={p.c} tints={p.tints} onAyah={p.onAyah} onWordLong={p.onWordLong} ayahLabel={p.ayahLabel} look={p.look} bold={p.bold} font={p.font} suraAyas={p.suraAyas} />
        </ScrollView>
      ) : (
        <View style={[styles.pageWrap, { height: p.h }]}>
          {lines ? (
            <MushafPage page={p.n} lines={lines} width={pageW} height={p.h - 8} c={p.c} tints={p.tints} onAyah={p.onAyah} onWordLong={p.onWordLong} ayahLabel={p.ayahLabel} look={p.look} bold={p.bold} font={p.font} suraAyas={p.suraAyas} />
          ) : (
            // A page still being read: a small mark in the middle after a short moment (27 Dec), not a block of its size.
            <LoadingMarkSoon icon="quran" color={p.c.green} ink={p.c.muted} testID={`mushaf-page-loading-${p.n}`} />
          )}
        </View>
      )}
      {p.footerH ? (
        <View style={styles.footer}>
          {p.look === 'plain' ? (
            <PlainPageFoot c={p.c} number={p.pageNumber(p.n)} quarter={p.quarterLabel?.(p.n) ?? ''} side={p.sideLabel(p.n)} testID={`page-side-${p.n}`} />
          ) : (
            <PageSide page={p.n} c={p.c} number={p.pageNumber(p.n)} side={p.sideLabel(p.n)} testID={`page-side-${p.n}`} />
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  ltr: { direction: 'ltr' },
  pageWrap: { alignItems: 'center', justifyContent: 'center', paddingTop: 8 },
  pageScroll: { alignItems: 'center', paddingTop: 8, paddingBottom: 8 },
  footer: { height: FOOTER_H, alignItems: 'center', justifyContent: 'center' },
});
