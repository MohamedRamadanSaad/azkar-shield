/**
 * رياض الصالحين's side menu (Mohamed, 11 Dec 13:36: «side menu تتفتح وتتقفل، وفيها دروب
 * داون للكتب والأبواب»): it slides in from the reading side over any Riyad screen. Each
 * book opens and closes like a drop-down to show its chapters; the book of the open
 * chapter starts open, with that chapter marked. A search narrows it to chapters by
 * words or number. Choosing a chapter opens it and closes the menu.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { RIYADH_TOC } from '../../data/riyadhToc';
import { riyadhTitle } from '../../data/riyadhI18n';
import { bookIndexOf, searchTitles, type RiyadhBook, type RiyadhTocEntry } from '../../domain/riyadh';
import { useApp } from '../../state/AppState';
import { RIYADH_BOOKS, RIYADH_STAR, bookTitle } from '../screens/RiyadhScreen';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';
import { SECTION_COLORS } from './ColorTile';
import { Icon } from './Icon';
import { SideDrawer } from './SideDrawer';
import { isRtl } from '../../domain/types';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** The open chapter's page, marked and its book opened. */
  page?: number;
  /** The open book, when no chapter is open. */
  book?: number;
  onOpen: (page: number) => void;
}

type Row = { kind: 'book'; b: RiyadhBook; open: boolean } | { kind: 'chapter'; e: RiyadhTocEntry };

