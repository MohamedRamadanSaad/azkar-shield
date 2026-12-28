/**
 * حصن المسلم: the book's chapters with a search over the titles and the adhkar,
 * the favourites, and «أكمل من حيث توقفت» for the chapter opened last. The star
 * by each chapter adds it to the favourites (kept in the settings).
 *
 * Design أ (Mohamed, 15 Dec: the chapters should take the screen): search and
 * favourites sit in the title row, the search box opens only when asked for,
 * the continue line is slim and the chapters are rows with dividers, not cards.
 */
import { DESIGN } from '../../domain/design';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { TopBar } from '../components/TopBar';
import { Chevron } from '../components/Chevron';
import { HISN } from '../../data/hisn';
import { hisnBook, hisnTitle } from '../../data/hisnI18n';
import { searchHisn, toggleFavorite, type HisnChapter } from '../../domain/hisn';
import { useApp } from '../../state/AppState';
import { HisnBadge } from '../components/HisnBadge';
import { Icon } from '../components/Icon';
import { Kept, LIST_WINDOW } from '../components/Kept';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

export const HISN_STAR = '#2F6FE0';

interface Props {
  onOpen: (id: number) => void;
  /** For the screen gallery: open with this search typed. */
  initialSearch?: string;
}

export function HisnScreen({ onOpen, initialSearch = '' }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c, rtl, lang } = useUi();
  const [tab, setTab] = useState<'all' | 'fav'>('all');
  const [query, setQuery] = useState(initialSearch);
  const [searching, setSearching] = useState(false);
  const favs = settings.hisnFavorites;
  const list = useMemo(() => {
    const base = tab === 'fav' ? favs.map((id) => HISN[id - 1]) : HISN;
    return searchHisn(base, query, hisnBook(lang));
  }, [tab, favs, query, lang]);
  const last = settings.hisnLast ? HISN[settings.hisnLast - 1] : null;
  const toggle = (id: number) => updateSettings((s) => ({ ...s, hisnFavorites: toggleFavorite(s.hisnFavorites, id) }));

  const row = ({ item }: { item: HisnChapter }) => {
    const fav = favs.includes(item.id);
    const title = hisnTitle(item, lang);
    return (
      <View style={[styles.row, { borderBottomColor: c.line }]}>
        <Pressable testID={`hisn-row-${item.id}`} accessibilityRole="button" accessibilityLabel={title} onPress={() => onOpen(item.id)} style={styles.rowMain}>
          <HisnBadge label={f.num(item.id)} size={34} fill={c.accentSoft} stroke={c.accent} ink={c.ink} />
          <Text testID={`hisn-arabic-title-${item.id}`} style={[styles.rowTitle, { color: c.ink }]}>
            {title}
          </Text>
        </Pressable>
        <Pressable
          testID={`hisn-star-${item.id}`}
          accessibilityRole="button"
          accessibilityLabel={fav ? t.hisn.favRemove(title) : t.hisn.favAdd(title)}
          accessibilityState={{ selected: fav }}
          onPress={() => toggle(item.id)}
          style={styles.star}
        >
          <Icon name="star" size={22} color={fav ? HISN_STAR : c.muted} fill={fav ? HISN_STAR : 'none'} strokeWidth={1.8} />
        </Pressable>
      </View>
    );
  };

  const showSearch = searching || !!query;
  const favOn = tab === 'fav';
  const controls = (
    <View style={styles.controls}>
      <Pressable
        testID="hisn-search-open"
        accessibilityRole="button"
        accessibilityLabel={t.hisn.search}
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
        testID="hisn-tab-fav"
        accessibilityRole="button"
        accessibilityLabel={t.hisn.favorites(f.num(favs.length))}
        accessibilityState={{ selected: favOn }}
        onPress={() => setTab(favOn ? 'all' : 'fav')}
        style={[styles.tile, { backgroundColor: favOn ? HISN_STAR : c.card }]}
      >
        <Icon name="star" size={20} color={favOn ? c.onAccent : HISN_STAR} fill={favOn ? c.onAccent : 'none'} strokeWidth={1.9} />
      </Pressable>
    </View>
  );

  return (
    <View style={styles.root}>
      <TopBar
        title={favOn ? t.hisn.favorites(f.num(favs.length)) : t.tabs.hisn}
        tokens={c}
        darkA11y={c.mode === 'dark' ? t.topBar.light : t.topBar.dark}
        onToggleDark={() => updateSettings((x) => ({ ...x, appearance: x.appearance === 'dark' ? 'light' : 'dark' }))}
        extra={controls}
      />
      <View style={styles.head}>
        {showSearch ? (
          <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
            <Icon name="search" size={18} color={c.muted} />
            <TextInput
              testID="hisn-search"
              value={query}
              onChangeText={setQuery}
              autoFocus={searching && !query}
              placeholder={t.hisn.search}
              placeholderTextColor={c.muted}
              accessibilityLabel={t.hisn.search}
              returnKeyType="search"
              style={[styles.searchInput, { color: c.ink }]}
            />
          </View>
        ) : null}
        {last && !query && !favOn ? (
          <Pressable testID="hisn-continue" accessibilityRole="button" onPress={() => onOpen(last.id)} style={[styles.continue, { backgroundColor: c.accentSoft }]}>
            <Icon name="bookmark" size={16} color={c.accent} />
            <Text testID="hisn-continue-arabic" style={[styles.continueText, { color: c.ink }]}>
              {t.hisn.continueAt(hisnTitle(last, lang))}
            </Text>
            <Chevron direction={rtl ? 'left' : 'right'} color={c.muted} size={14} />
          </Pressable>
        ) : null}
      </View>
      <FlatList
        testID="hisn-list"
        data={list}
        keyExtractor={(item) => String(item.id)}
        renderItem={(x) => <Kept of={[x.item, favs.includes(x.item.id), c, lang, onOpen]} draw={() => row(x)} />}
        windowSize={LIST_WINDOW}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        initialNumToRender={18}
        ListEmptyComponent={<Text style={[styles.empty, { color: c.muted }]}>{tab === 'fav' && !query ? t.hisn.emptyFav : t.hisn.noResults}</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { paddingHorizontal: 16, paddingBottom: 6, gap: 8 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tile: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, height: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 15, paddingVertical: 0 },
  continue: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 12 },
  continueText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 19, paddingVertical: 4 },
  list: { paddingHorizontal: 16, paddingBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 2 },
  rowMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TOUCH },
  rowTitle: { flex: 1, fontFamily: DESIGN.quranTitles ? FONTS.quranBold : FONTS.semibold, fontSize: DESIGN.quranTitles ? 17.5 : 15, lineHeight: 24 },
  star: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 40, paddingHorizontal: 24 },
});
