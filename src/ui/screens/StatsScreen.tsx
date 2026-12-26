/**
 * Statistics: a month calendar where each day fills like the shield (half for
 * the morning azkar, full once the evening is done too), streaks, totals, a
 * comparison with last month, the best weekday, the most missed azkar and the
 * whole last year as a heatmap.
 */
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  dayFill,
  dayKey,
  dayProgress,
  monthComparison,
  monthGrid,
  monthSummary,
  missedSince,
  mostMissed,
  type MissedZikr,
  previousMonth,
  streaks,
  toWeeks,
  weekdayRates,
  yearHeatmap,
  type StatsData,
} from '../../domain/stats';
import { AZKAR } from '../../data/azkar';
import { userAzkar } from '../../domain/azkarCounts';
import { essentialIndices } from '../../domain/essentials';
import { countsBetween, type MisbahaState } from '../../domain/misbaha';
import { loadMisbaha } from '../../services/storage';
import { GREG_MONTHS, WEEKDAYS, WEEKDAYS_SHORT, listSep } from '../../i18n/format';
import { zikrTitle } from '../../i18n/zikr';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Chevron } from '../components/Chevron';
import { Icon } from '../components/Icon';
import { sectionColor, tintOf } from '../components/ColorTile';
import { MissedSinceSheet } from '../components/MissedSinceSheet';
import { QadaSheet, type QadaItem } from '../components/QadaSheet';
import { Sapphire } from '../components/Sapphire';
import { FONTS, GOLD, MIN_TOUCH, softCard } from '../theme';
import { Deferred, useStaged } from '../deferred';
import { useUi } from '../useUi';
import { DayCell, Legend, Tile, WeekdayBars, YearHeatmap, sharedStyles } from '../stats/StatsParts';
import { Segmented } from '../components/Segmented';
import { QuranStatsTab } from '../stats/QuranStatsTab';
import type { QuranLog } from '../../domain/quranStats';
import { MisbahaStatsTab } from '../stats/MisbahaStatsTab';
import { MISSED_PAGE, SAT_FIRST, downColor, statValue } from '../stats/statsLook';
import { isRtl } from '../../domain/types';

export { MISSED_PAGE, ZERO, dayLook, statValue, type DayLook } from '../stats/statsLook';

const EMPTY: StatsData = { sessions: [], extras: {} };

type StatsTab = 'azkar' | 'quran' | 'misbaha';
const STATS_TABS: readonly StatsTab[] = ['azkar', 'quran', 'misbaha'];

interface Props {
  /** Reads the misbaha counts (injectable for tests). */
  misbaha?: () => Promise<Pick<MisbahaState, 'daily'>>;
  /** The tab it opens on (the screen gallery). */
  initialTab?: StatsTab;
  /** Reads the Quran log (injectable for the screen gallery). */
  quranLog?: () => Promise<QuranLog>;
}