export function RiyadhDrawer({ visible, onClose, page, book, onOpen }: Props) {
  const { settings } = useApp();
  const { t, f, tokens: c, lang } = useUi();
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [query, setQuery] = useState('');
  const list = useRef<FlatList<Row>>(null);
  const currentBook = page !== undefined ? bookIndexOf(RIYADH_BOOKS, page) : book;

  // Each opening starts from the current place: its book open, the search empty.
  useEffect(() => {
    if (!visible) return;
    setOpen(new Set(currentBook !== undefined ? [currentBook] : []));
    setQuery('');
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (p: number) => {
    onClose();
    onOpen(p);
  };

  const titleOf = (e: RiyadhTocEntry) => riyadhTitle(e, lang);
  const rows = useMemo((): Row[] => {
    const q = query.trim();
    if (q) return searchTitles(RIYADH_TOC, q, titleOf).map((e): Row => ({ kind: 'chapter', e }));
    const out: Row[] = [];
    for (const b of RIYADH_BOOKS) {
      const isOpen = open.has(b.i);
      out.push({ kind: 'book', b, open: isOpen });
      if (isOpen) for (const e of b.items) out.push({ kind: 'chapter', e });
    }
    return out;
  }, [query, open, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  // The open chapter is brought into view once the menu opens.
  const target = page !== undefined && !query ? rows.findIndex((r) => r.kind === 'chapter' && r.e.p === page) : -1;
  useEffect(() => {
    if (!visible || target < 0) return;
    const id = setTimeout(() => list.current?.scrollToIndex({ index: target, viewPosition: 0.3, animated: false }), 60);
    return () => clearTimeout(id);
  }, [visible, target]);

  const toggle = (i: number) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  const renderItem = ({ item }: { item: Row }) => {
    if (item.kind === 'book') {
      const b = item.b;
      const title = bookTitle(b, t, lang);
      const arabic = !isRtl(lang) && /[؀-ۿ]/.test(title);
      const count = b.book === null ? t.riyadh.introMeta : t.riyadh.chapterCount(b.chapters, f.num(b.chapters));
      return (
        <Pressable
          testID={`drawer-book-${b.i}`}
          accessibilityRole="button"
          accessibilityLabel={title}
          accessibilityState={{ expanded: item.open }}
          onPress={() => toggle(b.i)}
          style={[styles.book, item.open && { backgroundColor: c.card, borderColor: c.line }]}
        >
          <View style={[styles.bookIcon, { backgroundColor: c.accentSoft }]}>
            <Icon name="riyadh" size={19} color={SECTION_COLORS.riyadh} />
          </View>
          <View style={styles.grow}>
            <Text testID={arabic ? `drawer-arabic-book-${b.i}` : undefined} style={[styles.bookTitle, { color: c.ink }]}>
              {title}
            </Text>
            <Text style={[styles.meta, { color: c.muted }]}>{count}</Text>
          </View>
          <Icon name={item.open ? 'up' : 'down'} size={18} color={c.muted} />
        </Pressable>
      );
    }
    const e = item.e;
    const here = e.p === page;
    const fav = settings.riyadh.favPages.includes(e.p);
    return (
      <Pressable
        testID={`drawer-ch-${e.p}`}
        accessibilityRole="button"
        accessibilityLabel={titleOf(e)}
        accessibilityState={{ selected: here }}
        onPress={() => choose(e.p)}
        style={[styles.chapter, query ? null : { borderColor: c.line }, query ? styles.flat : null, here && { backgroundColor: c.accent }]}
      >
        <View style={[styles.num, { backgroundColor: here ? 'rgba(255,255,255,0.18)' : c.accentSoft }]}>
          {e.n !== undefined ? (
            <Text style={[styles.numText, { color: here ? c.onAccent : c.accent }]}>{f.num(e.n)}</Text>
          ) : (
            <Icon name="riyadh" size={14} color={here ? c.onAccent : SECTION_COLORS.riyadh} />
          )}
        </View>
        <Text testID={isRtl(lang) ? `drawer-arabic-title-${e.p}` : `drawer-title-${e.p}`} style={[styles.chapterTitle, { color: here ? c.onAccent : c.ink }]}>
          {titleOf(e)}
        </Text>
        {fav ? <Icon name="star" size={16} color={here ? c.onAccent : RIYADH_STAR} fill={here ? c.onAccent : RIYADH_STAR} strokeWidth={1.6} /> : null}
      </Pressable>
    );
  };

  return (
    <SideDrawer visible={visible} onClose={onClose} testID="riyadh-drawer" tools="drawer" title={<Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{t.riyadh.index}</Text>}>
      <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
        <Icon name="search" size={18} color={c.muted} />
        <TextInput
          testID="drawer-search"
          value={query}
          onChangeText={setQuery}
          placeholder={t.riyadh.drawerSearch}
          placeholderTextColor={c.muted}
          accessibilityLabel={t.riyadh.drawerSearch}
          style={[styles.searchInput, { color: c.ink }]}
        />
      </View>
      <FlatList
        ref={list}
        testID="drawer-list"
        data={rows}
        keyExtractor={(r) => (r.kind === 'book' ? `b${r.b.i}` : `c${r.e.p}`)}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        initialNumToRender={30}
        onScrollToIndexFailed={({ averageItemLength, index }) => list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false })}
        ListEmptyComponent={<Text style={[styles.empty, { color: c.muted }]}>{t.riyadh.noResults}</Text>}
      />
    </SideDrawer>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: FONTS.bold, fontSize: 21 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, marginBottom: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1 },
  searchInput: { flex: 1, minWidth: 0, height: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 14, paddingVertical: 0 },
  list: { paddingHorizontal: 10, paddingBottom: 12, gap: 2 },
  book: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: 'transparent' },
  bookIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1, minWidth: 0 },
  bookTitle: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 23 },
  meta: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18 },
  chapter: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TOUCH, paddingHorizontal: 8, paddingVertical: 6, marginStart: 14, borderStartWidth: 2, borderRadius: 10 },
  flat: { marginStart: 0, borderStartWidth: 0 },
  num: { minWidth: 34, height: 26, paddingHorizontal: 4, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: FONTS.bold, fontSize: 12 },
  chapterTitle: { flex: 1, minWidth: 0, fontFamily: FONTS.medium, fontSize: 14, lineHeight: 22 },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 22, textAlign: 'center', marginTop: 24 },
});
