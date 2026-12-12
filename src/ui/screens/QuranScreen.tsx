/**
 * «القرآن الكريم»: the index of the mushaf. Continue from the last page, find a
 * sura by name or number or go to a page number, and browse suras, the 30 ajza
 * and the marked ayahs. Everything opens the shared MushafScreen.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { JUZ_STARTS, PAGE_STARTS, SURAS } from '../../data/quranMeta';
import { DESIGN } from '../../domain/design';
import { sessionOf } from '../../domain/recitations';
import { pageOf, refOf } from '../../domain/wird';
import { useApp } from '../../state/AppState';
import { AyahPickSheet } from '../components/AyahPickSheet';
import { BottomSheet } from '../components/BottomSheet';
import { MushafCoverIcon } from '../components/ColorIcons';
import { Icon } from '../components/Icon';
import { AyahHits } from '../components/QuranSearch';
import { StarNumber } from '../components/StarNumber';
import { ARABIC_TEXT, suraName } from '../quranUi';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';

type Tab = 'suras' | 'juz' | 'marks' | 'recs';

interface Props {
  /** Open the mushaf at a page or an ayah, or play a saved recitation there. */
  readonly onOpen: (target: { page?: number; at?: number; mark?: boolean; recite?: { id: string; fromStart?: boolean } }) => void;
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
  const { settings, updateSettings } = useApp();
  const { t, tokens: c, lang, f, rtl } = useUi();
  const [tab, setTab] = useState<Tab>('suras');
  const [historyOpen, setHistoryOpen] = useState(false);
  const history = settings.quran.history;
  const [query, setQuery] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);
  /** The sura whose «اختيار آية محددة» dialog is open (0-based). */
  const [picking, setPicking] = useState<number | null>(null);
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

  // Back from the mushaf, the list opens at the sura being read, a third down the screen (Mohamed, 12 Dec).
  const list = useRef<FlatList<(typeof suras)[number]>>(null);
  const readingSura = lastRef.sura;
  const scrolled = useRef(false);
  useEffect(() => {
    if (tab !== 'suras' || query.trim() || scrolled.current || readingSura <= 2) return;
    scrolled.current = true;
    const timer = setTimeout(() => list.current?.scrollToIndex({ index: readingSura - 1, viewPosition: 0.3, animated: false }), 0);
    return () => clearTimeout(timer);
  }, [tab, query, readingSura]);

  const marks = useMemo(() => [...settings.quranMarks].sort((a, b) => a - b), [settings.quranMarks]);

  const tabs: { key: Tab; label: string }[] = [
    { key: 'suras', label: t.quran.tabSuras },
    { key: 'juz', label: t.quran.tabJuz },
    { key: 'marks', label: t.quran.tabMarks },
    { key: 'recs', label: t.quran.tabRecitations },
  ];

  // «اليوم» / «أمس» / the date, for the readings list.
  const dayLabel = (d: Date) => {
    const now = new Date();
    const dayStart = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((dayStart(now) - dayStart(d)) / 86400000);
    return diff === 0 ? t.quran.historyToday : diff === 1 ? t.quran.historyYesterday : f.gregorian(d);
  };
  const header = (
    <View style={styles.headWrap}>
      {/* Two plain buttons (Mohamed, 5 Dec: the old banner read as an advert): «أكمل القراءة»
          filled, with a chevron and «اضغط للمتابعة»; «القراءات السابقة» outlined beside it. */}
      <View style={styles.headRow}>
        <Pressable
          testID="quran-continue"
          accessibilityRole="button"
          accessibilityLabel={`${t.quran.continue}${t.common.comma}${t.quran.continueAt(suraName(lastRef.sura, lang), lastRef.aya)}`}
          onPress={() => onOpen({ page: last })}
          style={({ pressed }) => [styles.continue, { backgroundColor: c.accent, borderColor: DESIGN.gold, opacity: pressed ? 0.85 : 1 }]}
        >
          <MushafCoverIcon size={46} />
          <View style={styles.flex}>
            <Text style={[styles.contTitle, { color: c.onAccent }]}>{t.quran.continue}</Text>
            <Text numberOfLines={2} style={[styles.contSub, { color: c.onAccent }]}>
              {`${t.quran.continueAt(suraName(lastRef.sura, lang), lastRef.aya)}${t.common.comma}${t.quran.pageOf(last)}`}
            </Text>
            <Text numberOfLines={2} style={[styles.contTap, { color: c.onAccent }]}>{t.quran.continueTap}</Text>
          </View>
          <View style={[styles.contGo, { backgroundColor: c.onAccent }]}>
            <Icon name={rtl ? 'chevronLeft' : 'chevronRight'} size={20} color={c.accent} strokeWidth={2.6} />
          </View>
        </Pressable>
        <Pressable
          testID="quran-history"
          accessibilityRole="button"
          accessibilityLabel={t.quran.history}
          onPress={() => setHistoryOpen(true)}
          style={({ pressed }) => [styles.historyBtn, { borderColor: c.accent, backgroundColor: pressed ? c.chip : c.card }]}
        >
          <Icon name="clock" size={22} color={c.accent} strokeWidth={2.1} />
          <Text numberOfLines={1} style={[styles.historyText, styles.flex, { color: c.accent }]}>{t.quran.history}</Text>
          {history.length ? (
            <View style={[styles.historyBadge, { backgroundColor: c.accent }]}>
              <Text style={[styles.historyBadgeText, { color: c.onAccent }]}>{f.num(history.length)}</Text>
            </View>
          ) : null}
          <Icon name={rtl ? 'chevronLeft' : 'chevronRight'} size={18} color={c.accent} strokeWidth={2.2} />
        </Pressable>
      </View>

      <BottomSheet visible={historyOpen} onClose={() => setHistoryOpen(false)} background={c.card} rtl={rtl} testID="quran-history-sheet">
        <View style={styles.sheetHead}>
          <View style={styles.flex}>
            <Text accessibilityRole="header" style={[styles.sheetTitle, { color: c.ink }]}>{t.quran.history}</Text>
            <Text style={[styles.histWhen, { color: c.muted }]}>{t.quran.historyHint}</Text>
          </View>
          <Pressable testID="quran-history-close" accessibilityRole="button" onPress={() => setHistoryOpen(false)} style={styles.histClear}>
            <Text style={[styles.histClearText, { color: c.accent }]}>{t.common.close}</Text>
          </Pressable>
        </View>
        {history.length === 0 ? (
          <Text testID="quran-history-empty" style={[styles.histEmpty, { color: c.muted }]}>{t.quran.historyEmpty}</Text>
        ) : (
          <FlatList
            data={history}
            keyExtractor={(h) => String(h.at)}
            style={styles.histList}
            renderItem={({ item: h, index }) => {
              const r = refOf(h.g);
              const d = new Date(h.at);
              return (
                <Pressable
                  testID={`quran-history-${index}`}
                  accessibilityRole="button"
                  onPress={() => {
                    setHistoryOpen(false);
                    onOpen({ at: h.g });
                  }}
                  style={[styles.histRow, { borderBottomColor: c.line }]}
                >
                  <StarNumber text={f.num(pageOf(h.g))} size={40} color={c.accent} fill={c.accentSoft} gold={DESIGN.gold} />
                  <View style={styles.flex}>
                    <Text numberOfLines={1} style={[styles.rowTitle, { color: c.ink }]}>{t.wird.sheet.title(suraName(r.sura, lang), r.aya)}</Text>
                    <Text numberOfLines={1} style={[styles.histWhen, { color: c.muted }]}>{`${dayLabel(d)}${t.common.comma}${f.clock(d)}`}</Text>
                  </View>
                  <Icon name={rtl ? 'chevronLeft' : 'chevronRight'} size={18} color={c.muted} />
                </Pressable>
              );
            }}
          />
        )}
        {history.length ? (
          <Pressable testID="quran-history-clear" accessibilityRole="button" onPress={() => updateSettings((s) => ({ ...s, quran: { ...s.quran, history: [] } }))} style={styles.histClear}>
            <Text style={[styles.histClearText, { color: c.muted }]}>{t.quran.historyClear}</Text>
          </Pressable>
        ) : null}
      </BottomSheet>

      <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
        <Icon name="search" size={18} color={c.muted} />
        <TextInput testID="quran-search" value={query} onChangeText={setQuery} placeholder={t.quran.search} placeholderTextColor={c.muted} style={[styles.input, { color: c.ink }]} />
      </View>
      {n !== null && n >= 1 && n <= PAGE_STARTS.length ? (
        <Pressable testID="quran-go-page" accessibilityRole="button" onPress={() => onOpen({ page: n })} style={[styles.goPage, { borderColor: c.accent }]}>
          <Text style={[styles.goText, { color: c.accent }]}>{t.quran.goToPage(n)}</Text>
        </Pressable>
      ) : null}
      {tab === 'suras' ? <AyahHits query={query} c={{ bg: c.bg, card: c.card, ink: c.ink, muted: c.muted, line: c.line, accent: c.accent, onAccent: c.onAccent, chip: c.accentSoft }} onOpen={(g) => onOpen({ at: g, mark: true })} /> : null}

      <View style={[styles.tabs, { backgroundColor: c.card }]}>
        {tabs.map((x) => {
          const on = x.key === tab;
          return (
            <Pressable
              key={x.key}
              testID={`quran-tab-${x.key}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => setTab(x.key)}
              style={[styles.tab, on && { backgroundColor: c.accent }]}
            >
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.15} style={[styles.tabText, { color: on ? c.onAccent : c.ink }]}>
                {x.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const row = (key: string, testID: string, num: number, title: string, sub: string, onPress: () => void, titleArabic = false, end?: ReactNode) => (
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
      {end}
    </Pressable>
  );
  // The sura list as in the printed indexes (Mohamed's picture, 4 Dec): a starred number,
  // the name in the Quran font, Makki or Madani and the ayah count under it, and the page at the end.
  const suraRow = (n: number, name: string, tname: string, ayas: number, place: 'makki' | 'madani', start: number) => {
    const title = lang === 'ar' ? t.quran.suraName(name) : tname;
    return (
      <Pressable
        key={`s${n}`}
        testID={`quran-sura-${n}`}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ selected: n === readingSura }}
        onPress={() => onOpen({ at: start })}
        style={[styles.suraRow, { borderBottomColor: c.line }, n === readingSura && { backgroundColor: c.accentSoft }]}
      >
        <StarNumber text={f.num(n)} color={c.accent} fill={c.accentSoft} gold={DESIGN.gold} />
        <View style={styles.flex}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.15} style={[styles.suraName, { color: c.ink }]}>
            {lang === 'ar' ? name : tname}
          </Text>
          <Text numberOfLines={2} style={[styles.rowSub, { color: c.muted }]}>
            {[t.quran.place[place], t.quran.ayatCount(ayas)].join(t.common.comma)}
          </Text>
        </View>
        <View style={styles.suraEnd}>
          <Text style={[styles.suraPage, { color: c.muted }]}>{t.quran.pageOf(pageOf(start))}</Text>
          <Pressable testID={`quran-sura-pick-${n}`} accessibilityRole="button" accessibilityLabel={t.quran.pick.buttonA11y(title)} onPress={() => setPicking(n - 1)} hitSlop={8} style={styles.pickLink}>
            <Text style={[styles.pickLinkText, { color: c.accent }]}>{t.quran.pick.short}</Text>
          </Pressable>
        </View>
      </Pressable>
    );
  };
  const picker = <AyahPickSheet sura={picking} onOpen={(g) => onOpen({ at: g, mark: true })} onClose={() => setPicking(null)} />;

  if (tab === 'suras')
    return (
      <>
        <FlatList
          ref={list}
          testID="quran-index"
          data={suras}
          onScrollToIndexFailed={(info) => {
            // Rows not laid out yet: jump near it, then aim again once they are.
            list.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false });
            setTimeout(() => list.current?.scrollToIndex({ index: info.index, viewPosition: 0.3, animated: false }), 60);
          }}
          keyExtractor={(s) => String(s.n)}
          ListHeaderComponent={header}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.body}
          ListEmptyComponent={n === null ? <Text style={[styles.empty, { color: c.muted }]}>{t.quran.noResults}</Text> : undefined}
          renderItem={({ item: s }) => suraRow(s.n, s.name, s.tname, s.ayas, s.place, s.start)}
        />
        {picker}
      </>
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
          return row(`j${j.n}`, `quran-juz-${j.n}`, j.n, t.quran.juzName(j.n), `${t.quran.juzFrom(suraName(r.sura, lang), r.aya)}، ${t.quran.pageOf(pageOf(j.g))}`, () => onOpen({ at: j.g, mark: true }));
        }}
      />
    );
  if (tab === 'recs') {
    const ref = (g: number) => `${suraName(refOf(g).sura, lang)} ${f.num(refOf(g).aya)}`;
    // «البقرة ١ إلى ١٠» within a sura, «النبأ ٣١ إلى النازعات ٥» across two.
    const range = (a: number, b: number) => t.quran.rec.range(ref(a), refOf(a).sura === refOf(b).sura ? f.num(refOf(b).aya) : ref(b));
    return (
      <FlatList
        testID="quran-index"
        data={settings.quran.recitations}
        keyExtractor={(r) => r.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.body}
        ListEmptyComponent={<Text style={[styles.empty, { color: c.muted }]}>{t.quran.rec.empty}</Text>}
        renderItem={({ item: r }) => {
          const sess = sessionOf(r);
          const facts = [
            r.continues ? t.quran.rec.perTime(t.quran.ayatCount(r.count)) : range(r.from, r.to),
            ...(r.continues && r.stopAt !== 'none' ? [t.quran.rec.stopFact(t.quran.rec.stopAt[r.stopAt])] : []),
            ...(r.repeatAyah > 1 ? [t.quran.rec.repeatFact(t.quran.listen.times(r.repeatAyah))] : []),
            ...(r.pause ? [t.quran.rec.pauseFact(t.quran.listen.pauseValue(r.pause))] : []),
          ];
          return (
            <View testID={`recitation-${r.id}`} style={[styles.recCard, { backgroundColor: c.card, borderColor: c.line }]}>
              <View style={styles.recHead}>
                <Text style={[styles.rowTitle, styles.flex, { color: c.ink }]} numberOfLines={2}>
                  {r.name}
                </Text>
                <Pressable
                  testID={`recitation-delete-${r.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={t.quran.rec.delete}
                  onPress={() => setRemoving(removing === r.id ? null : r.id)}
                  style={styles.more}
                >
                  <Icon name="close" size={18} color={c.muted} />
                </Pressable>
              </View>
              {removing === r.id ? (
                <Pressable
                  testID={`recitation-delete-confirm-${r.id}`}
                  accessibilityRole="button"
                  onPress={() => updateSettings((st) => ({ ...st, quran: { ...st.quran, recitations: st.quran.recitations.filter((x) => x.id !== r.id) } }))}
                  style={[styles.recBtn, { backgroundColor: '#A3261E' }]}
                >
                  <Text style={[styles.recBtnText, { color: '#FFFFFF' }]}>{t.quran.rec.delete}</Text>
                </Pressable>
              ) : null}
              <Text style={[styles.rowSub, { color: c.muted }]}>{[r.continues ? t.quran.rec.continues : t.quran.rec.same, t.quran.listen.reciters[r.reciter]].join(t.common.comma)}</Text>
              <View style={styles.facts}>
                {facts.map((x) => (
                  <Text key={x} style={[styles.fact, { backgroundColor: c.accentSoft, color: c.ink }]}>
                    {x}
                  </Text>
                ))}
              </View>
              {r.continues ? (
                <Text testID={`recitation-state-${r.id}`} style={[styles.recState, { backgroundColor: c.bg, color: c.ink }]}>
                  {[r.last ? t.quran.rec.last(range(r.last.from, r.last.to)) : null, t.quran.rec.thisTime(range(sess.from, sess.to))].filter(Boolean).join('\n')}
                </Text>
              ) : null}
              <View style={styles.recRow}>
                <Pressable
                  testID={`recitation-play-${r.id}`}
                  accessibilityRole="button"
                  onPress={() => onOpen({ at: sess.from, recite: { id: r.id } })}
                  style={[styles.recBtn, { flex: 2, backgroundColor: c.accent }]}
                >
                  <Text style={[styles.recBtnText, { color: c.onAccent }]}>{r.continues ? t.quran.rec.continue : t.quran.rec.listen}</Text>
                </Pressable>
                {r.continues && r.next !== r.from ? (
                  <Pressable
                    testID={`recitation-restart-${r.id}`}
                    accessibilityRole="button"
                    onPress={() => onOpen({ at: r.from, recite: { id: r.id, fromStart: true } })}
                    style={[styles.recBtn, { flex: 1, borderWidth: 1.5, borderColor: c.line }]}
                  >
                    <Text style={[styles.recBtnText, { color: c.accent }]}>{t.quran.rec.fromStart}</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          );
        }}
      />
    );
  }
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
  headRow: { gap: 8 },
  continue: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: RADIUS.card, borderWidth: 1.5, paddingVertical: 12, paddingStart: 12, paddingEnd: 10 },
  contTap: { fontFamily: FONTS.semibold, fontSize: 12, opacity: 0.95, marginTop: 2 },
  contGo: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  historyBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TOUCH + 4, borderRadius: RADIUS.control, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 6 },
  historyText: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  historyBadge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  historyBadgeText: { fontFamily: FONTS.bold, fontSize: 11 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sheetTitle: { fontFamily: FONTS.bold, fontSize: 18 },
  histList: { flexGrow: 0 },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  histWhen: { fontFamily: FONTS.regular, fontSize: 12 },
  histEmpty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 22, paddingVertical: 12 },
  histClear: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  histClearText: { fontFamily: FONTS.semibold, fontSize: 14 },
  contTitle: { fontFamily: FONTS.bold, fontSize: 17 },
  contSub: { fontFamily: FONTS.regular, fontSize: 13, opacity: 0.88 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: RADIUS.control, paddingHorizontal: 12, minHeight: MIN_TOUCH + 2 },
  input: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 15, paddingVertical: 8 },
  goPage: { borderWidth: 1.5, borderRadius: RADIUS.control, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  goText: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  tabs: { flexDirection: 'row', borderRadius: RADIUS.control, padding: 3, gap: 3 },
  tab: { flex: 1, minHeight: MIN_TOUCH, paddingHorizontal: 3, borderRadius: RADIUS.control - 2, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: FONTS.semibold, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: Math.min(16, RADIUS.card), paddingHorizontal: 12, paddingVertical: 10, minHeight: 60 },
  suraRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4, paddingVertical: 8, minHeight: 64, borderBottomWidth: StyleSheet.hairlineWidth },
  suraName: { fontFamily: FONTS.quranBold, fontSize: 21, lineHeight: 36 },
  suraEnd: { alignItems: 'flex-end', gap: 2, minWidth: 64 },
  suraPage: { fontFamily: FONTS.medium, fontSize: 13 },
  pickLink: { minHeight: 28, justifyContent: 'center' },
  pickLinkText: { fontFamily: FONTS.semibold, fontSize: 12 },
  num: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: FONTS.bold, fontSize: 14 },
  rowTitle: { fontFamily: DESIGN.quranTitles ? FONTS.quranBold : FONTS.semibold, fontSize: DESIGN.quranTitles ? 18 : 15.5 },
  rowSub: { fontFamily: FONTS.regular, fontSize: 12.5 },
  recCard: { borderWidth: 1.5, borderRadius: 20, padding: 14, gap: 8 },
  recHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  more: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  fact: { fontFamily: FONTS.semibold, fontSize: 12, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, overflow: 'hidden' },
  recState: { fontFamily: FONTS.regular, fontSize: 13.5, lineHeight: 22, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, overflow: 'hidden' },
  recRow: { flexDirection: 'row', gap: 8 },
  recBtn: { minHeight: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  recBtnText: { fontFamily: FONTS.bold, fontSize: 14.5, textAlign: 'center' },
  empty: { fontFamily: FONTS.regular, fontSize: 13.5, textAlign: 'center', paddingVertical: 24 },
});
