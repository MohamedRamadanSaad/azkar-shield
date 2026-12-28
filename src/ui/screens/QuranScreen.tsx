/**
 * «القرآن الكريم»: the index of the mushaf (design ج, Mohamed 15 Dec). One header row like
 * حصن المسلم (search, past readings, light/dark), the tabs, then the suras with a 1–30 juz
 * rail on the side to jump anywhere, and «أكمل القراءة» as a floating button. The search
 * asks where to look: suras, ayahs or a page. Everything opens the shared MushafScreen.
 */
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type GestureResponderEvent, type HostInstance, type ListViewToken } from 'react-native';
import { JUZ_STARTS, PAGE_STARTS } from '../../data/quranMeta';
import { DESIGN } from '../../domain/design';
import { sessionOf } from '../../domain/recitations';
import { findSuras, juzOfAyah, toNumber, type SuraEntry } from '../../domain/suraFind';
import { pageOf, refOf } from '../../domain/wird';
import { useApp } from '../../state/AppState';
import { AyahPickSheet } from '../components/AyahPickSheet';
import { BottomSheet } from '../components/BottomSheet';
import { QuranStarIcon } from '../components/ColorIcons';
import { FindKinds, type FindKind } from '../components/FindKinds';
import { Icon } from '../components/Icon';
import { Kept, LIST_WINDOW } from '../components/Kept';
import { AyahHits } from '../components/QuranSearch';
import { StarNumber } from '../components/StarNumber';
import { TopBar } from '../components/TopBar';
import { ARABIC_TEXT, suraName } from '../quranUi';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { atEnd } from '../sides';
import { useScreenSize } from '../useScreen';
import { useKeptScroll } from '../useKeptScroll';
import { useOnHide } from '../useOnHide';
import { useUi } from '../useUi';
import { isRtl } from '../../domain/types';
import { useBackStep } from '../backSteps';

type Tab = 'suras' | 'juz' | 'marks' | 'recs';

interface Props {
  /** Open the mushaf at a page or an ayah, or play a saved recitation there. */
  readonly onOpen: (target: { page?: number; at?: number; mark?: boolean; recite?: { id: string; fromStart?: boolean } }) => void;
}

/** Every sura row has the same height, so the list opens at the sura being read without a visible scroll. */
export const suraRowHeight = (fontScale: number, subLines = 1) => Math.round(36 * Math.min(fontScale, 1.15) + subLines * 18 * Math.min(fontScale, 1.6) + 16);

