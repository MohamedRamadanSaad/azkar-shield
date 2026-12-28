/**
 * «الأحاديث»: موسوعة الأحاديث النبوية. The seven main topics as tiles, the
 * favourites, a search over every hadith (titles first) and «أكمل من حيث
 * توقفت» for the hadith opened last. The texts are the encyclopedia's own,
 * unchanged; its name and version are shown at the foot (its terms).
 *
 * Header as Hisn al-Muslim's design أ (Mohamed, 15 Dec): search and favourites
 * sit in the title row beside night mode, and the search box opens on demand.
 */
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { searchHadiths, type Hadith } from '../../domain/hadith';
import { useApp } from '../../state/AppState';
import { HadithRow, SourceNote, rootLook } from '../components/HadithBits';
import { ColorTile } from '../components/ColorTile';
import { useScreenSize } from '../useScreen';
import { Icon } from '../components/Icon';
import { Kept } from '../components/Kept';
import { Chevron } from '../components/Chevron';
import { TopBar } from '../components/TopBar';
import { hadithData } from '../hadithData';
import { NAWAWI } from '../../data/nawawi';
import { isCore, memoCounts } from '../../domain/nawawi';
import { memoColors } from '../components/MemoPill';
import { NAWAWI_TINT } from './NawawiScreen';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';
import { comma, listSep } from '../../i18n/format';
import { isRtl } from '../../domain/types';

/** At most `max` characters, cut after a whole word, with «…» when shortened. */
export function shortTitle(title: string, max = 45): string {
  if (title.length <= max) return title;
  const cut = title.slice(0, max + 1);
  const end = cut.lastIndexOf(' ');
  return `${(end > max / 2 ? cut.slice(0, end) : title.slice(0, max)).replace(/[،,.:;\s]+$/, '')}…`;
}

interface Props {
  onOpenCategory: (id: number) => void;
  /** Opens a hadith; `list` is what the reader steps through with previous and next. */
  onOpenHadith: (id: number, list: readonly number[]) => void;
  /** «الأربعون النووية», beside «القرآن الكريم وعلومه» (Mohamed, 14 Dec). */
  onOpenNawawi?: () => void;
}

