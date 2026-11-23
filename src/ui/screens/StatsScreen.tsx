/**
 * Statistics: a month calendar where each day fills like the shield (half for
 * the morning azkar, full once the evening is done too), streaks, totals, a
 * comparison with last month, the best weekday, the most missed azkar and the
 * whole last year as a heatmap.
 */
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Rect } from 'react-native-svg';
import {
  dayFill,
  dayKey,
  dayProgress,
  monthComparison,
  monthGrid,
  monthSummary,
  mostMissed,
  previousMonth,
  streaks,
  toWeeks,
  weekdayRates,
  yearHeatmap,
  type DayFill,
  type HeatCell,
  type StatsData,
} from '../../domain/stats';
import { GREG_MONTHS, WEEKDAYS, WEEKDAYS_SHORT } from '../../i18n/format';
import { zikrTitle } from '../../i18n/zikr';
import { useApp } from '../../state/AppState';
import { Chevron } from '../components/Chevron';
import { Icon, type IconName } from '../components/Icon';
import { Sapphire } from '../components/Sapphire';
import { FONTS, GOLD, MIN_TOUCH, softCard, type Tokens } from '../theme';
import { useUi } from '../useUi';

const EMPTY: StatsData = { sessions: [], extras: {} };
const SAT_FIRST = [6, 0, 1, 2, 3, 4, 5];

