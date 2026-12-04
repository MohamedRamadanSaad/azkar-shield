/**
 * حصن المسلم: the book's chapters with «الكل / المفضلة», a search over the
 * titles and the adhkar, and «أكمل من حيث توقفت» for the chapter opened last.
 * The star by each chapter adds it to the favourites (kept in the settings).
 */
import { DESIGN } from '../../domain/design';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { HISN } from '../../data/hisn';
import { searchHisn, toggleFavorite, type HisnChapter } from '../../domain/hisn';
import { useApp } from '../../state/AppState';
import { HisnBadge } from '../components/HisnBadge';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

export const HISN_STAR = '#2F6FE0';

interface Props {
  onOpen: (id: number) => void;
}

export function HisnScreen({ onOpen }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c } = useUi();
  const [tab, setTab] = useState<'all' | 'fav'>('all');
  const [query, setQuery] = useState('');
  const favs = settings.hisnFavorites;
  const list = useMemo(() => {
    const base = tab === 'fav' ? favs.map((id) => HISN[id - 1]) : HISN;
    return searchHisn(base, query);
  }, [tab, favs, query]);
  const last = settings.hisnLast ? HISN[settings.hisnLast - 1] : null;
  const toggle = (id: number) => updateSettings((s) => ({ ...s, hisnFavorites: toggleFavorite(s.hisnFavorites, id) }));

  const row = ({ item }: { item: HisnChapter }) => {
    const fav = favs.includes(item.id);
    return (
      <View style={[styles.row, { backgroundColor: c.card, borderColor: c.line }]}>
        <Pressable testID={`hisn-row-${item.id}`} accessibilityRole="button" accessibilityLabel={item.title} onPress={() => onOpen(item.id)} style={styles.rowMain}>
          <HisnBadge label={f.num(item.id)} fill={c.accentSoft} stroke={c.accent} ink={c.ink} />
          <Text testID={`hisn-arabic-title-${item.id}`} style={[styles.rowTitle, { color: c.ink }]}>
            {item.title}
          </Text>
        </Pressable>
        <Pressable
          testID={`hisn-star-${item.id}`}
          accessibilityRole="button"
          accessibilityLabel={fav ? t.hisn.favRemove(item.title) : t.hisn.favAdd(item.title)}
          accessibilityState={{ selected: fav }}
          onPress={() => toggle(item.id)}
          style={styles.star}
        >
          <Icon name="star" size={24} color={fav ? HISN_STAR : c.muted} fill={fav ? HISN_STAR : 'none'} strokeWidth={1.8} />
        </Pressable>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={[styles.subtitle, { color: c.muted }]}>{t.hisn.subtitle(f.num(HISN.length))}</Text>
        <Segmented
          testID="hisn-tab"
          fill
          label={t.hisn.listA11y}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: t.hisn.all },
            { value: 'fav', label: t.hisn.favorites(f.num(favs.length)) },
          ]}
          colors={{ track: c.track, active: c.accent, activeInk: c.onAccent, ink: c.ink }}
        />
        <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
          <Icon name="search" size={20} color={c.muted} />
          <TextInput
            testID="hisn-search"
            value={query}
            onChangeText={setQuery}
            placeholder={t.hisn.search}
            placeholderTextColor={c.muted}
            accessibilityLabel={t.hisn.search}
            returnKeyType="search"
            style={[styles.searchInput, { color: c.ink }]}
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t.more.close} onPress={() => setQuery('')} hitSlop={8}>
              <Icon name="close" size={18} color={c.muted} />
            </Pressable>
          ) : null}
        </View>
        {last && !query ? (
          <Pressable testID="hisn-continue" accessibilityRole="button" onPress={() => onOpen(last.id)} style={[styles.continue, { backgroundColor: c.accentSoft }]}>
            <Icon name="bookmark" size={16} color={c.accent} />
            <Text testID="hisn-continue-arabic" style={[styles.continueText, { color: c.ink }]}>
              {t.hisn.continueAt(last.title)}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <FlatList
        testID="hisn-list"
        data={list}
        keyExtractor={(item) => String(item.id)}
        renderItem={row}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        initialNumToRender={14}
        ListEmptyComponent={<Text style={[styles.empty, { color: c.muted }]}>{tab === 'fav' && !query ? t.hisn.emptyFav : t.hisn.noResults}</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 10, gap: 10 },
  subtitle: { fontFamily: FONTS.medium, fontSize: 13 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH + 2, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, height: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 15, paddingVertical: 0 },
  continue: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 12 },
  continueText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 20, paddingVertical: 6 },
  list: { paddingHorizontal: 16, paddingBottom: 16, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 16, borderWidth: 1, paddingVertical: 6, paddingHorizontal: 6 },
  rowMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  rowTitle: { flex: 1, fontFamily: DESIGN.quranTitles ? FONTS.quranBold : FONTS.semibold, fontSize: DESIGN.quranTitles ? 17.5 : 15, lineHeight: 24 },
  star: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 40, paddingHorizontal: 24 },
});
