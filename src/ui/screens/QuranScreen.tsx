/**
 * «القرآن الكريم»: the index of the mushaf. Continue from the last page, find a
 * sura by name or number or go to a page number, and browse suras, the 30 ajza
 * and the marked ayahs. Everything opens the shared MushafScreen.
 */
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { JUZ_STARTS, PAGE_STARTS, SURAS } from '../../data/quranMeta';
import { pageOf, refOf } from '../../domain/wird';
import { useApp } from '../../state/AppState';
import { Icon } from '../components/Icon';
import { ARABIC_TEXT, suraName } from '../quranUi';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';

type Tab = 'suras' | 'juz' | 'marks';

interface Props {
  /** Open the mushaf at a page, or at an ayah. */
  readonly onOpen: (target: { page?: number; at?: number }) => void;
}

/** Western and Arabic-Indic digits to a number. */
const toNumber = (s: string) => {
  const w = s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).trim();
  return /^\d+$/.test(w) ? Number(w) : null;
};
/** Arabic without marks, hamza forms folded and the article dropped, for matching. */
const fold = (s: string) =>
  s
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/^ال/, '')
    .toLowerCase()
    .replace(/^al[- ]?/, '')
    .replace(/[^a-z؀-ۿ]/g, '');

export function QuranScreen({ onOpen }: Props) {
  const { settings } = useApp();
  const { t, tokens: c, lang, f } = useUi();
  const [tab, setTab] = useState<Tab>('suras');
  const [query, setQuery] = useState('');
  const last = settings.quran.page;
  const lastRef = refOf(PAGE_STARTS[last - 1]);

  const n = toNumber(query);
  const suras = useMemo(() => {
    const all = SURAS.map((s, i) => ({ ...s, n: i + 1 }));
    if (!query.trim()) return all;
    if (n !== null) return all.filter((s) => s.n === n);
    const k = fold(query);
    return all.filter((s) => fold(s.name).includes(k) || fold(s.tname).includes(k));
  }, [query, n]);

  const marks = useMemo(() => [...settings.quranMarks].sort((a, b) => a - b), [settings.quranMarks]);

  const tabs: { key: Tab; label: string }[] = [
    { key: 'suras', label: t.quran.tabSuras },
    { key: 'juz', label: t.quran.tabJuz },
    { key: 'marks', label: t.quran.tabMarks },
  ];

  const header = (
    <View style={styles.headWrap}>
      <Pressable testID="quran-continue" accessibilityRole="button" onPress={() => onOpen({ page: last })} style={[styles.continue, { backgroundColor: '#1E6B45' }]}>
        <View style={styles.flex}>
          <Text style={styles.contTitle}>{t.quran.continue}</Text>
          <Text numberOfLines={1} style={styles.contSub}>
            {t.quran.continueAt(suraName(lastRef.sura, lang), lastRef.aya)}
          </Text>
          <Text style={styles.contSub}>{t.quran.pageOf(last)}</Text>
        </View>
        <Icon name="quran" size={30} color="#F4E3A6" />
      </Pressable>

      <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
        <Icon name="search" size={18} color={c.muted} />
        <TextInput
          testID="quran-search"
          value={query}
          onChangeText={setQuery}
          placeholder={t.quran.search}
          placeholderTextColor={c.muted}
          style={[styles.input, { color: c.ink }]}
        />
      </View>
      {n !== null && n >= 1 && n <= PAGE_STARTS.length ? (
        <Pressable testID="quran-go-page" accessibilityRole="button" onPress={() => onOpen({ page: n })} style={[styles.goPage, { borderColor: c.accent }]}>
          <Text style={[styles.goText, { color: c.accent }]}>{t.quran.goToPage(n)}</Text>
        </Pressable>
      ) : null}

      <View style={[styles.tabs, { backgroundColor: c.card }]}>
        {tabs.map((x) => {
          const on = x.key === tab;
          return (
            <Pressable key={x.key} testID={`quran-tab-${x.key}`} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setTab(x.key)} style={[styles.tab, on && { backgroundColor: c.accent }]}>
              <Text style={[styles.tabText, { color: on ? c.onAccent : c.ink }]}>{x.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const row = (key: string, testID: string, num: number, title: string, sub: string, onPress: () => void, titleArabic = false) => (
    <Pressable key={key} testID={testID} accessibilityRole="button" onPress={onPress} style={[styles.row, { backgroundColor: c.card, borderColor: c.line }]}>
      <View style={[styles.num, { backgroundColor: c.accentSoft }]}>
        <Text style={[styles.numText, { color: c.accent }]}>{f.num(num)}</Text>
      </View>
      <View style={styles.flex}>
        <Text numberOfLines={1} style={[styles.rowTitle, titleArabic && ARABIC_TEXT, { color: c.ink }]}>
          {title}
        </Text>
        <Text numberOfLines={2} style={[styles.rowSub, { color: c.muted }]}>
          {sub}
        </Text>
      </View>
    </Pressable>
  );

  if (tab === 'suras')
    return (
      <FlatList
        testID="quran-index"
        data={suras}
        keyExtractor={(s) => String(s.n)}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}
        ListEmptyComponent={n === null ? <Text style={[styles.empty, { color: c.muted }]}>{t.quran.noResults}</Text> : undefined}
        renderItem={({ item: s }) =>
          row(`s${s.n}`, `quran-sura-${s.n}`, s.n, lang === 'ar' ? t.quran.suraName(s.name) : s.tname, `${t.quran.ayatCount(s.ayas)}، ${t.quran.pageOf(pageOf(s.start))}`, () => onOpen({ at: s.start }))
        }
      />
    );
  if (tab === 'juz')
    return (
      <FlatList
        testID="quran-index"
        data={JUZ_STARTS.map((g, i) => ({ g, n: i + 1 }))}
        keyExtractor={(j) => String(j.n)}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}
        renderItem={({ item: j }) => {
          const r = refOf(j.g);
          return row(`j${j.n}`, `quran-juz-${j.n}`, j.n, t.quran.juzName(j.n), `${t.quran.juzFrom(suraName(r.sura, lang), r.aya)}، ${t.quran.pageOf(pageOf(j.g))}`, () => onOpen({ at: j.g }));
        }}
      />
    );
  return (
    <FlatList
      testID="quran-index"
      data={marks}
      keyExtractor={String}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.body}
      ListEmptyComponent={<Text style={[styles.empty, { color: c.muted }]}>{t.wird.list.emptyMarks}</Text>}
      renderItem={({ item: g }) => {
        const r = refOf(g);
        return row(`m${g}`, `quran-mark-${g}`, r.aya, t.wird.sheet.title(suraName(r.sura, lang), r.aya), t.quran.pageOf(pageOf(g)), () => onOpen({ at: g }));
      }}
    />
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 32, gap: 8 },
  headWrap: { gap: 10, paddingBottom: 4 },
  flex: { flex: 1, gap: 2 },
  continue: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, padding: 16 },
  contTitle: { fontFamily: FONTS.bold, fontSize: 17, color: '#FFFFFF' },
  contSub: { fontFamily: FONTS.regular, fontSize: 13, color: '#DCEBDD' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: RADIUS.control, paddingHorizontal: 12, minHeight: MIN_TOUCH + 2 },
  input: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 15, paddingVertical: 8 },
  goPage: { borderWidth: 1.5, borderRadius: RADIUS.control, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  goText: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  tabs: { flexDirection: 'row', borderRadius: RADIUS.control, padding: 3, gap: 3 },
  tab: { flex: 1, minHeight: MIN_TOUCH, borderRadius: RADIUS.control - 2, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: FONTS.semibold, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, minHeight: 60 },
  num: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: FONTS.bold, fontSize: 14 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 15.5 },
  rowSub: { fontFamily: FONTS.regular, fontSize: 12.5 },
  empty: { fontFamily: FONTS.regular, fontSize: 13.5, textAlign: 'center', paddingVertical: 24 },
});