export function StatsScreen() {
  const { stats, statsVersion, now } = useApp();
  const { t, f, lang, rtl, tokens: c } = useUi();
  const [month, setMonth] = useState(() => ({ y: now.getFullYear(), m: now.getMonth() }));
  const [data, setData] = useState<StatsData>(EMPTY);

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

  const today = dayKey(now);
  const weeks = useMemo(() => toWeeks(monthGrid(month.y, month.m)), [month]);
  const summary = monthSummary(month.y, month.m, now, data);
  const streak = streaks(today, data.sessions);
  const isCurrent = month.y === now.getFullYear() && month.m === now.getMonth();
  const shift = (d: 1 | -1) => setMonth(({ y, m }) => (m + d < 0 ? { y: y - 1, m: 11 } : m + d > 11 ? { y: y + 1, m: 0 } : { y, m: m + d }));
  const finish = summary.avgMorningFinish;
  const finishLabel = finish === null ? t.stats.noFinish : f.clock(new Date(2000, 0, 1, Math.floor(finish / 60), finish % 60));
  const compare = monthComparison(month.y, month.m, now, data);
  const prevName = GREG_MONTHS[lang][previousMonth(month.y, month.m).m];
  const weekday = weekdayRates(today, data.sessions);
  const monthFrom = dayKey(new Date(month.y, month.m, 1));
  const monthTo = dayKey(new Date(month.y, month.m + 1, 0));
  const missed = mostMissed(data.sessions, monthFrom, monthTo);
  const heat = useMemo(() => yearHeatmap(now, data.sessions), [now, data]);

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content} testID="stats-screen">
      <View style={[softCard(c), styles.streak, { backgroundColor: c.showcase }]} testID="streak-card">
        <Icon name="flame" size={34} color={GOLD.base} fill={GOLD.base} />
        <View style={styles.grow}>
          <Text testID="streak-value" style={styles.streakValue}>{f.num(streak.current)}</Text>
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
                const fill = key > today ? 'none' : dayFill(key, data.sessions);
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
        <View style={styles.legend}>
          <Legend tokens={c} fill="morning" label={t.stats.legendMorning} />
          <Legend tokens={c} fill="evening" label={t.stats.legendEvening} />
          <Legend tokens={c} fill="full" label={t.stats.legendFull} />
          <Legend tokens={c} fill="none" label={t.stats.legendNone} />
        </View>
      </View>

      <View style={styles.tiles}>
        <Tile tokens={c} icon="check" label={t.stats.today} value={f.percent(dayProgress(today, data.sessions))} testID="tile-today" />
        <Tile tokens={c} icon="calendar" label={t.stats.fullDays} value={f.num(summary.fullDays)} testID="tile-full" />
        <Tile tokens={c} icon="sun" label={t.stats.morningDays} value={f.num(summary.morningDays)} testID="tile-morning" />
        <Tile tokens={c} icon="moon" label={t.stats.eveningDays} value={f.num(summary.eveningDays)} testID="tile-evening" />
        <Tile tokens={c} icon="azkar" label={t.stats.taps} value={f.num(summary.taps)} testID="tile-taps" />
        <Tile tokens={c} icon="plus" label={t.stats.extras} value={f.num(summary.extras)} testID="tile-extras" />
      </View>
      <View style={[softCard(c, 20), styles.wide]} testID="tile-finish">
        <Icon name="sun" size={22} color={c.accent} />
        <Text style={[styles.tileLabel, styles.grow, { color: c.muted }]}>{t.stats.morningFinish}</Text>
        <Text style={[styles.tileValue, { color: c.ink }]}>{finishLabel}</Text>
      </View>
      <View style={[softCard(c, 20), styles.wide]} testID="tile-essentials">
        <Sapphire size={22} radiant={false} idPrefix="stats-gem" />
        <Text style={[styles.tileLabel, styles.grow, { color: c.muted }]}>{t.stats.essentialDays}</Text>
        <Text testID="tile-essentials-value" style={[styles.tileValue, { color: c.ink }]}>{f.num(summary.essentialDays)}</Text>
      </View>

      <View style={[softCard(c, 20), styles.wide]} testID="stat-compare">
        <View style={[styles.tileIcon, { backgroundColor: c.accentSoft }]}>
          <Icon name="stats" size={18} color={c.accent} />
        </View>
        <View style={styles.grow}>
          <Text style={[styles.tileLabel, { color: c.muted }]}>{t.stats.compare}</Text>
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
        {compare ? (
          <Text testID="stat-compare-delta" style={[styles.tileValue, { color: compare.delta > 0 ? c.accent : compare.delta < 0 ? DOWN : c.muted }]}>
            {`${compare.delta > 0 ? '+' : compare.delta < 0 ? '−' : ''}${f.num(Math.abs(compare.delta))}`}
          </Text>
        ) : null}
      </View>

      <View style={[softCard(c, 20), styles.wide]} testID="stat-weekday">
        <View style={[styles.tileIcon, { backgroundColor: c.accentSoft }]}>
          <Icon name="calendar" size={18} color={c.accent} />
        </View>
        <View style={styles.grow}>
          <Text style={[styles.tileLabel, { color: c.muted }]}>{t.stats.bestDay}</Text>
          <Text testID="stat-weekday-text" style={[styles.cardText, { color: c.ink }]}>
            {weekday ? t.stats.bestDayValue(WEEKDAYS[lang][weekday.best.weekday], f.percent(weekday.best.rate)) : t.stats.bestDayNone}
          </Text>
        </View>
      </View>
      {weekday ? <WeekdayBars rates={weekday.rates} best={weekday.best.weekday} tokens={c} lang={lang} pct={f.percent} /> : null}

      <View style={[softCard(c, 20), styles.block]} testID="stat-missed">
        <Text style={[styles.blockTitle, { color: c.ink }]}>{t.stats.mostMissed}</Text>
        {missed.length === 0 ? <Text style={[styles.tileLabel, { color: c.muted }]}>{t.stats.missedNone}</Text> : null}
        {missed.map((m, i) => (
          <View key={m.index} style={[styles.missRow, { borderColor: c.line }]} testID={`stat-missed-${i}`}>
            <Text style={[styles.missRank, { color: c.accent }]}>{f.num(i + 1)}</Text>
            <Text style={[styles.cardText, styles.grow, { color: c.ink }]} numberOfLines={2}>{zikrTitle(m.index, 'm', lang)}</Text>
            <Text style={[styles.tileLabel, { color: c.muted }]}>{t.stats.missedOf(m.missed, m.of)}</Text>
          </View>
        ))}
      </View>

      <YearHeatmap cols={heat} tokens={c} rtl={rtl} title={t.stats.year} less={t.stats.less} more={t.stats.more} a11y={t.stats.yearA11y} />
    </ScrollView>
  );
}

const DOWN = '#C2554D';

