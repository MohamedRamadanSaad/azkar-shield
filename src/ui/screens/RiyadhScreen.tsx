/**
 * رياض الصالحين (Mohamed, 11 Dec): a contents page of the book's books (كتب), each opening
 * its chapters (Mohamed, 11 Dec 13:04: «الكتب ثم الأبواب، ترتيب الفهرس»), with
 * «الأبواب / المفضلة / ملاحظاتي», a search over the chapter titles, the hadiths and the
 * hadith numbers, and «أكمل من حيث توقفت». Everything the well-known Riyad app has
 * (favourite chapters and hadiths, notes with export and import), in this app's style.
 */
import { useMemo, useState } from 'react';
import { FlatList, Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { RIYADH_BOOKS_EN, RIYADH_SOURCE, RIYADH_TITLES_EN, RIYADH_TOC } from '../../data/riyadhToc';
import { riyadhArabic } from '../../data/riyadhLoad';
import { bareTitle, hadithSnippet, pageHadiths, riyadhBooks, searchHadiths, searchTitles, toggleIn, type RiyadhBook, type RiyadhTocEntry } from '../../domain/riyadh';
import { useApp } from '../../state/AppState';
import { exportRiyadhNotes, importRiyadhNotes } from '../../services/riyadhNotesFile';
import { HisnBadge } from '../components/HisnBadge';
import { Icon } from '../components/Icon';
import { SECTION_COLORS } from '../components/ColorTile';
import { TopBar } from '../components/TopBar';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

export const RIYADH_STAR = '#2F6FE0';
const CHAPTERS = RIYADH_TOC.filter((e) => e.n !== undefined).length;
export const RIYADH_BY_PAGE = new Map(RIYADH_TOC.map((e) => [e.p, e]));
export const RIYADH_BOOKS = riyadhBooks(RIYADH_TOC);

type Ui = ReturnType<typeof useUi>;

/** A contents entry's name in the app's language: the site's English name outside Arabic. */
export function bookTitle(b: RiyadhBook, t: Ui['t'], lang: string): string {
  if (b.book === null) return t.riyadh.intro;
  if (b.book === '') return t.riyadh.firstChapters;
  return lang === 'ar' ? b.book : (RIYADH_BOOKS_EN[b.book] ?? b.book);
}

function bookMeta(b: RiyadhBook, t: Ui['t'], f: Ui['f']): string {
  if (b.book === null || b.first === undefined || b.last === undefined) return t.riyadh.introMeta;
  return t.riyadh.bookMeta(t.riyadh.chapterCount(b.chapters, f.num(b.chapters)), t.riyadh.hadithRange(f.num(b.first), f.num(b.last)));
}

type Tab = 'all' | 'fav' | 'notes';

interface Props {
  onOpen: (page: number, hadith?: number) => void;
  onBook: (book: number) => void;
  /** The book's contents drawer, beside the light/dark switch. */
  onMenu: () => void;
}

type Row = { kind: 'book'; b: RiyadhBook } | { kind: 'chapter'; e: RiyadhTocEntry } | { kind: 'hadith'; page: number; n: number; snippet: string } | { kind: 'note'; e: RiyadhTocEntry; text: string };

export function RiyadhScreen({ onOpen, onBook, onMenu }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c, lang } = useUi();
  const r = settings.riyadh;
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const titleOf = (e: RiyadhTocEntry) => bareTitle(lang === 'ar' ? e.t : (RIYADH_TITLES_EN[e.p] ?? e.t));
  const titleArabic = lang === 'ar';

  const sections = useMemo(() => {
    const q = query.trim();
    if (q) {
      const titles = searchTitles(RIYADH_TOC, q, titleOf).map((e): Row => ({ kind: 'chapter', e }));
      const hits = q.length >= 2 ? searchHadiths(riyadhArabic(), q).map((h): Row => ({ kind: 'hadith', page: h.page, n: h.hadith!, snippet: h.snippet })) : [];
      return [
        ...(titles.length ? [{ title: t.riyadh.titlesHeader, data: titles }] : []),
        ...(hits.length ? [{ title: t.riyadh.hadithsHeader, data: hits }] : []),
      ];
    }
    if (tab === 'fav') {
      const chapters = r.favPages.map((p) => RIYADH_BY_PAGE.get(p)).filter((e): e is RiyadhTocEntry => !!e).map((e): Row => ({ kind: 'chapter', e }));
      const hadiths: Row[] = [];
      if (r.favHadiths.length) {
        const want = new Set(r.favHadiths);
        const found = new Map<number, Row>();
        for (const pg of riyadhArabic()) {
          for (const { b, n } of pageHadiths(pg)) if (want.has(n)) found.set(n, { kind: 'hadith', page: pg.p, n, snippet: hadithSnippet(b) });
        }
        for (const n of r.favHadiths) {
          const row = found.get(n);
          if (row) hadiths.push(row);
        }
      }
      return [
        ...(chapters.length ? [{ title: t.riyadh.favChapters, data: chapters }] : []),
        ...(hadiths.length ? [{ title: t.riyadh.favHadiths, data: hadiths }] : []),
      ];
    }
    if (tab === 'notes') {
      const rows = Object.entries(r.notes)
        .map(([p, text]) => ({ e: RIYADH_BY_PAGE.get(Number(p)), text }))
        .filter((x): x is { e: RiyadhTocEntry; text: string } => !!x.e)
        .sort((a, b) => a.e.p - b.e.p)
        .map((x): Row => ({ kind: 'note', e: x.e, text: x.text }));
      return rows.length ? [{ title: '', data: rows }] : [];
    }
    return [{ title: '', data: RIYADH_BOOKS.map((b): Row => ({ kind: 'book', b })) }];
  }, [query, tab, r.favPages, r.favHadiths, r.notes, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const last = r.last ? RIYADH_BY_PAGE.get(r.last) : undefined;

  const doExport = () => {
    void exportRiyadhNotes(r);
  };
  const doImport = async () => {
    const next = await importRiyadhNotes(r);
    if (next === null) return;
    if (next === 'bad') setFlash(t.riyadh.importFailed);
    else {
      updateSettings((s) => ({ ...s, riyadh: next }));
      setFlash(t.riyadh.imported);
    }
  };

  const renderItem = ({ item }: { item: Row }) => {
    if (item.kind === 'hadith') {
      return (
        <Pressable
          testID={`riyadh-hit-${item.n}`}
          accessibilityRole="button"
          onPress={() => onOpen(item.page, item.n)}
          style={[styles.hit, { backgroundColor: c.card, borderColor: c.line }]}
        >
          <Text style={[styles.hitNo, { color: c.accent }]}>{t.riyadh.hadithNo(f.num(item.n))}</Text>
          <Text testID={`riyadh-arabic-hit-${item.n}`} style={[styles.hitText, { color: c.ink }]}>
            {item.snippet.length > 110 ? `${item.snippet.slice(0, 110).replace(/\s+\S*$/, '')} …` : item.snippet}
          </Text>
        </Pressable>
      );
    }
    if (item.kind === 'book') {
      const b = item.b;
      const title = bookTitle(b, t, lang);
      const arabic = lang !== 'ar' && /[\u0600-\u06FF]/.test(title);
      return (
        <Pressable
          testID={`riyadh-book-${b.i}`}
          accessibilityRole="button"
          accessibilityLabel={t.riyadh.bookA11y(title)}
          onPress={() => onBook(b.i)}
          style={[styles.row, styles.bookRow, { backgroundColor: c.card, borderColor: c.line }]}
        >
          <View style={[styles.introDot, { backgroundColor: c.accentSoft }]}>
            <Icon name="riyadh" size={22} color={SECTION_COLORS.riyadh} />
          </View>
          <View style={styles.rowText}>
            <Text testID={arabic ? `riyadh-arabic-booktitle-${b.i}` : `riyadh-booktitle-${b.i}`} style={[styles.rowTitle, { color: c.ink }]}>
              {title}
            </Text>
            <Text style={[styles.rowMeta, { color: c.muted }]}>{bookMeta(b, t, f)}</Text>
          </View>
          <Icon name={lang === 'ar' ? 'chevronLeft' : 'chevronRight'} size={18} color={c.muted} />
        </Pressable>
      );
    }
    return <ChapterRow e={item.e} note={item.kind === 'note' ? item.text : undefined} star={item.kind === 'chapter'} onOpen={onOpen} />;
  };

  const empty = query ? t.riyadh.noResults : tab === 'fav' ? t.riyadh.emptyFav : tab === 'notes' ? t.riyadh.emptyNotes : '';

  // One header row like حصن المسلم (Mohamed, 15 Dec): the title with search, favourites and
  // notes as small tiles, then only what the list needs. The book's description and the
  // commentary note move under the list.
  const showSearch = searching || !!query;
  const favN = r.favPages.length + r.favHadiths.length;
  const notesN = Object.keys(r.notes).length;
  const controls = (
    <View style={styles.controls}>
      <Pressable
        testID="riyadh-search-open"
        accessibilityRole="button"
        accessibilityLabel={t.riyadh.search}
        accessibilityState={{ expanded: showSearch }}
        onPress={() => {
          if (showSearch) setQuery('');
          setSearching(!showSearch);
        }}
        style={[styles.tile, { backgroundColor: showSearch ? c.accentSoft : c.card }]}
      >
        <Icon name={showSearch ? 'close' : 'search'} size={20} color={showSearch ? c.accent : c.muted} />
      </Pressable>
      <Pressable
        testID="riyadh-tab-fav"
        accessibilityRole="button"
        accessibilityLabel={t.riyadh.favorites(f.num(favN))}
        accessibilityState={{ selected: tab === 'fav' }}
        onPress={() => setTab(tab === 'fav' ? 'all' : 'fav')}
        style={[styles.tile, { backgroundColor: tab === 'fav' ? RIYADH_STAR : c.card }]}
      >
        <Icon name="star" size={20} color={tab === 'fav' ? c.onAccent : RIYADH_STAR} fill={tab === 'fav' ? c.onAccent : 'none'} strokeWidth={1.9} />
      </Pressable>
      <Pressable
        testID="riyadh-tab-notes"
        accessibilityRole="button"
        accessibilityLabel={t.riyadh.notes(f.num(notesN))}
        accessibilityState={{ selected: tab === 'notes' }}
        onPress={() => setTab(tab === 'notes' ? 'all' : 'notes')}
        style={[styles.tile, { backgroundColor: tab === 'notes' ? c.accent : c.card }]}
      >
        <Icon name="file" size={20} color={tab === 'notes' ? c.onAccent : c.accent} strokeWidth={1.9} />
      </Pressable>
    </View>
  );

  return (
    <View style={styles.root}>
      <TopBar
        title={tab === 'fav' ? t.riyadh.favorites(f.num(favN)) : tab === 'notes' ? t.riyadh.notes(f.num(notesN)) : t.riyadh.title}
        tokens={c}
        darkA11y={c.mode === 'dark' ? t.topBar.light : t.topBar.dark}
        onToggleDark={() => updateSettings((x) => ({ ...x, appearance: x.appearance === 'dark' ? 'light' : 'dark' }))}
        menu={{ onPress: onMenu, a11y: t.riyadh.menuA11y, testID: 'riyadh-menu', color: SECTION_COLORS.riyadh }}
        extra={controls}
      />
      <View style={styles.head}>
        {showSearch ? (
          <View style={[styles.search, { backgroundColor: c.card, borderColor: query ? c.accent : c.line }]}>
            <Icon name="search" size={18} color={c.muted} />
            <TextInput
              testID="riyadh-search"
              value={query}
              onChangeText={setQuery}
              autoFocus={searching && !query}
              placeholder={t.riyadh.search}
              placeholderTextColor={c.muted}
              accessibilityLabel={t.riyadh.search}
              returnKeyType="search"
              style={[styles.searchInput, { color: c.ink }]}
            />
          </View>
        ) : null}
        {last && !query && tab === 'all' ? (
          <Pressable testID="riyadh-continue" accessibilityRole="button" onPress={() => onOpen(last.p)} style={[styles.continue, { backgroundColor: c.accentSoft }]}>
            <Icon name="bookmark" size={16} color={c.accent} />
            <Text testID={titleArabic ? 'riyadh-continue-arabic' : undefined} style={[styles.continueText, { color: c.ink }]}>
              {t.riyadh.continueAt(titleOf(last))}
            </Text>
          </Pressable>
        ) : null}
        {tab === 'notes' && !query ? (
          <View style={styles.tools}>
            <Pressable testID="riyadh-export" accessibilityRole="button" onPress={doExport} style={[styles.tool, { borderColor: c.accent }]}>
              <Icon name="share" size={16} color={c.accent} />
              <Text style={[styles.toolText, { color: c.accent }]}>{t.riyadh.exportNotes}</Text>
            </Pressable>
            <Pressable testID="riyadh-import" accessibilityRole="button" onPress={() => void doImport()} style={[styles.tool, { borderColor: c.accent }]}>
              <Icon name="file" size={16} color={c.accent} />
              <Text style={[styles.toolText, { color: c.accent }]}>{t.riyadh.importNotes}</Text>
            </Pressable>
          </View>
        ) : null}
        {flash ? (
          <Text testID="riyadh-flash" style={[styles.flash, { color: c.accent }]}>
            {flash}
          </Text>
        ) : null}
      </View>
      <SectionList
        testID="riyadh-list"
        sections={sections}
        keyExtractor={(item, i) => (item.kind === 'hadith' ? `h${item.n}` : item.kind === 'book' ? `b${item.b.i}` : `${item.kind}${item.e.p}-${i}`)}
        renderItem={renderItem}
        renderSectionHeader={({ section }) =>
          section.title ? (
            <Text testID={lang !== 'ar' && /[\u0600-\u06FF]/.test(section.title) ? 'riyadh-arabic-book' : undefined} style={[styles.book, { color: c.accent, backgroundColor: c.bg }]}>
              {section.title}
            </Text>
          ) : null
        }
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        initialNumToRender={24}
        ListEmptyComponent={empty ? <Text style={[styles.empty, { color: c.muted }]}>{empty}</Text> : undefined}
        ListFooterComponent={
          tab === 'all' && !query ? (
            <View style={styles.foot}>
              <Text style={[styles.subtitle, { color: c.muted }]}>{t.riyadh.subtitle(f.num(CHAPTERS), f.num(RIYADH_SOURCE.hadiths))}</Text>
              <Text testID="riyadh-caveat" style={[styles.caveatFoot, { color: c.muted }]}>{t.riyadh.caveat}</Text>
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

/** One chapter in a list: its number, title and hadith range (or the note), and its star. */
function ChapterRow({ e, note, star = true, onOpen }: { e: RiyadhTocEntry; note?: string; star?: boolean; onOpen: (page: number) => void }) {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c, lang } = useUi();
  const fav = settings.riyadh.favPages.includes(e.p);
  const title = bareTitle(lang === 'ar' ? e.t : (RIYADH_TITLES_EN[e.p] ?? e.t));
  const toggle = () => updateSettings((s) => ({ ...s, riyadh: { ...s.riyadh, favPages: toggleIn(s.riyadh.favPages, e.p) } }));
  return (
    <View style={[styles.row, { backgroundColor: c.card, borderColor: c.line }]}>
      <Pressable testID={`riyadh-row-${e.p}`} accessibilityRole="button" accessibilityLabel={title} onPress={() => onOpen(e.p)} style={styles.rowMain}>
        {e.n !== undefined ? (
          <HisnBadge label={f.num(e.n)} fill={c.accentSoft} stroke={c.accent} ink={c.ink} />
        ) : (
          <View style={[styles.introDot, { backgroundColor: c.accentSoft }]}>
            <Icon name="riyadh" size={20} color={SECTION_COLORS.riyadh} />
          </View>
        )}
        <View style={styles.rowText}>
          <Text testID={lang === 'ar' ? `riyadh-arabic-title-${e.p}` : `riyadh-title-${e.p}`} style={[styles.rowTitle, { color: c.ink }]}>
            {title}
          </Text>
          {note !== undefined ? (
            <Text testID={`riyadh-arabic-note-${e.p}`} style={[styles.rowMeta, { color: c.muted }]}>
              {note.length > 90 ? `${note.slice(0, 90)} …` : note}
            </Text>
          ) : e.h ? (
            <Text style={[styles.rowMeta, { color: c.muted }]}>{t.riyadh.hadithRange(f.num(e.h[0]), f.num(e.h[1]))}</Text>
          ) : null}
        </View>
      </Pressable>
      {star && e.n !== undefined ? (
        <Pressable
          testID={`riyadh-star-${e.p}`}
          accessibilityRole="button"
          accessibilityLabel={fav ? t.riyadh.favRemove(title) : t.riyadh.favAdd(title)}
          accessibilityState={{ selected: fav }}
          onPress={toggle}
          style={styles.star}
        >
          <Icon name="star" size={24} color={fav ? RIYADH_STAR : c.muted} fill={fav ? RIYADH_STAR : 'none'} strokeWidth={1.8} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** One book of the contents: its name, its size, and its chapters. */
export function RiyadhBookScreen({ book, onOpen }: { book: number; onOpen: (page: number) => void }) {
  const { t, f, tokens: c, lang } = useUi();
  const b = RIYADH_BOOKS[book] ?? RIYADH_BOOKS[0];
  const title = bookTitle(b, t, lang);
  const arabic = lang !== 'ar' && /[\u0600-\u06FF]/.test(title);
  return (
    <FlatList
      testID="riyadh-book"
      data={b.items}
      keyExtractor={(e) => String(e.p)}
      renderItem={({ item }) => <ChapterRow e={item} onOpen={onOpen} />}
      ListHeaderComponent={
        <View style={styles.bookHead}>
          <Text testID={arabic ? 'riyadh-arabic-bookhead' : 'riyadh-bookhead'} accessibilityRole="header" style={[styles.bookName, { color: c.ink }]}>
            {title}
          </Text>
          <Text style={[styles.subtitle, { color: c.muted }]}>{bookMeta(b, t, f)}</Text>
        </View>
      }
      contentContainerStyle={styles.list}
      initialNumToRender={14}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { paddingHorizontal: 16, paddingBottom: 6, gap: 8 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tile: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  foot: { gap: 4, paddingTop: 14, paddingHorizontal: 4 },
  caveatFoot: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 19 },
  subtitle: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 20 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, height: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 15, paddingVertical: 0 },
  continue: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 12 },
  continueText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 20, paddingVertical: 6 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, borderWidth: 1.5 },
  toolText: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 13 },
  flash: { fontFamily: FONTS.semibold, fontSize: 13 },
  list: { paddingHorizontal: 16, paddingBottom: 16, gap: 8 },
  book: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24, paddingTop: 10, paddingBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 16, borderWidth: 1, paddingVertical: 6, paddingHorizontal: 6 },
  rowMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 24 },
  rowMeta: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18 },
  bookRow: { gap: 12, minHeight: 64, paddingVertical: 10, paddingHorizontal: 10 },
  bookHead: { gap: 4, paddingTop: 4, paddingBottom: 6 },
  bookName: { fontFamily: FONTS.bold, fontSize: 19, lineHeight: 30 },
  introDot: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  star: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  hit: { borderRadius: 16, borderWidth: 1, padding: 12, gap: 4, minHeight: MIN_TOUCH },
  hitNo: { fontFamily: FONTS.bold, fontSize: 12 },
  hitText: { fontFamily: FONTS.quran, fontSize: 17, lineHeight: 30, writingDirection: 'rtl' },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 40, paddingHorizontal: 24 },
});
