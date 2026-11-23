/**
 * Statistics: a month calendar where each day fills like the shield (half for
 * the morning azkar, full once the evening is done too), streaks and totals.
 */
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { dayFill, dayKey, monthGrid, monthSummary, streaks, type DayFill, type StatsData } from '../../domain/stats';
import { GREG_MONTHS, WEEKDAYS_SHORT } from '../../i18n/format';
import { useApp } from '../../state/AppState';
import { Chevron } from '../components/Chevron';
import { Icon, type IconName } from '../components/Icon';
import { FONTS, GOLD, MIN_TOUCH, NIGHT, softCard, type Tokens } from '../theme';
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
    // Load a year back for streaks; the month view filters its own days.
    const from = dayKey(new Date(now.getFullYear() - 1, now.getMonth(), 1));
    stats.load(from, dayKey(new Date(now.getFullYear(), now.getMonth() + 2, 0))).then((d) => alive && setData(d)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [stats, statsVersion, now]);

  const today = dayKey(now);
  const grid = useMemo(() => monthGrid(month.y, month.m), [month]);
  const summary = monthSummary(month.y, month.m, now, data);
  const streak = streaks(today, data.sessions);
  const isCurrent = month.y === now.getFullYear() && month.m === now.getMonth();
  const shift = (d: 1 | -1) => setMonth(({ y, m }) => (m + d < 0 ? { y: y - 1, m: 11 } : m + d > 11 ? { y: y + 1, m: 0 } : { y, m: m + d }));
  const finish = summary.avgMorningFinish;
  const finishLabel = finish === null ? t.stats.noFinish : f.clock(new Date(2000, 0, 1, Math.floor(finish / 60), finish % 60));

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
        <View style={styles.grid}>
          {grid.map((d, i) => {
            if (!d) return <View key={`pad-${i}`} style={styles.cell} />;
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
        <View style={styles.legend}>
          <Legend tokens={c} fill="morning" label={t.stats.legendMorning} />
          <Legend tokens={c} fill="full" label={t.stats.legendFull} />
          <Legend tokens={c} fill="none" label={t.stats.legendNone} />
        </View>
      </View>

      <View style={styles.tiles}>
        <Tile tokens={c} icon="check" label={t.stats.completion} value={f.percent(summary.completion)} testID="tile-completion" />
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
    </ScrollView>
  );
}

function fillColor(fill: DayFill, c: Tokens) {
  return fill === 'evening' ? NIGHT.accent : c.accent;
}

/** A day that fills from the bottom like the shield: half for one session, full for both. */
function DayCell({ label, fill, today, future, tokens: c, a11y, testID }: { label: string; fill: DayFill; today: boolean; future: boolean; tokens: Tokens; a11y: string; testID: string }) {
  const level = fill === 'full' ? 1 : fill === 'none' ? 0 : 0.5;
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={a11y}
      style={[styles.day, { backgroundColor: c.bg, borderColor: today ? c.accent : 'transparent', opacity: future ? 0.4 : 1 }]}
    >
      {level > 0 ? <View testID={`${testID}-fill`} style={[styles.dayFill, { height: `${level * 100}%`, backgroundColor: fillColor(fill, c) }]} /> : null}
      <Text style={[styles.dayText, { color: level === 1 ? c.onAccent : c.ink }, today && styles.bold]}>{label}</Text>
    </View>
  );
}

function Legend({ tokens: c, fill, label }: { tokens: Tokens; fill: DayFill; label: string }) {
  const level = fill === 'full' ? 1 : fill === 'none' ? 0 : 0.5;
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendBox, { backgroundColor: c.bg }]}>
        {level > 0 ? <View style={[styles.dayFill, { height: `${level * 100}%`, backgroundColor: fillColor(fill, c) }]} /> : null}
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
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 3 },
  day: { flex: 1, borderRadius: 10, borderWidth: 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  dayFill: { position: 'absolute', start: 0, end: 0, bottom: 0 },
  dayText: { fontFamily: FONTS.medium, fontSize: 13 },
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
});