export function QuranScreen({ onOpen }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, tokens: c, lang, f, rtl } = useUi();
  const { fontScale, width } = useScreenSize();
  const [tab, setTab] = useState<Tab>('suras');
  const [historyOpen, setHistoryOpen] = useState(false);
  const history = settings.quran.history;
  const [searching, setSearching] = useState(false);
  const [kind, setKind] = useState<FindKind>('suras');
  const [query, setQuery] = useState('');
  useBackStep(searching, () => {
    setQuery('');
    setSearching(false);
  });
  const [removing, setRemoving] = useState<string | null>(null);
  /** The sura whose «اختيار آية محددة» dialog is open (0-based). */
  const [picking, setPicking] = useState<number | null>(null);
  const last = settings.quran.page;
  const lastRef = refOf(PAGE_STARTS[last - 1]);
  const readingSura = lastRef.sura;
  // «medinensisch, 286 Verse» needs a second line on narrow phones with large text.
  const subLines = lang !== 'ar' && fontScale > 1.15 && width < 400 ? 2 : 1;
  const rowH = suraRowHeight(fontScale, subLines);

  const n = toNumber(query);
  const found = useMemo(() => (searching && kind === 'suras' ? findSuras(query) : []), [searching, kind, query]);
  const finding = searching && !!query.trim();

  // The list opens with the sura being read in view (third row), laid out there from the start:
  // no jump from the top (Mohamed, 15 Dec: «المفروض يجيب السورة من غير سكرول»).
  const list = useRef<FlatList<SuraEntry>>(null);
  const firstIndex = Math.max(0, readingSura - 3);
  const [juzNow, setJuzNow] = useState(() => juzOfAyah(JUZ_STARTS, findSuras('')[firstIndex].start));
  const onViewable = useRef(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const top = viewableItems.find((v) => v.isViewable)?.item as SuraEntry | undefined;
    if (top) setJuzNow(juzOfAyah(JUZ_STARTS, top.start));
  }).current;
  const viewConfig = useRef({ itemVisiblePercentThreshold: 50 }).current;
  // Kept while hidden (shell/KeptTabs): back after reading elsewhere, the sura being read is in view again.
  const kept = useKeptScroll(list, rowH * firstIndex);
  const placedAt = useRef(firstIndex);
  useLayoutEffect(() => {
    if (placedAt.current === firstIndex) return;
    placedAt.current = firstIndex;
    kept.moveTo(rowH * firstIndex);
    setJuzNow(juzOfAyah(JUZ_STARTS, findSuras('')[firstIndex].start));
  }, [firstIndex, rowH, kept]);
  useOnHide(() => {
    setHistoryOpen(false);
    setPicking(null);
  });
  const jumpToJuz = useCallback(
    (j: number) => {
      const sura = refOf(JUZ_STARTS[j - 1]).sura;
      setJuzNow(j);
      kept.free();
      list.current?.scrollToIndex({ index: sura - 1, animated: false, viewPosition: 0 });
    },
    [kept],
  );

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

  const controls = (
    <View style={styles.controls}>
      <Pressable
        testID="quran-search-open"
        accessibilityRole="button"
        accessibilityLabel={searching ? t.quran.find.close : t.quran.find.open}
        accessibilityState={{ expanded: searching }}
        onPress={() => {
          if (searching) setQuery('');
          else setTab('suras');
          setSearching(!searching);
        }}
        style={[styles.tile, { backgroundColor: searching ? c.accentSoft : c.card }]}
      >
        <Icon name={searching ? 'close' : 'search'} size={20} color={searching ? c.accent : c.muted} />
      </Pressable>
      <Pressable testID="quran-history" accessibilityRole="button" accessibilityLabel={t.quran.history} onPress={() => setHistoryOpen(true)} style={[styles.tile, { backgroundColor: c.card }]}>
        <Icon name="clock" size={20} color={c.accent} strokeWidth={2.1} />
        {history.length ? (
          <View style={[styles.historyBadge, { backgroundColor: c.accent }]}>
            <Text maxFontSizeMultiplier={1} style={[styles.historyBadgeText, { color: c.onAccent }]}>{f.num(Math.min(history.length, 99))}</Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );

  const historySheet = (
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
                  <Text numberOfLines={2} style={[styles.rowTitle, { color: c.ink }]}>{t.wird.sheet.title(suraName(r.sura, lang), r.aya)}</Text>
                  <Text numberOfLines={2} style={[styles.histWhen, { color: c.muted }]}>{`${dayLabel(d)}${t.common.comma}${f.clock(d)}`}</Text>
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
  );

  const head = (
    <View style={styles.head}>
      {searching ? (
        <>
          <View style={[styles.search, { backgroundColor: c.card, borderColor: query ? c.accent : c.line }]}>
            <Icon name="search" size={18} color={c.muted} />
            <TextInput
              testID="quran-search"
              value={query}
              onChangeText={setQuery}
              autoFocus
              placeholder={t.quran.find.hints[kind]}
              placeholderTextColor={c.muted}
              accessibilityLabel={t.quran.find.hints[kind]}
              keyboardType={kind === 'page' ? 'number-pad' : 'default'}
              returnKeyType="search"
              style={[styles.input, { color: c.ink }]}
            />
          </View>
          <FindKinds value={kind} onChange={setKind} testID="quran-find" />
        </>
      ) : null}
      {finding ? null : (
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
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.55} maxFontSizeMultiplier={1.15} style={[styles.tabText, { color: on ? c.onAccent : c.ink }]}>
                  {x.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );

  // «أكمل القراءة» as a rounded button under the sura list (design ج): the list ends above it,
  // so it never covers a sura. Out of the way while searching and on the other tabs.
  const pill = finding || tab !== 'suras' ? null : (
    <Pressable
      testID="quran-continue"
      accessibilityRole="button"
      accessibilityLabel={`${t.quran.continue}${t.common.comma}${t.quran.continueAt(suraName(lastRef.sura, lang), lastRef.aya)}${t.common.comma}${t.quran.pageOf(last)}`}
      onPress={() => onOpen({ page: last })}
      style={({ pressed }) => [styles.pill, { backgroundColor: c.accent, borderColor: DESIGN.gold, opacity: pressed ? 0.88 : 1 }]}
    >
      <QuranStarIcon size={26} color={DESIGN.gold} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.2} style={[styles.pillText, { color: c.onAccent }]}>
        {t.quran.continueShort(suraName(lastRef.sura, lang), lastRef.aya)}
      </Text>
      <Icon name={rtl ? 'chevronLeft' : 'chevronRight'} size={16} color={c.onAccent} strokeWidth={2.6} />
    </Pressable>
  );

  const screen = (body: ReactNode) => (
    <View style={styles.root}>
      <TopBar
        title={t.quran.title}
        tokens={c}
        darkA11y={c.mode === 'dark' ? t.topBar.light : t.topBar.dark}
        onToggleDark={() => updateSettings((x) => ({ ...x, appearance: x.appearance === 'dark' ? 'light' : 'dark' }))}
        extra={controls}
      />
      {head}
      <View style={styles.flex1}>{body}</View>
      {pill ? <View style={styles.pillBar}>{pill}</View> : null}
      {historySheet}
      <AyahPickSheet sura={picking} onOpen={(g) => onOpen({ at: g, mark: true })} onClose={() => setPicking(null)} />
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
  // The sura list as in the printed indexes (Mohamed's picture, 4 Dec): a starred number,
  // the name in the Quran font, Makki or Madani and the ayah count under it, and the page at the end.
  const suraRow = (s: SuraEntry) => {
    const title = isRtl(lang) ? t.quran.suraName(s.name) : s.tname;
    return (
      <Pressable
        key={`s${s.n}`}
        testID={`quran-sura-${s.n}`}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ selected: s.n === readingSura }}
        onPress={() => onOpen({ at: s.start })}
        style={[styles.suraRow, { height: rowH, borderBottomColor: c.line }, s.n === readingSura && { backgroundColor: c.accentSoft }]}
      >
        <StarNumber text={f.num(s.n)} size={40} color={c.accent} fill={c.accentSoft} gold={DESIGN.gold} />
        <View style={styles.flex}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.55} maxFontSizeMultiplier={1.15} style={[styles.suraName, { color: c.ink }]}>
            {isRtl(lang) ? s.name : s.tname}
          </Text>
          <Text numberOfLines={subLines} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.6} style={[styles.rowSub, { color: c.muted }]}>
            {[t.quran.place[s.place], t.quran.ayatCount(s.ayas)].join(t.common.comma)}
          </Text>
        </View>
        <View style={styles.suraEnd}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.3} style={[styles.suraPage, { color: c.muted }]}>{t.quran.pageOf(pageOf(s.start))}</Text>
          <Pressable testID={`quran-sura-pick-${s.n}`} accessibilityRole="button" accessibilityLabel={t.quran.pick.buttonA11y(title)} onPress={() => setPicking(s.n - 1)} hitSlop={8} style={styles.pickLink}>
            <Text numberOfLines={2} maxFontSizeMultiplier={1.2} style={[styles.pickLinkText, { color: c.accent }]}>{t.quran.pick.short}</Text>
          </Pressable>
        </View>
      </Pressable>
    );
  };

  // While searching: suras by name or number, ayahs by a word, or a page by its number.
  if (finding) {
    if (kind === 'ayat')
      return screen(
        <ScrollView testID="quran-index" contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <AyahHits query={query} c={{ bg: c.bg, card: c.card, ink: c.ink, muted: c.muted, line: c.line, accent: c.accent, onAccent: c.onAccent, chip: c.accentSoft }} onOpen={(g) => onOpen({ at: g, mark: true })} />
        </ScrollView>,
      );
    if (kind === 'page')
      return screen(
        <View testID="quran-index" style={styles.body}>
          {n !== null && n >= 1 && n <= PAGE_STARTS.length ? (
            <Pressable testID="quran-go-page" accessibilityRole="button" onPress={() => onOpen({ page: n })} style={[styles.goPage, { backgroundColor: c.accent }]}>
              <Text style={[styles.goText, { color: c.onAccent }]}>{t.quran.goToPage(n)}</Text>
            </Pressable>
          ) : (
            <Text testID="quran-page-hint" style={[styles.empty, { color: c.muted }]}>{t.quran.find.hints.page}</Text>
          )}
        </View>,
      );
    return screen(
      <FlatList
        testID="quran-index"
        data={found}
        keyExtractor={(x) => String(x.n)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}
        ListEmptyComponent={<Text style={[styles.empty, { color: c.muted }]}>{t.quran.noResults}</Text>}
        renderItem={({ item }) => <Kept of={[item, item.n === readingSura, c, lang, rowH, subLines, onOpen]} draw={() => suraRow(item)} />}
      />,
    );
  }

  if (tab === 'suras')
    return screen(
      <View style={styles.withRail}>
        <FlatList
          ref={list}
          testID="quran-index"
          style={styles.flex1}
          data={findSuras('')}
          keyExtractor={(x) => String(x.n)}
          getItemLayout={(_, index) => ({ length: rowH, offset: rowH * index, index })}
          initialScrollIndex={firstIndex}
          initialNumToRender={14}
          windowSize={LIST_WINDOW}
          onScroll={kept.onScroll}
          onScrollBeginDrag={kept.free}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={viewConfig}
          onScrollToIndexFailed={(info) => list.current?.scrollToOffset({ offset: rowH * info.index, animated: false })}
          contentContainerStyle={styles.listBody}
          renderItem={({ item }) => <Kept of={[item, item.n === readingSura, c, lang, rowH, subLines, onOpen]} draw={() => suraRow(item)} />}
        />
        <JuzRail current={juzNow} onJuz={jumpToJuz} />
      </View>,
    );
  if (tab === 'juz')
    return screen(
      <FlatList
        testID="quran-index"
        data={JUZ_STARTS.map((g, i) => ({ g, n: i + 1 }))}
        keyExtractor={(j) => String(j.n)}
        contentContainerStyle={styles.body}
        renderItem={({ item: j }) => {
          const r = refOf(j.g);
          return row(`j${j.n}`, `quran-juz-${j.n}`, j.n, t.quran.juzName(j.n), `${t.quran.juzFrom(suraName(r.sura, lang), r.aya)}${t.common.comma}${t.quran.pageOf(pageOf(j.g))}`, () => onOpen({ at: j.g, mark: true }));
        }}
      />,
    );
  if (tab === 'recs') {
    const ref = (g: number) => `${suraName(refOf(g).sura, lang)} ${f.num(refOf(g).aya)}`;
    // «البقرة ١ إلى ١٠» within a sura, «النبأ ٣١ إلى النازعات ٥» across two.
    const range = (a: number, b: number) => t.quran.rec.range(ref(a), refOf(a).sura === refOf(b).sura ? f.num(refOf(b).aya) : ref(b));
    return screen(
      <FlatList
        testID="quran-index"
        data={settings.quran.recitations}
        keyExtractor={(r) => r.id}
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
  return screen(
    <FlatList
      testID="quran-index"
      data={marks}
      keyExtractor={String}
      contentContainerStyle={styles.body}
      ListEmptyComponent={<Text style={[styles.empty, { color: c.muted }]}>{t.wird.list.emptyMarks}</Text>}
      renderItem={({ item: g }) => {
        const r = refOf(g);
        return row(`m${g}`, `quran-mark-${g}`, r.aya, t.wird.sheet.title(suraName(r.sura, lang), r.aya), t.quran.pageOf(pageOf(g)), () => onOpen({ at: g }));
      }}
    />,
  );
}

/** How many ajza apart the written numbers are, from all of them to every fifteenth. */
const RAIL_STEPS = [1, 2, 3, 5, 6, 10, 15];

/**
 * The 1–30 juz rail beside the sura list: tap a number or slide along the numbers (like the
 * contacts list) to bring that juz's first sura to the top. The juz in view is highlighted.
 * With a screen reader it is one adjustable control: swipe up or down to move a juz.
 */
function JuzRail({ current, onJuz }: { current: number; onJuz: (j: number) => void }) {
  const { t, tokens: c, f, rtl } = useUi();
  const box = useRef<HostInstance>(null);
  // The rail's height from its layout, and its top on the screen once measured: a touch's
  // pageY then gives the juz under the finger even when it slides off a number.
  const railH = useRef(0);
  const [height, setHeight] = useState(0);
  const railTop = useRef<number | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const measure = () => box.current?.measureInWindow?.((_x: number, y: number) => (railTop.current = y));
  const at = (e: GestureResponderEvent) => {
    const y = railTop.current !== null ? e.nativeEvent.pageY - railTop.current : e.nativeEvent.locationY;
    const j = Math.min(30, Math.max(1, Math.floor((y / (railH.current || 1)) * 30) + 1));
    if (j !== dragging) {
      setDragging(j);
      onJuz(j);
    }
  };
  const shown = dragging ?? current;
  const step = RAIL_STEPS.find((st) => Math.ceil(30 / st) * 16 <= height) ?? 15;
  return (
    <View
      ref={box}
      testID="quran-rail"
      onLayout={(e) => {
        railH.current = e.nativeEvent.layout.height;
        setHeight(e.nativeEvent.layout.height);
        measure();
      }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t.quran.rail}
      accessibilityValue={{ text: t.quran.juzName(current) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onJuz(Math.min(30, Math.max(1, current + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={at}
      onResponderMove={at}
      onResponderRelease={() => setDragging(null)}
      onResponderTerminate={() => setDragging(null)}
      style={styles.rail}
    >
      {/* Every juz has its 30th of the height; on short screens only every second, third or
          fifth number is written (each needs about 16 dp), the one in view always. */}
      {Array.from({ length: 30 }, (_, i) => i + 1)
        .filter((j) => j === shown || ((j - 1) % step === 0 && Math.abs(j - shown) >= step))
        .map((j) => {
          const on = j === shown;
          return (
            <View key={j} style={[styles.railSlot, { top: ((j - 0.5) / 30) * height - 9 }]}>
              <Text maxFontSizeMultiplier={1} style={[styles.railNum, { color: on ? c.onAccent : c.muted }, on && { backgroundColor: c.accent }]}>
                {f.num(j)}
              </Text>
            </View>
          );
        })}
      {dragging ? (
        <View testID="quran-rail-bubble" pointerEvents="none" style={[styles.bubble, atEnd(rtl, 30), { backgroundColor: c.accent, top: `${((dragging - 0.5) / 30) * 100}%` }]}>
          <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.bubbleText, { color: c.onAccent }]}>{t.quran.juzName(dragging)}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  head: { paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tile: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 16, paddingBottom: 24, gap: 8 },
  withRail: { flex: 1, flexDirection: 'row' },
  listBody: { paddingStart: 16, paddingEnd: 4, paddingBottom: 12 },
  suraRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  rail: { width: 26, marginEnd: 4, marginVertical: 6 },
  railSlot: { position: 'absolute', left: 0, right: 0, height: 18, alignItems: 'center', justifyContent: 'center' },
  railNum: { fontFamily: FONTS.bold, fontSize: 10.5, lineHeight: 16, minWidth: 22, textAlign: 'center', borderRadius: 6, overflow: 'hidden' },
  bubble: { position: 'absolute', marginTop: -18, height: 36, minWidth: 96, paddingHorizontal: 12, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  bubbleText: { fontFamily: FONTS.bold, fontSize: 14 },
  pillBar: { alignItems: 'center', paddingTop: 6, paddingBottom: 10, paddingHorizontal: 16 },
  pill: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH + 4, paddingStart: 10, paddingEnd: 14, borderRadius: 26, borderWidth: 1.5, elevation: 6, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  pillText: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 14.5 },
  goPage: { borderRadius: RADIUS.control, minHeight: MIN_TOUCH + 4, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  flex: { flex: 1, gap: 2 },
  historyBadge: { position: 'absolute', top: 3, end: 3, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  historyBadgeText: { fontFamily: FONTS.bold, fontSize: 10 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sheetTitle: { fontFamily: FONTS.bold, fontSize: 18 },
  histList: { flexGrow: 0 },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  histWhen: { fontFamily: FONTS.regular, fontSize: 12 },
  histEmpty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 22, paddingVertical: 12 },
  histClear: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  histClearText: { fontFamily: FONTS.semibold, fontSize: 14 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: RADIUS.control, paddingHorizontal: 12, minHeight: MIN_TOUCH + 2 },
  input: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 15, paddingVertical: 8 },
  goText: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  tabs: { flexDirection: 'row', borderRadius: RADIUS.control, padding: 3, gap: 3 },
  tab: { flex: 1, minHeight: MIN_TOUCH, paddingHorizontal: 3, borderRadius: RADIUS.control - 2, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: FONTS.semibold, fontSize: 14, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: Math.min(16, RADIUS.card), paddingHorizontal: 12, paddingVertical: 10, minHeight: 60 },
  suraName: { fontFamily: FONTS.quranBold, fontSize: 21, lineHeight: 36 },
  suraEnd: { alignItems: 'flex-end', gap: 2, minWidth: 56, maxWidth: '34%' },
  suraPage: { fontFamily: FONTS.medium, fontSize: 13 },
  pickLink: { minHeight: 28, maxWidth: '100%', justifyContent: 'center' },
  pickLinkText: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 15 },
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
