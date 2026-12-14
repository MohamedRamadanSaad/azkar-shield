/**
 * «الأحاديث»: موسوعة الأحاديث النبوية. The seven main topics as tiles, the
 * favourites, a search over every hadith (titles first) and «أكمل من حيث
 * توقفت» for the hadith opened last. The texts are the encyclopedia's own,
 * unchanged; its name and version are shown at the foot (its terms).
 */
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { searchHadiths, type Hadith } from '../../domain/hadith';
import { useApp } from '../../state/AppState';
import { HadithRow, SourceNote, rootLook } from '../components/HadithBits';
import { ColorTile } from '../components/ColorTile';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { hadithData } from '../hadithData';
import { NAWAWI } from '../../data/nawawi';
import { isCore, memoCounts } from '../../domain/nawawi';
import { memoColors } from '../components/MemoPill';
import { NAWAWI_TINT } from './NawawiScreen';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

interface Props {
  onOpenCategory: (id: number) => void;
  /** Opens a hadith; `list` is what the reader steps through with previous and next. */
  onOpenHadith: (id: number, list: readonly number[]) => void;
  /** «الأربعون النووية», beside «القرآن الكريم وعلومه» (Mohamed, 14 Dec). */
  onOpenNawawi?: () => void;
}

export function HadithScreen({ onOpenCategory, onOpenHadith, onOpenNawawi }: Props) {
  const { settings } = useApp();
  const { t, f, tokens: c, lang } = useUi();
  const data = hadithData(lang);
  const tr = data.tr;
  const [tab, setTab] = useState<'topics' | 'fav'>('topics');
  const [query, setQuery] = useState('');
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
  const continueCard = last && !query ? (
    <Pressable
      testID="hadith-continue"
      accessibilityRole="button"
      onPress={() => onOpenHadith(last.id, tab === 'fav' ? favList.map((h) => h.id) : [last.id])}
      style={[styles.continue, { backgroundColor: c.accentSoft }]}
    >
      <Icon name="bookmark" size={16} color={c.accent} />
      <Text testID="hadith-continue-arabic" style={[styles.continueText, { color: c.ink }]}>
        {t.hadith.continueAt(tr?.hadiths[last.id]?.title || last.title)}
      </Text>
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
        )}
        ListHeaderComponent={results ? <Text style={[styles.count, { color: c.muted }]}>{t.hadith.results(f.num(items.length))}</Text> : continueCard ?? undefined}
        ListEmptyComponent={<Text style={[styles.empty, { color: c.muted }]}>{empty}</Text>}
      />
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={[styles.subtitle, { color: c.muted }]}>
          {tr ? `${t.hadith.subtitle(f.num(data.hadiths.length))} · ${t.hadith.translatedCount(f.num(trCount))}` : t.hadith.subtitle(f.num(data.hadiths.length))}
        </Text>
        <Segmented
          testID="hadith-tab"
          fill
          label={t.hadith.listA11y}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'topics', label: t.hadith.categories },
            { value: 'fav', label: t.hadith.favorites(f.num(favList.length)) },
          ]}
          colors={{ track: c.track, active: c.accent, activeInk: c.onAccent, ink: c.ink }}
        />
        <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
          <Icon name="search" size={20} color={c.muted} />
          <TextInput
            testID="hadith-search"
            value={query}
            onChangeText={setQuery}
            placeholder={t.hadith.search}
            placeholderTextColor={c.muted}
            accessibilityLabel={t.hadith.search}
            returnKeyType="search"
            style={[styles.searchInput, { color: c.ink }]}
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t.more.close} onPress={() => setQuery('')} hitSlop={8}>
              <Icon name="close" size={18} color={c.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {results ? (
        list(results, 'hadith-results', t.hadith.noResults)
      ) : tab === 'fav' ? (
        list(favList, 'hadith-favs', t.hadith.emptyFav)
      ) : (
        <ScrollView testID="hadith-topics" contentContainerStyle={styles.topics}>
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
                  style={[styles.tile, { backgroundColor: c.card, borderColor: c.line }]}
                >
                  <ColorTile icon={look.icon} color={look.tint} size={48} iconSize={30} />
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
                  accessibilityLabel={`${t.nawawi.title}${lang === 'ar' ? '، ' : ', '}${nawawiDone ? t.nawawi.progress(f.num(nawawiDone), f.num(nawawiCount)) : t.nawawi.tileCount(f.num(nawawiCount))}`}
                  onPress={onOpenNawawi}
                  style={[styles.tile, { backgroundColor: c.card, borderColor: c.line }]}
                >
                  <ColorTile icon="scroll" color={NAWAWI_TINT} size={48} iconSize={30} />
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
  head: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 10, gap: 10 },
  subtitle: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 20 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH + 2, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, height: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 15, paddingVertical: 0 },
  continue: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, marginBottom: 12 },
  continueText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 20, paddingVertical: 6 },
  topics: { paddingHorizontal: 16, paddingBottom: 20, gap: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '45%', minWidth: 140, borderRadius: 18, borderWidth: 1, padding: 14, gap: 8, minHeight: 128 },
  tileTitle: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24 },
  tileCount: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 18 },
  list: { paddingHorizontal: 16, paddingBottom: 16, gap: 8 },
  count: { fontFamily: FONTS.medium, fontSize: 12, marginBottom: 2 },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 40, paddingHorizontal: 24 },
});