export function HadithScreen({ onOpenCategory, onOpenHadith, onOpenNawawi }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c, lang, rtl } = useUi();
  // The topics as small tiles, all in view without scrolling (Mohamed, 15 Dec, design أ): four a row
  // in Arabic (three with large text). The other languages' titles are long, with long words
  // («Quranwissenschaften»), so two a row there, and one on a small phone with large text.
  const screen = useScreenSize();
  const big = screen.fontScale > 1.15;
  const cols = isRtl(lang) ? (big ? 3 : 4) : big && screen.width < 380 ? 1 : 2;
  const tileWidth = cols === 4 ? '22.9%' : cols === 3 ? '31%' : cols === 2 ? '48%' : '100%';
  const data = hadithData(lang);
  const tr = data.tr;
  const [tab, setTab] = useState<'topics' | 'fav'>('topics');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const favs = settings.hadithFavorites;
  const favList = useMemo(() => favs.map((id) => data.index.byId.get(id)).filter((h): h is Hadith => !!h), [favs, data]);
  const results = useMemo(() => (query.trim() ? searchHadiths(tab === 'fav' ? favList : data.hadiths, query, 200, tr?.hadiths) : null), [query, tab, favList, data, tr]);
  const last = settings.hadithLast ? data.index.byId.get(settings.hadithLast) : undefined;
  const version = t.hadith.version(data.meta.version, data.meta.updated);
  const trVersion = tr ? t.hadith.translationVersion(tr.version, tr.updated) : undefined;
  const nawawiCore = useMemo(() => NAWAWI.filter((e) => isCore(e) && data.index.byId.has(e.id)), [data]);
  const nawawiCount = nawawiCore.length;
  const nawawiDone = memoCounts(settings.nawawiMemo, nawawiCore).done;
  const trCount = useMemo(() => (tr ? data.hadiths.filter((h) => tr.hadiths[h.id]).length : 0), [tr, data]);

  // It scrolls with the topics or the favourites: in the fixed header, a long German or
  // Portuguese title at 130% text pushed it under the tab bar on a 320 phone.
  const lastTitle = last ? tr?.hadiths[last.id]?.title || last.title : '';
  const continueLabel = last ? t.hadith.continueAt(lastTitle) : '';
  const continueCard = last && !query ? (
    <Pressable
      testID="hadith-continue"
      accessibilityRole="button"
      accessibilityLabel={continueLabel}
      onPress={() => onOpenHadith(last.id, tab === 'fav' ? favList.map((h) => h.id) : [last.id])}
      style={[styles.continue, { backgroundColor: c.accentSoft }]}
    >
      <Icon name="bookmark" size={16} color={c.accent} />
      {/* A long hadith title is the start of its text: shortened at a word so the line stays slim (Mohamed, 15 Dec). */}
      <Text testID="hadith-continue-arabic" style={[styles.continueText, { color: c.ink }]}>
        {t.hadith.continueAt(shortTitle(lastTitle))}
      </Text>
      <Chevron direction={rtl ? 'left' : 'right'} color={c.muted} size={14} />
    </Pressable>
  ) : null;

  const list = (items: readonly Hadith[], testID: string, empty: string) => {
    const ids = items.map((h) => h.id);
    return (
      <FlatList
        testID={testID}
        data={items}
        keyExtractor={(h) => String(h.id)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        initialNumToRender={12}
        renderItem={({ item, index }) => (
          <Kept of={[item, index, items, favs.includes(item.id), c, t, onOpenHadith]} draw={() => (
          <HadithRow
            hadith={item}
            number={f.num(index + 1)}
            fav={favs.includes(item.id)}
            c={c}
            onPress={() => onOpenHadith(item.id, ids)}
            a11y={t.hadith.open(tr?.hadiths[item.id]?.title || item.title)}
            gradeA11y={t.hadith.gradeA11y(item.grade)}
            translated={tr?.hadiths[item.id]?.title || undefined}
          />
          )} />
        )}
        ListHeaderComponent={results ? <Text style={[styles.count, { color: c.muted }]}>{t.hadith.results(f.num(items.length))}</Text> : continueCard ?? undefined}
        ListEmptyComponent={<Text style={[styles.empty, { color: c.muted }]}>{empty}</Text>}
      />
    );
  };

  const showSearch = searching || !!query;
  const favOn = tab === 'fav';
  const controls = (
    <View style={styles.controls}>
      <Pressable
        testID="hadith-search-open"
        accessibilityRole="button"
        accessibilityLabel={t.hadith.search}
        accessibilityState={{ expanded: showSearch }}
        onPress={() => {
          if (showSearch) setQuery('');
          setSearching(!showSearch);
        }}
        style={[styles.ctl, { backgroundColor: showSearch ? c.accentSoft : c.card }]}
      >
        <Icon name={showSearch ? 'close' : 'search'} size={20} color={showSearch ? c.accent : c.muted} />
      </Pressable>
      <Pressable
        testID="hadith-tab-fav"
        accessibilityRole="button"
        accessibilityLabel={t.hadith.favorites(f.num(favList.length))}
        accessibilityState={{ selected: favOn }}
        onPress={() => setTab(favOn ? 'topics' : 'fav')}
        style={[styles.ctl, { backgroundColor: favOn ? c.accent : c.card }]}
      >
        <Icon name="star" size={20} color={favOn ? c.onAccent : c.accent} fill={favOn ? c.onAccent : 'none'} strokeWidth={1.9} />
      </Pressable>
    </View>
  );

  return (
    <View style={styles.root}>
      <TopBar
        title={favOn ? t.hadith.favorites(f.num(favList.length)) : t.tabs.hadith}
        tokens={c}
        darkA11y={c.mode === 'dark' ? t.topBar.light : t.topBar.dark}
        onToggleDark={() => updateSettings((x) => ({ ...x, appearance: x.appearance === 'dark' ? 'light' : 'dark' }))}
        extra={controls}
      />
      <View style={styles.head}>
        {showSearch ? (
        <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
          <Icon name="search" size={20} color={c.muted} />
          <TextInput
            testID="hadith-search"
            value={query}
            onChangeText={setQuery}
            autoFocus={searching && !query}
            placeholder={t.hadith.search}
            placeholderTextColor={c.muted}
            accessibilityLabel={t.hadith.search}
            returnKeyType="search"
            style={[styles.searchInput, { color: c.ink }]}
          />
        </View>
        ) : null}
      </View>

      {results ? (
        list(results, 'hadith-results', t.hadith.noResults)
      ) : tab === 'fav' ? (
        list(favList, 'hadith-favs', t.hadith.emptyFav)
      ) : (
        <ScrollView testID="hadith-topics" contentContainerStyle={styles.topics}>
          {/* The count line scrolls with the topics; it used to sit in the fixed header. */}
          <Text style={[styles.subtitle, { color: c.muted }]}>
            {tr ? `${t.hadith.subtitle(f.num(data.hadiths.length))}${listSep(lang)}${t.hadith.translatedCount(f.num(trCount))}` : t.hadith.subtitle(f.num(data.hadiths.length))}
          </Text>
          {continueCard}
          <View style={styles.grid}>
            {data.roots.map((r) => {
              const look = rootLook(r.id);
              const n = data.index.inCategory(r.id).length;
              const tile = (
                <Pressable
                  key={r.id}
                  testID={`hadith-root-${r.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={t.hadith.openCategory(r.title, f.num(n))}
                  onPress={() => onOpenCategory(r.id)}
                  style={[styles.tile, { width: tileWidth, backgroundColor: c.card, borderColor: c.line }]}
                >
                  <ColorTile icon={look.icon} color={look.tint} size={38} iconSize={23} />
                  <Text testID={`hadith-arabic-root-${r.id}`} style={[styles.tileTitle, { color: c.ink }]}>
                    {r.title}
                  </Text>
                  <Text style={[styles.tileCount, { color: c.muted }]}>{t.hadith.count(f.num(n))}</Text>
                </Pressable>
              );
              if (r.id !== 1 || !onOpenNawawi || !nawawiCount) return tile;
              return [
                tile,
                <Pressable
                  key="nawawi"
                  testID="hadith-nawawi"
                  accessibilityRole="button"
                  accessibilityLabel={`${t.nawawi.title}${comma(lang)}${nawawiDone ? t.nawawi.progress(f.num(nawawiDone), f.num(nawawiCount)) : t.nawawi.tileCount(f.num(nawawiCount))}`}
                  onPress={onOpenNawawi}
                  style={[styles.tile, { width: tileWidth, backgroundColor: c.card, borderColor: c.line }]}
                >
                  <ColorTile icon="scroll" color={NAWAWI_TINT} size={38} iconSize={23} />
                  <Text testID="hadith-nawawi-title" style={[styles.tileTitle, { color: c.ink }]}>
                    {t.nawawi.title}
                  </Text>
                  <Text testID="hadith-nawawi-count" style={[styles.tileCount, { color: nawawiDone ? memoColors('done', c).ink : c.muted }]}>
                    {nawawiDone ? t.nawawi.progress(f.num(nawawiDone), f.num(nawawiCount)) : t.nawawi.tileCount(f.num(nawawiCount))}
                  </Text>
                </Pressable>,
              ];
            })}
          </View>
          <SourceNote testID="hadith-source" c={c} source={t.hadith.source} version={version} translation={trVersion} terms={t.hadith.terms} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { paddingHorizontal: 16, paddingBottom: 6, gap: 8 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ctl: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  subtitle: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 20, marginBottom: 8 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, height: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 15, paddingVertical: 0 },
  continue: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 12, marginBottom: 10 },
  continueText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 19, paddingVertical: 4 },
  topics: { paddingHorizontal: 16, paddingBottom: 20, gap: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { borderRadius: 16, borderWidth: 1, paddingVertical: 10, paddingHorizontal: 4, gap: 5, alignItems: 'center', minHeight: 112 },
  tileTitle: { fontFamily: FONTS.bold, fontSize: 12.5, lineHeight: 19, textAlign: 'center' },
  tileCount: { fontFamily: FONTS.medium, fontSize: 10.5, lineHeight: 15, textAlign: 'center' },
  list: { paddingHorizontal: 16, paddingBottom: 16, gap: 8 },
  count: { fontFamily: FONTS.medium, fontSize: 12, marginBottom: 2 },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 40, paddingHorizontal: 24 },
});
