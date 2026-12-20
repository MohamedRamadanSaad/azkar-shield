/** «التسبيح» in the statistics (design أ): today's, this month's and all the misbaha's counts, and the week. */
import { StyleSheet, View } from 'react-native';
import { countsBetween, type MisbahaState } from '../../domain/misbaha';
import { dayKey } from '../../domain/stats';
import { WEEKDAYS } from '../../i18n/format';
import { useUi } from '../useUi';
import { Card, WeekBars } from './QuranStatsTab';
import { Tile } from './StatsParts';

export function MisbahaStatsTab({ beads, now }: { beads: Pick<MisbahaState, 'daily'>; now: Date }) {
  const { t, f, lang, tokens: c } = useUi();
  const s = t.qstats;
  const today = dayKey(now);
  const sinceSat = (now.getDay() + 1) % 7;
  const week = Array.from({ length: 7 }, (_, i) => (i > sinceSat ? null : beads.daily[dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i - sinceSat))] ?? 0));
  const month = countsBetween(beads, dayKey(new Date(now.getFullYear(), now.getMonth(), 1)), dayKey(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
  const all = Object.values(beads.daily).reduce((a, n) => a + n, 0);
  const spoken = (n: number, format: (n: number) => string) => (n === 0 ? t.stats.zeroA11y : format(n));
  return (
    <View style={styles.wrap} testID="mstats">
      <View style={styles.row}>
        <Tile tokens={c} icon="misbaha" label={s.beadsToday} n={beads.daily[today] ?? 0} format={f.num} spoken={spoken} valueA11y={t.stats.valueA11y} testID="mstats-today" />
        <Tile tokens={c} icon="calendar" label={s.beadsMonth} n={month} format={f.num} spoken={spoken} valueA11y={t.stats.valueA11y} testID="mstats-month" />
        <Tile tokens={c} icon="stats" label={s.beadsAll} n={all} format={f.num} spoken={spoken} valueA11y={t.stats.valueA11y} testID="mstats-all" />
      </View>
      <Card title={s.beadsWeek} c={c} testID="mstats-week">
        <WeekBars values={week} today={sinceSat} c={c} testID="mstats-week-bars" label={(wd, n) => s.beadsDayA11y(WEEKDAYS[lang][wd], n)} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  row: { flexDirection: 'row', gap: 10 },
});