function WeekdayBars({ rates, best, tokens: c, lang, pct }: { rates: { weekday: number; rate: number }[]; best: number; tokens: Tokens; lang: 'ar' | 'en'; pct: (n: number) => string }) {
  return (
    <View style={[softCard(c, 20), styles.bars]} testID="stat-weekday-bars">
      {SAT_FIRST.map((wd) => {
        const r = rates[wd];
        return (
          <View key={wd} style={styles.barCol} accessible accessibilityLabel={`${WEEKDAYS[lang][wd]} ${pct(r.rate)}`}>
            <View style={[styles.barTrack, { backgroundColor: c.bg }]}>
              <View style={[styles.barFill, { height: `${Math.max(r.rate, 3)}%`, backgroundColor: wd === best ? c.accent : c.accentSoft }]} />
            </View>
            <Text style={[styles.barLabel, { color: wd === best ? c.ink : c.muted }]}>{WEEKDAYS_SHORT[lang][wd]}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** Empty squares in the heatmap and the calendar (future days are not drawn). */
function emptyColor(c: Tokens) {
  return c.line;
}

const HEAT_GAP = 2;

/** The last year as one small SVG: a column per week, newest at the reading end. */
function YearHeatmap({ cols, tokens: c, rtl, title, less, more, a11y }: { cols: HeatCell[][]; tokens: Tokens; rtl: boolean; title: string; less: string; more: string; a11y: (full: number, partial: number) => string }) {
  const [w, setW] = useState(0);
  const cell = w ? (w - HEAT_GAP * (cols.length - 1)) / cols.length : 0;
  const h = cell * 7 + HEAT_GAP * 6;
  const all = cols.flat();
  const full = all.filter((d) => d.fill === 'full').length;
  const partial = all.filter((d) => d.fill === 'morning' || d.fill === 'evening').length;
  return (
    <View style={[softCard(c, 20), styles.block]} testID="stat-year">
      <Text style={[styles.blockTitle, { color: c.ink }]}>{title}</Text>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={a11y(full, partial)} testID="stat-year-map">
        {w > 0 ? (
          <Svg width={w} height={h}>
            {cols.map((col, ci) =>
              col.map((d, ri) => {
                if (d.fill === null) return null;
                const x = (rtl ? cols.length - 1 - ci : ci) * (cell + HEAT_GAP);
                const y = ri * (cell + HEAT_GAP);
                const half = cell / 2;
                const m = d.fill === 'morning' || d.fill === 'full';
                const e = d.fill === 'evening' || d.fill === 'full';
                return (
                  <G key={d.day}>
                    <Rect x={x} y={y} width={cell} height={cell} fill={emptyColor(c)} />
                    {e ? <Rect x={x} y={y} width={cell} height={half} fill={c.sessionFill.e} /> : null}
                    {m ? <Rect x={x} y={y + half} width={cell} height={half} fill={c.sessionFill.m} /> : null}
                  </G>
                );
              }),
            )}
          </Svg>
        ) : null}
      </View>
      <View style={styles.heatLegend}>
        <Text style={[styles.legendText, { color: c.muted }]}>{less}</Text>
        {(['none', 'morning', 'evening', 'full'] as const).map((k) => (
          <View key={k} style={styles.heatSwatch}>
            <FillLayers fill={k} tokens={c} />
          </View>
        ))}
        <Text style={[styles.legendText, { color: c.muted }]}>{more}</Text>
      </View>
    </View>
  );
}

/**
 * The two halves of a day: the morning fills the bottom half in gold, the
 * evening the top half in night black (moon silver in dark mode).
 */
function FillLayers({ fill, tokens: c, testID }: { fill: DayFill; tokens: Tokens; testID?: string }) {
  const m = fill === 'morning' || fill === 'full';
  const e = fill === 'evening' || fill === 'full';
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: emptyColor(c) }]} />
      {e ? <View testID={testID ? `${testID}-evening` : undefined} style={[styles.half, styles.top, { backgroundColor: c.sessionFill.e }]} /> : null}
      {m ? <View testID={testID ? `${testID}-morning` : undefined} style={[styles.half, styles.bottom, { backgroundColor: c.sessionFill.m }]} /> : null}
    </>
  );
}

/** A day cell: gold bottom half for the morning, dark top half for the evening. */
function DayCell({ label, fill, today, future, tokens: c, a11y, testID }: { label: string; fill: DayFill; today: boolean; future: boolean; tokens: Tokens; a11y: string; testID: string }) {
  const ink = fill === 'full' ? c.sessionFill.onE : c.ink;
  const halo = fill === 'full' ? c.sessionFill.e : c.bg;
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={a11y}
      style={[styles.day, { borderColor: today ? c.accent : 'transparent', opacity: future ? 0.4 : 1 }]}
    >
      {future ? <View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]} /> : <FillLayers fill={fill} tokens={c} testID={`${testID}-fill`} />}
      <Text style={[styles.dayText, { color: ink, textShadowColor: halo }, today && styles.bold]}>{label}</Text>
    </View>
  );
}

