/**
 * Searching the Quran by a word, anywhere (Mohamed, 4 Dec): under the index's search
 * box, and from a search button in the mushaf's header, which opens the sheet below.
 * Each hit shows the sura and ayah, two lines of the ayah in the Quran font, and its
 * page; pressing it opens the mushaf there with the ayah marked.
 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PAGE_STARTS } from '../../data/quranMeta';
import { isWordQuery, searchAyat, type AyahSearch } from '../../domain/quranSearch';
import { findSuras, toNumber } from '../../domain/suraFind';
import { pageOf } from '../../domain/wird';
import { useApp } from '../../state/AppState';
import { ARABIC_TEXT, suraName } from '../quranUi';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';
import { BottomSheet } from './BottomSheet';
import { FindKinds, type FindKind } from './FindKinds';
import { Icon } from './Icon';
import { isRtl } from '../../domain/types';

/** The colours the list needs, so it works on the app's tokens and on the mushaf's. */
export interface SearchColors {
  readonly bg: string;
  readonly card: string;
  readonly ink: string;
  readonly muted: string;
  readonly line: string;
  readonly accent: string;
  readonly onAccent: string;
  readonly chip: string;
}

/** The ayahs matching `query`, or nothing while the query is too short. */
export function useAyahSearch(query: string): { result: AyahSearch | null; busy: boolean } {
  const { quran } = useApp();
  const [result, setResult] = useState<AyahSearch | null>(null);
  const [busy, setBusy] = useState(false);
  const wants = isWordQuery(query);
  useEffect(() => {
    if (!wants) {
      setResult(null);
      setBusy(false);
      return;
    }
    let live = true;
    setBusy(true);
    searchAyat(quran, query)
      .then((r) => {
        if (live) setResult(r);
      })
      .catch(() => {
        if (live) setResult({ hits: [], more: 0 });
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, [query, wants, quran]);
  return { result: wants ? result : null, busy };
}

/** An ayah's first words, up to about 70 letters, cut at a word with « …» after it. */
export function opening(text: string, max = 70): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${space > 20 ? cut.slice(0, space) : cut} …`;
}

export function AyahHits({ query, c, onOpen, testID = 'ayah-search' }: { query: string; c: SearchColors; onOpen: (g: number) => void; testID?: string }) {
  const { t, lang, f } = useUi();
  const { result, busy } = useAyahSearch(query);
  if (!isWordQuery(query)) return null;
  if (!result) return busy ? <ActivityIndicator testID={`${testID}-busy`} color={c.accent} style={styles.busy} /> : null;
  if (result.hits.length === 0)
    return (
      <Text testID={`${testID}-none`} style={[styles.none, { color: c.muted }]}>
        {t.quran.noResults}
      </Text>
    );
  return (
    <View testID={`${testID}-hits`} style={styles.hits}>
      {result.hits.map((h) => (
        <Pressable key={h.g} testID={`${testID}-hit-${h.g}`} accessibilityRole="button" onPress={() => onOpen(h.g)} style={[styles.hit, { backgroundColor: c.card, borderColor: c.line }]}>
          <View style={styles.hitHead}>
            <Text style={[styles.hitTitle, { color: c.ink }]}>{t.quran.pick.ref(suraName(h.sura, lang), h.aya)}</Text>
            <Text style={[styles.chip, { backgroundColor: c.chip, color: c.ink }]}>{t.quran.pick.page(h.page)}</Text>
          </View>
          {/* The ayah's first words, cut between words (a line limit cut the marks off long ayahs). */}
          <Text style={[styles.hitText, ARABIC_TEXT, { color: c.ink }]}>{opening(h.text)}</Text>
        </Pressable>
      ))}
      {result.more > 0 ? <Text style={[styles.none, { color: c.muted }]}>{t.quran.searchMore(f.num(result.more))}</Text> : null}
    </View>
  );
}

interface SheetProps {
  readonly visible: boolean;
  readonly c: SearchColors;
  readonly onOpen: (g: number) => void;
  /** Open a page: a sura's first page, or a page number typed in. */
  readonly onPage: (page: number) => void;
  readonly onClose: () => void;
}

/**
 * The mushaf's search sheet: «سور / آيات / صفحة» beside the box (Mohamed, 15 Dec), so a sura's
 * name finds the sura, a word finds the ayahs, and a number goes to a page.
 */
export function QuranSearchSheet({ visible, c, onOpen, onPage, onClose }: SheetProps) {
  const { t, rtl, lang, f } = useUi();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<FindKind>('ayat');
  useEffect(() => {
    if (!visible) setQuery('');
  }, [visible]);
  const n = toNumber(query);
  const suras = kind === 'suras' && query.trim() ? findSuras(query) : [];
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} maxHeight="92%" testID="quran-search-sheet">
      <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>
        {t.quran.find.open}
      </Text>
      <View style={[styles.search, { backgroundColor: c.card, borderColor: query ? c.accent : c.line }]}>
        <Icon name="search" size={18} color={c.muted} />
        <TextInput
          testID="mushaf-search-input"
          value={query}
          onChangeText={setQuery}
          placeholder={t.quran.find.hints[kind]}
          placeholderTextColor={c.muted}
          accessibilityLabel={t.quran.find.hints[kind]}
          keyboardType={kind === 'page' ? 'number-pad' : 'default'}
          style={[styles.input, { color: c.ink }]}
          returnKeyType="search"
          autoFocus
        />
      </View>
      <FindKinds value={kind} onChange={setKind} testID="mushaf-find" colors={{ on: c.accent, onInk: c.onAccent, off: c.card, offInk: c.ink }} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {kind === 'ayat' ? <AyahHits query={query} c={c} onOpen={onOpen} testID="mushaf-search" /> : null}
        {kind === 'suras' && query.trim() ? (
          suras.length ? (
            <View style={styles.hits}>
              {suras.map((s) => (
                <Pressable key={s.n} testID={`mushaf-search-sura-${s.n}`} accessibilityRole="button" onPress={() => onPage(pageOf(s.start))} style={[styles.suraHit, { backgroundColor: c.card, borderColor: c.line }]}>
                  <Text numberOfLines={1} style={[styles.hitTitle, styles.grow, isRtl(lang) && ARABIC_TEXT, { color: c.ink }]}>
                    {`${f.num(s.n)}. ${isRtl(lang) ? t.quran.suraName(s.name) : s.tname}`}
                  </Text>
                  <Text style={[styles.chip, { backgroundColor: c.chip, color: c.ink }]}>{t.quran.pick.page(pageOf(s.start))}</Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <Text testID="mushaf-search-none" style={[styles.none, { color: c.muted }]}>{t.quran.noResults}</Text>
          )
        ) : null}
        {kind === 'page' && query.trim() ? (
          n !== null && n >= 1 && n <= PAGE_STARTS.length ? (
            <Pressable testID="mushaf-search-page" accessibilityRole="button" onPress={() => onPage(n)} style={[styles.goPage, { backgroundColor: c.accent }]}>
              <Text style={[styles.goText, { color: c.onAccent }]}>{t.quran.goToPage(n)}</Text>
            </Pressable>
          ) : (
            <Text testID="mushaf-search-none" style={[styles.none, { color: c.muted }]}>{t.quran.find.hints.page}</Text>
          )
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: FONTS.bold, fontSize: 18, paddingHorizontal: 4, marginBottom: 2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH + 4, borderRadius: RADIUS.control, borderWidth: 1.5, paddingHorizontal: 12 },
  input: { flex: 1, minWidth: 0, fontFamily: FONTS.regular, fontSize: 16, paddingVertical: 10 },
  scroll: { flexGrow: 0 },
  body: { paddingBottom: 24 },
  hits: { gap: 8, paddingTop: 4 },
  hit: { borderRadius: 18, borderWidth: 1, padding: 12, gap: 6 },
  hitHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  hitTitle: { fontFamily: FONTS.bold, fontSize: 15 },
  hitText: { fontFamily: FONTS.mushaf, fontSize: 19, lineHeight: 36 },
  chip: { fontFamily: FONTS.medium, fontSize: 12, paddingHorizontal: 9, paddingVertical: 3, borderRadius: RADIUS.pill, overflow: 'hidden' },
  none: { fontFamily: FONTS.regular, fontSize: 14, textAlign: 'center', paddingVertical: 12 },
  busy: { paddingVertical: 12 },
  grow: { flex: 1, minWidth: 0 },
  suraHit: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, minHeight: MIN_TOUCH + 8 },
  goPage: { borderRadius: RADIUS.control, minHeight: MIN_TOUCH + 4, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  goText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
