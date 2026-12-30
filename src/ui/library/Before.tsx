/**
 * A book before it is brought (Mohamed, 30 Dec: «لازم القارئ يتأكد إنه محتاجه»): its introduction and its index in the
 * source's own words, or pictures of those pages of its file; where neither is known, its first pages.
 */
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isRtl } from '../../domain/types';
import type { BookInfo, LibraryBook } from '../../domain/library';
import { BEFORE_TEXT } from '../../i18n/libraryBefore';
import { bookInfo } from '../../services/library';
import { Icon } from '../components/Icon';
import { FONTS, MIN_TOUCH, softCard } from '../theme';
import { useScreenSize } from '../useScreen';
import { useUi } from '../useUi';

const FEW = 12;
/** An introduction longer than this is folded at first. */
const LONG = 700;

/** null while it has not come; an empty one when there is none, or no network. */
export function useBookInfo(book: LibraryBook): BookInfo | null {
  const [info, setInfo] = useState<BookInfo | null>(null);
  useEffect(() => {
    let live = true;
    void bookInfo(book).then((x) => { if (live) setInfo(x); });
    return () => { live = false; };
  }, [book]);
  return info;
}

/** One page of the source's file, on white paper until it comes. The first asked for of a book may take some seconds. */
function Picture({ uri, width, shape, label }: { uri: string; width: number; shape: number; label: string }) {
  const { lang, tokens: c } = useUi();
  const [state, setState] = useState<'coming' | 'here' | 'lost'>('coming');
  const size = { width, height: Math.round(width * shape) };
  return (
    <View style={[styles.paper, size]}>
      {state === 'coming' ? <ActivityIndicator color={c.accent} style={styles.over} /> : null}
      {state === 'lost' ? <Text testID="print-lost" style={styles.lost}>{BEFORE_TEXT[lang].lost}</Text> : <Image source={{ uri }} accessibilityLabel={label} resizeMode="contain" onLoad={() => setState('here')} onError={() => setState('lost')} style={size} />}
    </View>
  );
}