function Legend({ tokens: c, fill, label }: { tokens: Tokens; fill: DayFill; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={styles.legendBox}>
        <FillLayers fill={fill} tokens={c} />
      </View>
      <Text style={[styles.legendText, { color: c.muted }]}>{label}</Text>
    </View>
  );
}

function Tile({ tokens: c, icon, label, value, testID }: { tokens: Tokens; icon: IconName; label: string; value: string; testID: string }) {
  return (
    <View testID={testID} style={[softCard(c, 20), styles.tile]}>
      <View style={[styles.tileIcon, { backgroundColor: c.accentSoft }]}>
        <Icon name={icon} size={18} color={c.accent} />
      </View>
      <Text testID={`${testID}-value`} style={[styles.tileValue, { color: c.ink }]}>{value}</Text>
      <Text style={[styles.tileLabel, { color: c.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingTop: 8, paddingBottom: 32, gap: 14 },
  grow: { flex: 1 },
  bold: { fontFamily: FONTS.bold },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18 },
  streakValue: { fontFamily: FONTS.bold, fontSize: 30, color: '#FFFFFF' },
  streakLabel: { fontFamily: FONTS.regular, fontSize: 13, color: '#C5CBD6' },
  streakBest: { fontFamily: FONTS.semibold, fontSize: 13, color: GOLD.light },
  calendar: { padding: 14, gap: 8 },
  monthHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthTitle: { fontFamily: FONTS.bold, fontSize: 18 },
  navBtn: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.3 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontFamily: FONTS.medium, fontSize: 11 },
  weekRow: { flexDirection: 'row' },
  cell: { flex: 1, aspectRatio: 1, padding: 3 },
  day: { flex: 1, borderRadius: 10, borderWidth: 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  half: { position: 'absolute', start: 0, end: 0, height: '50%' },
  top: { top: 0 },
  bottom: { bottom: 0 },
  dayText: { fontFamily: FONTS.medium, fontSize: 13, textShadowRadius: 4, textShadowOffset: { width: 0, height: 0 } },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center', paddingTop: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendBox: { width: 16, height: 16, borderRadius: 4, overflow: 'hidden' },
  legendText: { fontFamily: FONTS.regular, fontSize: 12 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '31%', flexGrow: 1, padding: 12, gap: 4 },
  tileIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tileValue: { fontFamily: FONTS.bold, fontSize: 20 },
  tileLabel: { fontFamily: FONTS.regular, fontSize: 12 },
  wide: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  cardText: { fontFamily: FONTS.semibold, fontSize: 14 },
  block: { padding: 14, gap: 8 },
  blockTitle: { fontFamily: FONTS.bold, fontSize: 15 },
  missRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  missRank: { fontFamily: FONTS.bold, fontSize: 16, width: 18, textAlign: 'center' },
  bars: { flexDirection: 'row', gap: 8, padding: 14, height: 140 },
  barCol: { flex: 1, alignItems: 'center', gap: 6 },
  barTrack: { flex: 1, width: '70%', borderRadius: 8, overflow: 'hidden', justifyContent: 'flex-end' },
  barFill: { width: '100%', borderRadius: 8 },
  barLabel: { fontFamily: FONTS.medium, fontSize: 11 },
  heatLegend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  heatSwatch: { width: 10, height: 10, borderRadius: 2, overflow: 'hidden' },
});
