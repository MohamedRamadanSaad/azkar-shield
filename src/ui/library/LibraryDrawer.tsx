/** The open book's index from the side, as in رياض الصالحين (Mohamed, 29 Dec: «منيو فوق بتختصر شكل وتبويبات الكتاب»). */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { searchable } from '../../domain/hisn';
import { chapterOfPage, placeKey } from '../../domain/library';
import { useApp } from '../../state/AppState';
import { Icon } from '../components/Icon';
import { FONTS, MIN_TOUCH } from '../theme';
import { ChapterRow, placeOf } from './BookScreen';
import { useWords } from './LibraryScreens';
import { useLibrary } from './useLibrary';

export function LibraryDrawer({ visible, onClose, id, onRead }: { visible: boolean; onClose: () => void; id: number; onRead: (at: number) => void }) {
  const { settings } = useApp();
  const { t, w, f, tokens: c, rtl } = useWords();
  const { books } = useLibrary();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panel = Math.min(Math.round(width * 0.86), 380);
  const [query, setQuery] = useState('');
  const slide = useRef(new Animated.Value(0)).current;
  const list = useRef<FlatList<number>>(null);
  const book = books.find((b) => b.id === id);
  const lib = settings.library;
  const stopped = lib.at[id];
  const here = !book || stopped === undefined ? -1 : book.kind === 'pages' ? chapterOfPage(book, stopped) : stopped;
  useEffect(() => {
    if (!visible) return undefined;
    setQuery('');
    slide.setValue(0);
    Animated.timing(slide, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    // The open chapter is brought into view.
    const timer = here > 6 ? setTimeout(() => list.current?.scrollToIndex({ index: here, viewPosition: 0.3, animated: false }), 60) : undefined;
    return () => clearTimeout(timer);
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => {
    const q = searchable(query);
    return (book?.toc ?? []).flatMap((e, at) => (!q || searchable(e.t).includes(q) ? [at] : []));
  }, [book, query]);
  const close = () => Animated.timing(slide, { toValue: 0, duration: 160, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => onClose());
  if (!book) return null;
  const hidden = rtl ? panel : -panel;
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <View style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.dim, { opacity: slide }]}>
          <Pressable testID="library-drawer-backdrop" accessible={false} onPress={close} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <Animated.View testID="library-drawer" style={[styles.panel, { width: panel, backgroundColor: c.bg, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }, { transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [hidden, 0] }) }] }]}>
          <View style={styles.head}>
            <View style={styles.grow}>
              <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{w.index}</Text>
              <Text testID="library-drawer-book-arabic" style={[styles.sub, { color: c.muted }]}>{book.title}</Text>
            </View>
            <Pressable testID="library-drawer-close" accessibilityRole="button" accessibilityLabel={t.more.close} onPress={close} style={styles.close}>
              <Icon name="close" size={22} color={c.muted} />
            </Pressable>
          </View>
          {book.toc.length > 12 ? (
            <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
              <Icon name="search" size={18} color={c.muted} />
              <TextInput testID="library-drawer-search" value={query} onChangeText={setQuery} placeholder={w.indexSearch} placeholderTextColor={c.muted} accessibilityLabel={w.indexSearch} style={[styles.input, { color: c.ink }]} />
            </View>
          ) : null}
          <FlatList
            ref={list}
            data={rows}
            keyExtractor={(at) => String(at)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.list}
            initialNumToRender={24}
            onScrollToIndexFailed={({ averageItemLength, index }) => list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false })}
            renderItem={({ item: at }) => {
              const key = placeKey(id, at);
              return (
                <ChapterRow
                  book={book}
                  at={at}
                  num={f.num(at + 1)}
                  fav={lib.fav.includes(key)}
                  noted={!!lib.notes[key]}
                  here={at === here}
                  c={c}
                  onPress={() => {
                    onClose();
                    onRead(placeOf(book, at));
                  }}
                />
              );
            }}
          />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  grow: { flex: 1, minWidth: 0 },
  dim: { backgroundColor: 'rgba(8,16,40,0.55)' },
  panel: { height: '100%', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 16, elevation: 16 },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 16, paddingBottom: 8 },
  title: { fontFamily: FONTS.bold, fontSize: 21, lineHeight: 32 },
  sub: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
  close: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, marginBottom: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1 },
  input: { flex: 1, minWidth: 0, height: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 14, paddingVertical: 0 },
  list: { paddingHorizontal: 12, paddingBottom: 12 },
});