function Pictures({ book, pages }: { book: LibraryBook; pages: readonly { page: number; uri: string }[] }) {
  const { lang, f, t, tokens: c } = useUi();
  const v = BEFORE_TEXT[lang];
  const { width } = useScreenSize();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<number | null>(null);
  const [tall, setTall] = useState(0);
  const big = useRef<FlatList<{ page: number; uri: string }>>(null);
  const small = Math.min(210, Math.round(width * 0.52));
  const label = (n: number) => v.page(f.num(n));
  return (
    <>
      <Text style={[styles.hint, { color: c.muted }]}>{v.asPrinted}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.prints}>
        {pages.map((p, i) => (
          <Pressable key={p.page} testID={`print-${p.page}`} accessibilityRole="button" accessibilityLabel={label(p.page)} onPress={() => setOpen(i)} style={({ pressed }) => pressed && styles.pressed}>
            <Picture uri={p.uri} width={small} shape={book.shape} label={label(p.page)} />
            <Text style={[styles.printNo, { color: c.muted }]}>{label(p.page)}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Modal visible={open !== null} transparent animationType="fade" onRequestClose={() => setOpen(null)} statusBarTranslucent navigationBarTranslucent>
        <View testID="prints-large" style={[styles.large, { paddingTop: insets.top, paddingBottom: insets.bottom, direction: isRtl(lang) ? 'rtl' : 'ltr' }]}>
          <Pressable testID="prints-close" accessibilityRole="button" accessibilityLabel={t.common.close} onPress={() => setOpen(null)} style={styles.close}><Icon name="close" size={24} color="#FFFFFF" /></Pressable>
          <View style={styles.grow} onLayout={(e) => setTall(e.nativeEvent.layout.height)}>
            {open !== null && tall ? (
              <FlatList
                ref={big}
                data={pages}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                initialScrollIndex={open}
                getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
                keyExtractor={(p) => String(p.page)}
                renderItem={({ item: p }) => (
                  <ScrollView style={{ width }} contentContainerStyle={[styles.one, { minHeight: tall }]} maximumZoomScale={3}>
                    <Picture uri={p.uri} width={width} shape={book.shape} label={label(p.page)} />
                    <Text style={styles.largeNo}>{label(p.page)}</Text>
                  </ScrollView>
                )}
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </>
  );
}

export function Before({ book, info, onPage }: { book: LibraryBook; info: BookInfo; onPage: (page: number) => void }) {
  const { lang, f, tokens: c } = useUi();
  const v = BEFORE_TEXT[lang];
  const [whole, setWhole] = useState(false);
  const [all, setAll] = useState(false);
  const { intro, index } = info;
  const card = [softCard(c, 18), styles.card];
  const side = { writingDirection: isRtl(book.lang ?? 'ar') ? 'rtl' : 'ltr' } as const;
  const more = (label: string, onPress: () => void, testID: string) => (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={[styles.more, { backgroundColor: c.accentSoft }]}><Text style={[styles.moreText, { color: c.accent }]}>{label}</Text></Pressable>
  );
  const head = (title: string) => <Text accessibilityRole="header" style={[styles.heading, { color: c.ink }]}>{title}</Text>;
  return (
    <>
      {intro ? (
        <>
          {head(v.intro)}
          <View testID="book-intro" style={card}>
            {intro.text ? (
              <>
                {(whole || intro.text.length <= LONG ? intro.text : `${intro.text.slice(0, LONG).replace(/\s+\S*$/, '')}…`).split('\n').map((p, i) => <Text key={i} testID="book-intro-arabic" style={[styles.words, side, { color: c.ink }]}>{p}</Text>)}
                {whole && intro.more ? <Text style={[styles.hint, { color: c.muted }]}>{v.onlyPart}</Text> : null}
                {intro.text.length > LONG ? more(whole ? v.less : v.whole, () => setWhole(!whole), 'intro-whole') : null}
              </>
            ) : <Pictures book={book} pages={intro.pages} />}
          </View>
        </>
      ) : null}
      {index.length || info.indexPages.length ? (
        <>
          {head(v.index)}
          <View testID="book-heads" style={card}>
            {index.length ? (
              <>
                {(all ? index : index.slice(0, FEW)).map((h, i) => (
                  <Pressable key={i} testID={`head-${i}`} disabled={!h.page} accessibilityRole={h.page ? 'button' : 'text'} onPress={() => onPage(h.page!)} style={({ pressed }) => [styles.line, { borderBottomColor: c.line, paddingStart: h.level * 16 }, pressed && styles.pressed]}>
                    <Text testID="head-title-arabic" style={[styles.lineText, side, h.level === 0 && styles.strong, { color: c.ink }]}>{h.title}</Text>
                    {h.page ? <Text style={[styles.pageNo, { color: c.muted }]}>{f.num(h.page)}</Text> : null}
                  </Pressable>
                ))}
                {!all && index.length > FEW ? more(v.allIndex(f.num(index.length)), () => setAll(true), 'index-all') : null}
              </>
            ) : <Pictures book={book} pages={info.indexPages} />}
          </View>
        </>
      ) : null}
      {info.firstPages.length ? (
        <>
          {head(v.first)}
          <View testID="book-first" style={card}><Pictures book={book} pages={info.firstPages} /></View>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  pressed: { opacity: 0.7 },
  heading: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 27, marginTop: 4 },
  card: { padding: 14, gap: 8 },
  words: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 28 },
  hint: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 21 },
  more: { minHeight: MIN_TOUCH, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 6, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  moreText: { fontFamily: FONTS.bold, fontSize: 14, lineHeight: 23, textAlign: 'center' },
  line: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth },
  lineText: { flex: 1, minWidth: 0, fontFamily: FONTS.regular, fontSize: 14.5, lineHeight: 24 },
  strong: { fontFamily: FONTS.semibold },
  pageNo: { fontFamily: FONTS.medium, fontSize: 12.5 },
  strip: { marginHorizontal: -14 },
  prints: { paddingHorizontal: 14, gap: 12 },
  printNo: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 20, textAlign: 'center', marginTop: 4 },
  paper: { backgroundColor: '#FFFFFF', borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  over: { position: 'absolute' },
  lost: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 22, color: '#12241D', textAlign: 'center', padding: 12 },
  large: { flex: 1, backgroundColor: 'rgba(8,16,12,0.96)' },
  close: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  one: { justifyContent: 'center' },
  largeNo: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 26, color: '#FFFFFF', textAlign: 'center' },
});
