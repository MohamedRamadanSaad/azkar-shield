/**
 * رياض الصالحين (Mohamed, 11 Dec): the book's chapters grouped by its books, with
 * «الأبواب / المفضلة / ملاحظاتي», a search over the chapter titles, the hadiths and the
 * hadith numbers, and «أكمل من حيث توقفت». Everything the well-known Riyad app has
 * (favourite chapters and hadiths, notes with export and import), in this app's style.
 */
import { useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { RIYADH_SOURCE, RIYADH_TITLES_EN, RIYADH_TOC } from '../../data/riyadhToc';
import { riyadhArabic } from '../../data/riyadhLoad';
import { bareTitle, groupByBook, hadithSnippet, pageHadiths, searchHadiths, searchTitles, toggleIn, type RiyadhTocEntry } from '../../domain/riyadh';
import { useApp } from '../../state/AppState';
import { exportRiyadhNotes, importRiyadhNotes } from '../../services/riyadhNotesFile';
import { HisnBadge } from '../components/HisnBadge';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { SECTION_COLORS } from '../components/ColorTile';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

export const RIYADH_STAR = '#2F6FE0';
const CHAPTERS = RIYADH_TOC.filter((e) => e.n !== undefined).length;
export const RIYADH_BY_PAGE = new Map(RIYADH_TOC.map((e) => [e.p, e]));

type Tab = 'all' | 'fav' | 'notes';

interface Props {
  onOpen: (page: number, hadith?: number) => void;
}

type Row = { kind: 'chapter'; e: RiyadhTocEntry } | { kind: 'hadith'; page: number; n: number; snippet: string } | { kind: 'note'; e: RiyadhTocEntry; text: string };

export function RiyadhScreen({ onOpen }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c, lang } = useUi();
  const r = settings.riyadh;
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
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
    return groupByBook(RIYADH_TOC).map((g) => ({ title: g.book === null ? t.riyadh.intro : g.book || t.riyadh.chapters, data: g.items.map((e): Row => ({ kind: 'chapter', e })) }));
  }, [query, tab, r.favPages, r.favHadiths, r.notes, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const last = r.last ? RIYADH_BY_PAGE.get(r.last) : undefined;
  const toggleChapter = (p: number) => updateSettings((s) => ({ ...s, riyadh: { ...s.riyadh, favPages: toggleIn(s.riyadh.favPages, p) } }));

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
    const e = item.e;
    const fav = r.favPages.includes(e.p);
    const title = titleOf(e);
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
            <Text testID={titleArabic ? `riyadh-arabic-title-${e.p}` : `riyadh-title-${e.p}`} style={[styles.rowTitle, { color: c.ink }]}>
              {title}
            </Text>
            {item.kind === 'note' ? (
              <Text testID={`riyadh-arabic-note-${e.p}`} style={[styles.rowMeta, { color: c.muted }]}>
                {item.text.length > 90 ? `${item.text.slice(0, 90)} …` : item.text}
              </Text>
            ) : e.h ? (
              <Text style={[styles.rowMeta, { color: c.muted }]}>{t.riyadh.hadithRange(f.num(e.h[0]), f.num(e.h[1]))}</Text>
            ) : null}
          </View>
        </Pressable>
        {item.kind === 'chapter' && e.n !== undefined ? (
          <Pressable
            testID={`riyadh-star-${e.p}`}
            accessibilityRole="button"
            accessibilityLabel={fav ? t.riyadh.favRemove(title) : t.riyadh.favAdd(title)}
            accessibilityState={{ selected: fav }}
            onPress={() => toggleChapter(e.p)}
            style={styles.star}
          >
            <Icon name="star" size={24} color={fav ? RIYADH_STAR : c.muted} fill={fav ? RIYADH_STAR : 'none'} strokeWidth={1.8} />
          </Pressable>
        ) : null}
      </View>
    );
  };

  const empty = query ? t.riyadh.noResults : tab === 'fav' ? t.riyadh.emptyFav : tab === 'notes' ? t.riyadh.emptyNotes : '';

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={[styles.subtitle, { color: c.muted }]}>{t.riyadh.subtitle(f.num(CHAPTERS), f.num(RIYADH_SOURCE.hadiths))}</Text>
        {tab === 'all' && !query ? <Text testID="riyadh-caveat" style={[styles.caveat, { color: c.muted }]}>{t.riyadh.caveat}</Text> : null}
        <Segmented
          testID="riyadh-tab"
          fill
          label={t.riyadh.listA11y}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: t.riyadh.chapters },
            { value: 'fav', label: t.riyadh.favorites(f.num(r.favPages.length + r.favHadiths.length)) },
            { value: 'notes', label: t.riyadh.notes(f.num(Object.keys(r.notes).length)) },
          ]}
          colors={{ track: c.track, active: c.accent, activeInk: c.onAccent, ink: c.ink }}
        />
        <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
          <Icon name="search" size={20} color={c.muted} />
          <TextInput
            testID="riyadh-search"
            value={query}
            onChangeText={setQuery}
            placeholder={t.riyadh.search}
            placeholderTextColor={c.muted}
            accessibilityLabel={t.riyadh.search}
            returnKeyType="search"
            style={[styles.searchInput, { color: c.ink }]}
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t.more.close} onPress={() => setQuery('')} hitSlop={8}>
              <Icon name="close" size={18} color={c.muted} />
            </Pressable>
          ) : null}
        </View>
        {last && !query && tab === 'all' ? (
          <Pressable testID="riyadh-continue" accessibilityRole="button" onPress={() => onOpen(last.p)} style={[styles.continue, { backgroundColor: c.accentSoft }]}>
            <Icon name="bookmark" size={16} color={c.accent} />
            <Text testID={titleArabic ? 'riyadh-continue-arabic' : 'riyadh-continue'} style={[styles.continueText, { color: c.ink }]}>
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
        keyExtractor={(item, i) => (item.kind === 'hadith' ? `h${item.n}` : `${item.kind}${item.e.p}-${i}`)}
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
        initialNumToRender={14}
        ListEmptyComponent={empty ? <Text style={[styles.empty, { color: c.muted }]}>{empty}</Text> : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 10, gap: 10 },
  subtitle: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 20 },
  caveat: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 19, marginTop: -6 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH + 2, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, height: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 15, paddingVertical: 0 },
  continue: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 12 },
  continueText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 20, paddingVertical: 6 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1.5 },
  toolText: { fontFamily: FONTS.bold, fontSize: 13 },
  flash: { fontFamily: FONTS.semibold, fontSize: 13 },
  list: { paddingHorizontal: 16, paddingBottom: 16, gap: 8 },
  book: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24, paddingTop: 10, paddingBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 16, borderWidth: 1, paddingVertical: 6, paddingHorizontal: 6 },
  rowMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 24 },
  rowMeta: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18 },
  introDot: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  star: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  hit: { borderRadius: 16, borderWidth: 1, padding: 12, gap: 4, minHeight: MIN_TOUCH },
  hitNo: { fontFamily: FONTS.bold, fontSize: 12 },
  hitText: { fontFamily: FONTS.quran, fontSize: 17, lineHeight: 30, writingDirection: 'rtl' },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 40, paddingHorizontal: 24 },
});