export function StatsScreen({ misbaha = loadMisbaha, initialTab = 'azkar', quranLog }: Props = {}) {
  const { stats, statsVersion, now, settings, updateSettings, makeUp } = useApp();
  const { t, f, lang, rtl, tokens: c } = useUi();
  const [month, setMonth] = useState(() => ({ y: now.getFullYear(), m: now.getMonth() }));
  const [data, setData] = useState<StatsData>(EMPTY);
  const [beads, setBeads] = useState<Pick<MisbahaState, 'daily'>>({ daily: {} });
  const [openMissed, setOpenMissed] = useState<MissedZikr | null>(null);
  // A missed day being made up (opened from the days list).
  const [qada, setQada] = useState<QadaItem | null>(null);
  const [missedPage, setMissedPage] = useState(0);
  const [pickingSince, setPickingSince] = useState(false);
  // «إحصاءات القرآن» (design أ): the azkar, the Quran and the tasbih, each in its tab.
  const [tab, setTab] = useState<StatsTab>(initialTab);

  useEffect(() => {
    let alive = true;
    misbaha().then((m) => alive && setBeads(m)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [misbaha]);

  useEffect(() => {
    let alive = true;
    // A year and a week back covers the heatmap and streaks; older months
    // browsed by hand (and the month before them) widen the range.
    const yearBack = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 372));
    const p = previousMonth(month.y, month.m);
    const monthBack = dayKey(new Date(p.y, p.m, 1));
    const from = monthBack < yearBack ? monthBack : yearBack;
    stats.load(from, dayKey(new Date(now.getFullYear(), now.getMonth() + 2, 0))).then((d) => alive && setData(d)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [stats, statsVersion, now, month]);

  // The streak and the calendar come with the tap; the tiles and lists under them, one a frame, right after.
  const stage = useStaged(2);
  const today = dayKey(now);
  const weeks = useMemo(() => toWeeks(monthGrid(month.y, month.m)), [month]);
  // The user's own essentials (their stars): finishing them («مستعجل؟») counts a session as read.
  const essentials = useMemo(() => essentialIndices(userAzkar(settings)), [settings]);
  const summary = monthSummary(month.y, month.m, now, data, settings.averagesSince, essentials);
  const resetAverages = () =>
    Alert.alert(t.stats.resetAveragesTitle, t.stats.resetAveragesText, [
      { text: t.stats.cancel, style: 'cancel' },
      { text: t.stats.resetAverages, style: 'destructive', onPress: () => updateSettings((s) => ({ ...s, averagesSince: Date.now() })) },
    ]);
  const streak = streaks(today, data.sessions, essentials);
  const isCurrent = month.y === now.getFullYear() && month.m === now.getMonth();
  const shift = (d: 1 | -1) => setMonth(({ y, m }) => (m + d < 0 ? { y: y - 1, m: 11 } : m + d > 11 ? { y: y + 1, m: 0 } : { y, m: m + d }));
  const finish = summary.avgMorningFinish;
  const finishLabel = finish === null ? t.stats.noFinish : f.clock(new Date(2000, 0, 1, Math.floor(finish / 60), finish % 60));
  const compare = monthComparison(month.y, month.m, now, data);
  const prevName = GREG_MONTHS[lang][previousMonth(month.y, month.m).m];
  const weekday = weekdayRates(today, data.sessions, essentials);
  const monthFrom = dayKey(new Date(month.y, month.m, 1));
  const monthTo = dayKey(new Date(month.y, month.m + 1, 0));
  // Missed azkar: since the chosen start (every session, opened or not), or this month's
  // started sessions; all of them, a page at a time.
  const since = settings.missedSince;
  const missed = since
    ? missedSince(data.sessions, since, today, data.makeups ?? [], userAzkar(settings))
    : mostMissed(data.sessions, monthFrom, monthTo, today, AZKAR.length, data.makeups ?? [], userAzkar(settings));
  const pages = Math.max(1, Math.ceil(missed.length / MISSED_PAGE));
  const page = Math.min(missedPage, pages - 1);
  const shown = missed.slice(page * MISSED_PAGE, page * MISSED_PAGE + MISSED_PAGE);
  const sinceDate = since ? (() => { const [sy, sm, sd] = since.day.split('-').map(Number); return new Date(sy, sm - 1, sd); })() : null;
  const beadCount = countsBetween(beads, monthFrom, monthTo);
  const heat = useMemo(() => yearHeatmap(now, data.sessions, 53, essentials), [now, data, essentials]);
  const spoken = (n: number, format: (n: number) => string) => (n === 0 ? t.stats.zeroA11y : format(n));

  return (
    <ScrollView style={{ backgroundColor: 'transparent' }} contentContainerStyle={styles.content} testID="stats-screen">
      <Segmented
        testID="stats-tabs"
        label={t.qstats.tabsA11y}
        fill
        maxScale={1.3}
        value={tab}
        onChange={setTab}
        options={STATS_TABS.map((v) => ({ value: v, label: t.qstats.tabs[v] }))}
        colors={{ track: c.cardAlt, active: c.accent, activeInk: c.onAccent, ink: c.ink }}
      />
      {tab === 'quran' ? <QuranStatsTab load={quranLog} /> : null}
      {tab === 'misbaha' ? <MisbahaStatsTab beads={beads} now={now} /> : null}
      {tab === 'azkar' ? (
      <>
      <View
        style={[softCard(c), styles.streak, { backgroundColor: c.showcase }]}
        testID="streak-card"
        accessible
        accessibilityLabel={`${t.stats.valueA11y(t.stats.streak, spoken(streak.current, f.num))}${t.common.comma}${t.stats.best(streak.best)}`}
      >
        <Icon name="flame" size={34} color={GOLD.base} fill={GOLD.base} />
        <View style={styles.streakText}>
          <Text testID="streak-value" style={[styles.streakValue, streak.current === 0 && styles.streakZero]}>{statValue(streak.current, f.num)}</Text>
          <Text style={styles.streakLabel}>{t.stats.streak}</Text>
        </View>
        <Text testID="streak-best" style={styles.streakBest}>{t.stats.best(streak.best)}</Text>
      </View>

      <View style={[softCard(c), styles.calendar]}>
        <View style={styles.monthHead}>
          <Pressable testID="stats-prev" accessibilityRole="button" accessibilityLabel={t.stats.prevMonth} onPress={() => shift(-1)} style={styles.navBtn}>
            <Chevron direction={rtl ? 'right' : 'left'} color={c.ink} />
          </Pressable>
          <Text testID="stats-month" style={[styles.monthTitle, { color: c.ink }]}>{`${GREG_MONTHS[lang][month.m]} ${f.num(month.y)}`}</Text>
          <Pressable testID="stats-next" accessibilityRole="button" accessibilityLabel={t.stats.nextMonth} onPress={() => shift(1)} disabled={isCurrent} style={[styles.navBtn, isCurrent && styles.disabled]}>
            <Chevron direction={rtl ? 'left' : 'right'} color={c.ink} />
          </Pressable>
        </View>
        <View style={styles.week}>
          {SAT_FIRST.map((d) => (
            <Text key={d} style={[styles.weekday, { color: c.muted }]}>{WEEKDAYS_SHORT[lang][d]}</Text>
          ))}
        </View>
        <View>
          {weeks.map((week, r) => (
            <View key={`w-${r}`} style={styles.weekRow} testID={`stats-week-${r}`}>
              {week.map((d, i) => {
                if (!d) return <View key={`pad-${r}-${i}`} style={styles.cell} />;
                const key = dayKey(d);
                const fill = key > today ? 'none' : dayFill(key, data.sessions, essentials);
                return (
                  <View key={key} style={styles.cell}>
                    <DayCell
                      testID={`stat-day-${key}`}
                      label={f.num(d.getDate())}
                      fill={fill}
                      today={key === today}
                      future={key > today}
                      tokens={c}
                      a11y={t.stats.dayA11y(f.gregorian(d), t.stats.states[fill])}
                    />
                  </View>
                );
              })}
            </View>
          ))}
        </View>
        <View style={[styles.legend, { borderColor: c.line }]}>
          <Legend tokens={c} fill="morning" label={t.stats.legendMorning} />
          <Legend tokens={c} fill="evening" label={t.stats.legendEvening} />
          <Legend tokens={c} fill="full" label={t.stats.legendFull} />
          <Legend tokens={c} fill="none" label={t.stats.legendNone} />
        </View>
      </View>

      <Deferred ready={stage >= 1} height={300} testID="stats-loading-tiles">
      {/* Rows keep related tiles side by side: the two sessions, then the two counts. */}
      <View style={styles.tiles}>
        <View style={styles.tilesRow}>
          <Tile tokens={c} icon="check" label={t.stats.today} n={dayProgress(today, data.sessions)} format={f.percent} spoken={spoken} valueA11y={t.stats.valueA11y} testID="tile-today" />
          <Tile tokens={c} icon="calendar" label={t.stats.fullDays} n={summary.fullDays} format={f.num} spoken={spoken} valueA11y={t.stats.valueA11y} testID="tile-full" />
          <Tile tokens={c} icon="plus" label={t.stats.extras} n={summary.extras} format={f.num} spoken={spoken} valueA11y={t.stats.valueA11y} testID="tile-extras" />
        </View>
        <View style={styles.tilesRow}>
          <Tile tokens={c} icon="sun" label={t.stats.morningDays} n={summary.morningDays} format={f.num} spoken={spoken} valueA11y={t.stats.valueA11y} testID="tile-morning" />
          <Tile tokens={c} icon="moon" label={t.stats.eveningDays} n={summary.eveningDays} format={f.num} spoken={spoken} valueA11y={t.stats.valueA11y} testID="tile-evening" />
        </View>
        <View style={styles.tilesRow}>
          <Tile tokens={c} icon="azkar" label={t.stats.taps} n={summary.taps} format={f.num} spoken={spoken} valueA11y={t.stats.valueA11y} testID="tile-taps" />
          <Tile tokens={c} icon="misbaha" label={t.stats.misbaha} n={beadCount} format={f.num} spoken={spoken} valueA11y={t.stats.valueA11y} testID="tile-misbaha" />
        </View>
      </View>
      {/* The averages, with their own reset: they then count only from now on. */}
      <View style={styles.avgHead}>
        <Text accessibilityRole="header" style={[styles.avgTitle, { color: c.ink }]}>{t.stats.averages}</Text>
        <Pressable testID="reset-averages" accessibilityRole="button" accessibilityLabel={t.stats.resetAveragesA11y} onPress={resetAverages} style={[styles.avgReset, { backgroundColor: c.card, borderColor: c.line }]}>
          <Icon name="restart" size={16} color={c.ink} />
          <Text numberOfLines={1} style={[styles.avgResetText, { color: c.ink }]}>{t.stats.resetAverages}</Text>
        </Pressable>
      </View>
      <View style={[softCard(c, 20), styles.wide]} testID="tile-finish" accessible accessibilityLabel={t.stats.valueA11y(t.stats.morningFinish, finishLabel)}>
        <View style={[sharedStyles.tileIcon, { backgroundColor: tintOf(sectionColor('sun', c.accent), c.mode === 'dark') }]}>
          <Icon name="sun" size={18} color={sectionColor('sun', c.accent)} strokeWidth={2.1} />
        </View>
        <Text style={[sharedStyles.tileLabel, styles.grow, { color: c.muted }]}>{t.stats.morningFinish}</Text>
        <Text style={[finish === null ? styles.wideValueSoft : styles.wideValue, { color: finish === null ? c.muted : c.ink }]}>{finishLabel}</Text>
      </View>
      {(['m', 'e'] as const).map((kind) => {
        const d = summary.avgDuration[kind];
        const value = d === null ? t.stats.noFinish : f.duration(d);
        return (
          <View key={kind} style={[softCard(c, 20), styles.wide]} testID={`tile-duration-${kind}`} accessible accessibilityLabel={t.stats.valueA11y(t.stats.duration[kind], value)}>
            <View style={[sharedStyles.tileIcon, { backgroundColor: tintOf(sectionColor(kind === 'm' ? 'sun' : 'moon', c.accent), c.mode === 'dark') }]}>
              <Icon name={kind === 'm' ? 'sun' : 'moon'} size={18} color={sectionColor(kind === 'm' ? 'sun' : 'moon', c.accent)} strokeWidth={2.1} />
            </View>
            <View style={styles.wideLabel}>
              <Text style={[sharedStyles.tileLabel, { color: c.muted }]}>{t.stats.duration[kind]}</Text>
              <Text style={[styles.durationHint, { color: c.muted }]}>{t.stats.durationHint}</Text>
            </View>
            <Text testID={`tile-duration-${kind}-value`} style={[d === null ? styles.wideValueSoft : styles.wideValue, styles.shrink, { color: d === null ? c.muted : c.ink }]}>
              {value}
            </Text>
          </View>
        );
      })}
      <View
        style={[softCard(c, 20), styles.wide]}
        testID="tile-essentials"
        accessible
        accessibilityLabel={t.stats.valueA11y(t.stats.essentialDays, spoken(summary.essentialDays, f.num))}
      >
        <View style={[sharedStyles.tileIcon, { backgroundColor: c.accentSoft }]}>
          <Sapphire size={18} radiant={false} idPrefix="stats-gem" />
        </View>
        <Text style={[sharedStyles.tileLabel, styles.grow, { color: c.muted }]}>{t.stats.essentialDays}</Text>
        <Text testID="tile-essentials-value" style={[styles.wideValue, { color: summary.essentialDays === 0 ? c.muted : c.ink }]}>
          {statValue(summary.essentialDays, f.num)}
        </Text>
      </View>

      <View style={[softCard(c, 20), styles.wide]} testID="stat-compare">
        <View style={[sharedStyles.tileIcon, { backgroundColor: tintOf(sectionColor('stats', c.accent), c.mode === 'dark') }]}>
          <Icon name="stats" size={18} color={sectionColor('stats', c.accent)} strokeWidth={2.1} />
        </View>
        <View style={styles.grow}>
          <Text style={[sharedStyles.tileLabel, { color: c.muted }]}>{t.stats.compare}</Text>
          <Text testID="stat-compare-text" style={[styles.cardText, { color: c.ink }]}>
            {!compare
              ? t.stats.compareNone
              : compare.delta > 0
                ? t.stats.compareUp(compare.delta, prevName)
                : compare.delta < 0
                  ? t.stats.compareDown(-compare.delta, prevName)
                  : t.stats.compareSame(prevName)}
          </Text>
        </View>
        {/* No badge for «same»: the sentence says it, and a dash would read as a minus. */}
        {compare && compare.delta !== 0 ? (
          <Text testID="stat-compare-delta" style={[styles.wideValue, { color: compare.delta > 0 ? c.accent : downColor(c) }]}>
            {`${compare.delta > 0 ? '+' : '−'}${f.num(Math.abs(compare.delta))}`}
          </Text>
        ) : null}
      </View>

      </Deferred>

      <Deferred ready={stage >= 2} height={300} testID="stats-loading-missed">
      <View style={[softCard(c, 20), sharedStyles.block]} testID="stat-weekday">
        <View style={styles.row}>
          <View style={[sharedStyles.tileIcon, { backgroundColor: tintOf(sectionColor('calendar', c.accent), c.mode === 'dark') }]}>
            <Icon name="calendar" size={18} color={sectionColor('calendar', c.accent)} strokeWidth={2.1} />
          </View>
          <View style={styles.grow}>
            <Text style={[sharedStyles.tileLabel, { color: c.muted }]}>{t.stats.bestDay}</Text>
            <Text testID="stat-weekday-text" style={[styles.cardText, { color: c.ink }]}>
              {weekday ? t.stats.bestDayValue(WEEKDAYS[lang][weekday.best.weekday], f.percent(weekday.best.rate)) : t.stats.bestDayNone}
            </Text>
          </View>
        </View>
        {weekday ? <WeekdayBars rates={weekday.rates} best={weekday.best.weekday} tokens={c} lang={lang} pct={f.percent} /> : null}
      </View>

      <View style={[softCard(c, 20), sharedStyles.block]} testID="stat-missed">
        <Text style={[sharedStyles.blockTitle, { color: c.ink }]}>{sinceDate ? t.stats.missedTitleSince(f.gregorian(sinceDate)) : t.stats.mostMissed}</Text>
        {/* Muslim 747 on making up a missed portion: a missed dhikr can be made up below. */}
        <View testID="stat-debt" style={[styles.debt, { backgroundColor: c.accentSoft }]}>
          <Text style={[styles.debtText, !isRtl(lang) && styles.debtLatin, { color: c.mode === 'dark' ? c.ink : c.accent }]}>{t.stats.debtVerse}</Text>
          <Text style={[styles.debtSource, { color: c.muted }]}>{t.stats.debtSource}</Text>
        </View>
        {/* Where counting starts: a day and its first session. */}
        <Pressable testID="missed-since" accessibilityRole="button" onPress={() => setPickingSince(true)} style={[styles.sinceBtn, { borderColor: c.line, backgroundColor: c.bg }]}>
          <Icon name="calendar" size={16} color={sectionColor('calendar', c.accent)} strokeWidth={2.1} />
          <Text style={[styles.cardText, styles.grow, { color: c.ink }]}>
            {since && sinceDate ? t.stats.missedFrom(f.gregorian(sinceDate), t.sessions[since.kind]) : t.stats.missedPick}
          </Text>
          <Chevron direction={rtl ? 'left' : 'right'} size={14} color={c.muted} />
        </Pressable>
        {missed.length === 0 ? <Text style={[sharedStyles.tileLabel, { color: c.muted }]}>{t.stats.missedNone}</Text> : <Text testID="stat-missed-note" style={[sharedStyles.tileLabel, { color: c.muted }]}>{t.stats.missedNote}</Text>}
        {shown.map((m, k) => {
          const i = page * MISSED_PAGE + k;
          return (
          <Pressable
            key={m.index}
            onPress={() => setOpenMissed(m)}
            accessibilityRole="button"
            accessibilityHint={t.stats.missedHint}
            android_ripple={{ color: c.accentSoft }}
            style={({ pressed }) => [styles.missRow, { borderColor: c.line }, pressed && styles.pressed]}
            testID={`stat-missed-${i}`}
          >
            <View style={[styles.missRank, { backgroundColor: c.accentSoft }]}>
              <Text style={[styles.missRankText, { color: c.mode === 'dark' ? c.ink : c.accent }]}>{f.num(i + 1)}</Text>
            </View>
            {/* The count sits under the name, so long names keep the row's width. */}
            <View style={styles.grow}>
              <Text style={[styles.cardText, { color: c.ink }]} numberOfLines={2}>{zikrTitle(m.index, 'm', lang)}</Text>
              <Text style={[sharedStyles.tileLabel, { color: c.muted }]}>{t.stats.missedOf(m.missed, m.of)}</Text>
            </View>
            <Chevron direction={rtl ? 'left' : 'right'} size={14} color={c.muted} />
          </Pressable>
          );
        })}
        {/* Pages: previous on the start side, next on the end side, and where you are. */}
        {pages > 1 ? (
          <View testID="missed-pages" style={styles.pager}>
            <Pressable testID="missed-prev" accessibilityRole="button" accessibilityLabel={t.stats.prevPage} disabled={page === 0} onPress={() => setMissedPage(page - 1)} style={[styles.pageBtn, { backgroundColor: c.bg }, page === 0 && styles.dim]}>
              <Chevron direction={rtl ? 'right' : 'left'} size={16} color={c.ink} />
            </Pressable>
            <View style={styles.pageMid}>
              <Text testID="missed-page" style={[styles.cardText, { color: c.ink }]}>{t.stats.page(f.num(page + 1), f.num(pages))}</Text>
              <View style={styles.pageDots}>
                {Array.from({ length: Math.min(pages, 8) }, (_, d) => (
                  <View key={d} style={[styles.pageDot, { backgroundColor: d === Math.min(page, 7) ? c.accent : c.track, width: d === Math.min(page, 7) ? 14 : 6 }]} />
                ))}
              </View>
            </View>
            <Pressable testID="missed-next" accessibilityRole="button" accessibilityLabel={t.stats.nextPage} disabled={page >= pages - 1} onPress={() => setMissedPage(page + 1)} style={[styles.pageBtn, { backgroundColor: c.bg }, page >= pages - 1 && styles.dim]}>
              <Chevron direction={rtl ? 'left' : 'right'} size={16} color={c.ink} />
            </Pressable>
          </View>
        ) : null}
      </View>

      </Deferred>

      <MissedSinceSheet
        visible={pickingSince}
        value={since}
        today={now}
        onSave={(v) => {
          updateSettings((st) => ({ ...st, missedSince: v }));
          setMissedPage(0);
          setPickingSince(false);
        }}
        onClose={() => setPickingSince(false)}
        tokens={c}
        t={t}
        f={f}
        rtl={rtl}
      />

      <BottomSheet visible={openMissed !== null} onClose={() => setOpenMissed(null)} background={c.card} rtl={rtl} maxHeight="75%" testID="missed-sheet">
        {openMissed ? (
          <>
            <Text style={[sharedStyles.blockTitle, { color: c.ink }]} numberOfLines={2}>{zikrTitle(openMissed.index, 'm', lang)}</Text>
            <Text style={[sharedStyles.tileLabel, { color: c.muted }]}>{`${t.stats.missedDays}${listSep(lang)}${f.outOf(openMissed.missed, openMissed.of)}`}</Text>
            <ScrollView style={styles.missedList} testID="missed-days">
              {openMissed.when.map((w, i) => {
                const [y, mo, d] = w.day.split('-').map(Number);
                return (
                  <Pressable
                    key={`${w.day}-${w.kind}`}
                    accessibilityRole="button"
                    accessibilityHint={t.stats.qadaDayHint}
                    onPress={() => {
                      setOpenMissed(null);
                      setQada({ index: openMissed.index, day: w.day, kind: w.kind, left: w.left });
                    }}
                    style={({ pressed }) => [styles.missedDay, { borderColor: c.line }, pressed && styles.pressed]}
                    testID={`missed-day-${i}`}
                  >
                    <Icon name={w.kind === 'm' ? 'sun' : 'moon'} size={16} color={sectionColor(w.kind === 'm' ? 'sun' : 'moon', c.accent)} strokeWidth={2.1} />
                    <View style={styles.grow}>
                      <Text style={[styles.cardText, { color: c.ink }]}>{f.gregorian(new Date(y, mo - 1, d))}</Text>
                      <Text style={[sharedStyles.tileLabel, { color: c.muted }]}>{t.stats.missedKind[w.kind]}</Text>
                    </View>
                    <Text style={[styles.qadaLeft, { color: c.accent }]}>{f.times(w.left)}</Text>
                    <Chevron direction={rtl ? 'left' : 'right'} size={14} color={c.muted} />
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        ) : null}
      </BottomSheet>

      <QadaSheet
        item={qada}
        onClose={() => setQada(null)}
        onDone={(q) => makeUp(q.day, q.kind, q.index)}
        tokens={c}
        t={t}
        f={f}
        lang={lang}
        rtl={rtl}
        fontSize={Math.min(settings.fontSize, 26)}
      />

      <YearHeatmap cols={heat} tokens={c} rtl={rtl} title={t.stats.year} less={t.stats.less} more={t.stats.more} a11y={t.stats.yearA11y} />
      </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingTop: 8, paddingBottom: 32, gap: 14 },
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18 },
  streakText: { flex: 1, alignItems: 'flex-start' },
  streakValue: { fontFamily: FONTS.bold, fontSize: 30, color: '#FFFFFF' },
  streakZero: { color: '#8B94A6' },
  streakLabel: { fontFamily: FONTS.regular, fontSize: 13, color: '#C5CBD6' },
  streakBest: { fontFamily: FONTS.semibold, fontSize: 13, color: GOLD.light, flexShrink: 1, maxWidth: '45%' },
  calendar: { padding: 14, gap: 8 },
  monthHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthTitle: { fontFamily: FONTS.bold, fontSize: 18 },
  navBtn: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.3 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontFamily: FONTS.medium, fontSize: 11 },
  weekRow: { flexDirection: 'row' },
  cell: { flex: 1, aspectRatio: 1, padding: 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, justifyContent: 'center', paddingTop: 10, marginTop: 2, borderTopWidth: StyleSheet.hairlineWidth },
  tiles: { gap: 10 },
  tilesRow: { flexDirection: 'row', gap: 10 },
  missedList: { flexGrow: 0 },
  sinceBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TOUCH, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  pager: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  pageBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pageMid: { flex: 1, alignItems: 'center', gap: 4 },
  pageDots: { flexDirection: 'row', gap: 4 },
  pageDot: { height: 5, borderRadius: 3 },
  dim: { opacity: 0.3 },
  debt: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  debtText: { fontFamily: FONTS.quranBold, fontSize: 15, lineHeight: 28, textAlign: 'center' },
  debtLatin: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 19, fontStyle: 'italic' },
  debtSource: { fontFamily: FONTS.regular, fontSize: 11, textAlign: 'center' },
  qadaLeft: { fontFamily: FONTS.bold, fontSize: 13 },
  missedDay: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  pressed: { opacity: 0.7 },
  wide: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  // The label keeps a readable width; a long value wraps instead of squeezing it.
  wideLabel: { flexGrow: 1, flexBasis: 0, minWidth: 120 },
  shrink: { flexShrink: 1 },
  wideValue: { fontFamily: FONTS.bold, fontSize: 20 },
  avgHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 4 },
  avgTitle: { fontFamily: FONTS.bold, fontSize: 15, flexShrink: 1 },
  avgReset: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1 },
  avgResetText: { fontFamily: FONTS.bold, fontSize: 13 },
  durationHint: { fontFamily: FONTS.regular, fontSize: 11, marginTop: 2 },
  wideValueSoft: { fontFamily: FONTS.medium, fontSize: 14 },
  cardText: { fontFamily: FONTS.semibold, fontSize: 14 },
  missRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  missRank: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  missRankText: { fontFamily: FONTS.bold, fontSize: 13, includeFontPadding: false },
});
