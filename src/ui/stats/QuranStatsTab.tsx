/**
 * «إحصاءات القرآن» (design أ, 20 Dec): the Quran tab of the statistics. Today's pages against the wird with
 * the minutes, the streak and the day's tasmees; the week's pages; the khatma by its thirty ajza; each sura's
 * share; the tasmee accuracy with the words it stopped at most; and the month's map.
 * Everything is worked out on the phone from its own log (services/quranStats).
 */
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { quranView, type QuranLog } from '../../domain/quranStats';
import { dayKey } from '../../domain/stats';
import { refOf } from '../../domain/wird';
import { GREG_MONTHS, WEEKDAYS, WEEKDAYS_SHORT, listSep } from '../../i18n/format';
import { EMPTY_LOG } from '../../domain/quranStats';
import { loadQuranLog, subscribeQuranLog } from '../../services/quranStats';
import { useApp } from '../../state/AppState';
import { useAyahWords } from '../mushaf/tasmee/TasmeeDetails';
import { suraName } from '../quranUi';
import { FONTS, GOLD, mix, softCard, type Tokens } from '../theme';
import { useUi } from '../useUi';
import { SAT_FIRST, ZERO } from './statsLook';

/** The log, kept up to date while the tab is open. */
export function useQuranLog(load: () => Promise<QuranLog> = loadQuranLog): QuranLog {
  const [log, setLog] = useState<QuranLog>(EMPTY_LOG);
  useEffect(() => {
    let alive = true;
    load().then((l) => alive && setLog(l)).catch(() => undefined);
    const off = subscribeQuranLog((l) => alive && setLog(l));
    return () => {
      alive = false;
      off();
    };
  }, [load]);
  return log;
}

/** Five steps from the empty square to the full accent. */
export const levelColors = (c: Tokens) => [c.line, mix(c.accent, c.card, 0.25), mix(c.accent, c.card, 0.5), mix(c.accent, c.card, 0.75), c.accent];

export function Ring({ share, size, c, children }: { share: number; size: number; c: Tokens; children: React.ReactNode }) {
  const r = size / 2 - 7;
  const len = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.line} strokeWidth={9} fill="none" />
        {share > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={c.accent}
            strokeWidth={9}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${len * Math.min(1, share)} ${len}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.ringIn]}>{children}</View>
    </View>
  );
}

/** The week's bars, Saturday first; today in gold, days to come left empty. */
export function WeekBars({ values, today, c, label, testID }: { values: readonly (number | null)[]; today: number; c: Tokens; label: (wd: number, n: number) => string; testID: string }) {
  const { f, lang } = useUi();
  const max = Math.max(1, ...values.map((v) => v ?? 0));
  return (
    <View style={styles.week} testID={testID}>
      {SAT_FIRST.map((wd, i) => {
        const v = values[i];
        return (
          <View key={wd} style={styles.weekCol} accessible accessibilityLabel={v === null ? WEEKDAYS[lang][wd] : label(wd, v)}>
            <Text style={[styles.weekNum, { color: c.muted }]} maxFontSizeMultiplier={1.3}>{v === null ? ' ' : v === 0 ? ZERO : f.num(v)}</Text>
            <View style={styles.weekTrack}>
              {v !== null ? <View testID={`${testID}-${i}`} style={[styles.weekBar, { height: `${v === 0 ? 4 : Math.max(8, (v / max) * 100)}%`, backgroundColor: i === today ? GOLD.base : c.accent }]} /> : null}
            </View>
            <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} style={[styles.weekDay, { color: i === today ? c.ink : c.muted }, i === today && styles.bold]}>
              {WEEKDAYS_SHORT[lang][wd]}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export function Card({ title, sub, c, children, testID, a11y }: { title: string; sub?: string; c: Tokens; children: React.ReactNode; testID: string; a11y?: string }) {
  return (
    <View style={[softCard(c, 20), styles.card]} testID={testID} accessible={!!a11y} accessibilityLabel={a11y}>
      <View style={styles.cardHead}>
        <Text accessibilityRole="header" style={[styles.cardTitle, { color: c.ink }]}>{title}</Text>
        {sub ? <Text style={[styles.cardSub, { color: c.muted }]}>{sub}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export function QuranStatsTab({ load }: { load?: () => Promise<QuranLog> } = {}) {
  const { now, settings, quran } = useApp();
  const { t, f, lang, tokens: c } = useUi();
  const s = t.qstats;
  const log = useQuranLog(load);
  const ts = settings.quran.tasmee;
  const view = useMemo(
    () => quranView({ log, now, plan: settings.wird.plan, history: ts.history, weak: ts.weak, done: ts.done }),
    [log, now, settings.wird.plan, ts.history, ts.weak, ts.done],
  );
  const gs = useMemo(() => [...new Set(view.weak.map((w) => w.g))], [view.weak]);
  const words = useAyahWords(quran, gs);
  const todayIdx = (now.getDay() + 1) % 7;
  const { today, streak } = view;
  const share = today.target ? today.pages / today.target : today.pages > 0 ? 1 : 0;
  const lc = levelColors(c);
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const lead = SAT_FIRST.indexOf(first.getDay());
  const todayKey = dayKey(now);
  const activeDays = view.month.filter((l) => l > 0).length;

  return (
    <View style={styles.wrap} testID="qstats">
      <View style={[softCard(c, 20), styles.today]} testID="qstats-today">
        <View accessible accessibilityLabel={`${s.pages(today.pages)}${today.target ? `${t.common.comma}${s.ofWird(today.target)}` : ''}`}>
          <Ring share={share} size={112} c={c}>
            <Text testID="qstats-pages" style={[styles.ringNum, { color: c.ink }]} maxFontSizeMultiplier={1.2}>{today.pages === 0 ? ZERO : f.num(today.pages)}</Text>
            <Text style={[styles.ringUnit, { color: c.ink }]} maxFontSizeMultiplier={1.2}>{s.pagesShort(today.pages)}</Text>
          </Ring>
          <Text numberOfLines={2} maxFontSizeMultiplier={1.2} style={[styles.ringSub, { color: c.muted }]}>{today.target ? s.ofWird(today.target) : s.noWird}</Text>
        </View>
        <View style={styles.minis}>
          {(
            [
              ['minutes', today.minutes, s.minutes],
              ['streak', streak.current, s.streak],
              ['tasmee', today.tasmee, s.tasmeeToday],
            ] as const
          ).map(([k, n, label]) => (
            <View key={k} testID={`qstats-${k}`} style={[styles.mini, { backgroundColor: c.cardAlt }]} accessible accessibilityLabel={t.stats.valueA11y(label, n === 0 ? t.stats.zeroA11y : f.num(n))}>
              <Text style={[styles.miniNum, { color: n === 0 ? c.muted : c.accent }]} maxFontSizeMultiplier={1.2}>{n === 0 ? ZERO : f.num(n)}</Text>
              <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.2} style={[styles.miniLabel, { color: c.muted }]}>{label}</Text>
            </View>
          ))}
        </View>
        {today.listen.minutes > 0 ? (
          <Text testID="qstats-listen" maxFontSizeMultiplier={1.3} style={[styles.listen, { color: c.muted }]}>
            {s.listenToday(today.listen.minutes, today.listen.pages)}
          </Text>
        ) : null}
      </View>
      <Text testID="qstats-best" style={[styles.best, { color: c.muted }]}>{s.best(streak.best)}</Text>

      <Card title={s.week} c={c} testID="qstats-week">
        <WeekBars values={view.week} today={todayIdx} c={c} testID="qstats-week-bars" label={(wd, n) => s.weekDayA11y(WEEKDAYS[lang][wd], n)} />
      </Card>

      <Card title={s.khatma} sub={s.khatmaSub(f.percent(view.khatma.progress * 100), view.khatma.juz)} c={c} testID="qstats-khatma">
        <View style={styles.juz}>
          {[0, 10, 20].map((row) => (
            <View key={row} style={styles.juzRow}>
              {view.khatma.fills.slice(row, row + 10).map((v, k) => {
                const i = row + k;
                return (
            <View
              key={i}
              testID={`qstats-juz-${i + 1}`}
              accessible
              accessibilityLabel={s.juzA11y(i + 1, f.percent(v * 100))}
              style={[styles.juzCell, { backgroundColor: v >= 1 ? c.accent : c.cardAlt }]}
            >
              {v > 0 && v < 1 ? <View style={[styles.juzPart, { width: `${Math.round(v * 100)}%`, backgroundColor: GOLD.base }]} /> : null}
              <Text maxFontSizeMultiplier={1.15} style={[styles.juzNum, { color: v >= 1 ? c.onAccent : c.ink }]}>{f.num(i + 1)}</Text>
            </View>
                );
              })}
            </View>
          ))}
        </View>
        {view.khatma.fromPlan ? null : <Text style={[styles.hint, { color: c.muted }]}>{s.khatmaPages}</Text>}
      </Card>

      <Card title={s.suras} c={c} testID="qstats-suras">
        {view.suras.length === 0 ? <Text style={[styles.hint, { color: c.muted }]}>{s.surasNone}</Text> : null}
        {view.suras.slice(0, 5).map((x) => (
          <View key={x.sura} style={styles.suraRow} testID={`qstats-sura-${x.sura}`} accessible accessibilityLabel={s.suraA11y(suraName(x.sura, lang), f.percent(x.share * 100))}>
            <Text numberOfLines={2} maxFontSizeMultiplier={1.2} style={[styles.suraName, { color: c.ink }]}>{suraName(x.sura, lang)}</Text>
            <View style={[styles.suraTrack, { backgroundColor: c.cardAlt }]}>
              <View style={[styles.suraBar, { width: `${Math.max(3, Math.round(x.share * 100))}%`, backgroundColor: c.accent }]} />
            </View>
            <Text style={[styles.suraPct, { color: c.muted }]}>{f.percent(x.share * 100)}</Text>
          </View>
        ))}
      </Card>

      <Card
        title={s.accuracy}
        sub={view.accuracy.length ? s.lastSessions(view.accuracy.length) : undefined}
        c={c}
        testID="qstats-accuracy"
      >
        {view.accuracy.length === 0 ? (
          <Text style={[styles.hint, { color: c.muted }]}>{s.accuracyNone}</Text>
        ) : (
          <>
            <Trend values={view.accuracy} c={c} a11y={s.accuracyA11y(view.accuracy.map((a) => f.percent(a)).join(listSep(lang)))} last={f.percent(view.accuracy[view.accuracy.length - 1])} />
            <Text style={[styles.hint, { color: c.muted }]}>{s.accuracyHint}</Text>
          </>
        )}
        {view.weak.length ? (
          <View style={styles.weak} testID="qstats-weak">
            <Text style={[styles.weakTitle, { color: c.ink }]}>{s.weak}</Text>
            {view.weak.map((w, i) => {
              const text = words?.get(w.g)?.[w.w]?.text;
              const r = refOf(w.g);
              return (
                <View key={`${w.g}:${w.w}`} style={[styles.weakRow, { borderColor: c.line }]} testID={`qstats-weak-${i}`}>
                  <Text testID="quran-word" accessibilityLanguage="ar" style={[styles.weakWord, { color: c.ink }]} maxFontSizeMultiplier={1.3}>{text ?? ' '}</Text>
                  <Text style={[styles.weakRef, { color: c.muted }]}>{s.weakRef(suraName(r.sura, lang), r.aya)}</Text>
                  <Text style={[styles.weakN, { color: c.mode === 'dark' ? '#E58A82' : '#B3443C' }]}>{f.times(w.n)}</Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </Card>

      <Card title={GREG_MONTHS[lang][now.getMonth()]} c={c} testID="qstats-month" a11y={s.monthA11y(GREG_MONTHS[lang][now.getMonth()], activeDays)}>
        <View style={styles.heatHead}>
          {SAT_FIRST.map((d) => (
            <Text key={d} style={[styles.heatDay, { color: c.muted }]} maxFontSizeMultiplier={1.2}>{WEEKDAYS_SHORT[lang][d]}</Text>
          ))}
        </View>
        <View style={styles.heat}>
          {Array.from({ length: lead }, (_, i) => (
            <View key={`pad-${i}`} style={styles.heatCell} />
          ))}
          {view.month.map((lvl, i) => {
            const key = dayKey(new Date(now.getFullYear(), now.getMonth(), i + 1));
            const future = key > todayKey;
            return (
              <View key={key} style={styles.heatCell}>
                <View testID={`qstats-day-${key}`} style={[styles.heatBox, { backgroundColor: future ? 'transparent' : lc[lvl], borderColor: key === todayKey ? GOLD.deep : future ? c.line : 'transparent' }]} />
              </View>
            );
          })}
        </View>
        <View style={styles.legend}>
          <Text style={[styles.legendText, { color: c.muted }]}>{t.stats.less}</Text>
          {lc.map((col, i) => (
            <View key={i} style={[styles.legendBox, { backgroundColor: col }]} />
          ))}
          <Text style={[styles.legendText, { color: c.muted }]}>{t.stats.more}</Text>
        </View>
      </Card>

      <Text testID="qstats-rule" style={[styles.hint, styles.rule, { color: c.muted }]}>{s.rule}</Text>
    </View>
  );
}

function Trend({ values, c, a11y, last }: { values: readonly number[]; c: Tokens; a11y: string; last: string }) {
  const [w, setW] = useState(0);
  const h = 72;
  const lo = Math.min(50, ...values);
  const x = (i: number) => (values.length === 1 ? w / 2 : 10 + (i * (w - 20)) / (values.length - 1));
  const y = (v: number) => h - 8 - ((v - lo) / Math.max(1, 100 - lo)) * (h - 18);
  return (
    <View style={styles.trendRow}>
      <Text testID="qstats-accuracy-last" style={[styles.trendLast, { color: c.accent }]}>{last}</Text>
      <View style={styles.grow} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={a11y} testID="qstats-trend">
        {w > 0 ? (
          <Svg width={w} height={h}>
            <Line x1={0} y1={h - 8} x2={w} y2={h - 8} stroke={c.line} strokeWidth={1} />
            {values.length > 1 ? <Polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" /> : null}
            {values.map((v, i) => (
              <Circle key={i} cx={x(i)} cy={y(v)} r={3.5} fill={i === values.length - 1 ? GOLD.base : c.accent} />
            ))}
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  grow: { flex: 1 },
  bold: { fontFamily: FONTS.bold },
  today: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, flexWrap: 'wrap' },
  ringIn: { alignItems: 'center', justifyContent: 'center' },
  listen: { width: '100%', fontFamily: FONTS.medium, fontSize: 12.5, textAlign: 'center' },
  ringNum: { fontFamily: FONTS.bold, fontSize: 26 },
  ringUnit: { fontFamily: FONTS.semibold, fontSize: 13 },
  ringSub: { fontFamily: FONTS.regular, fontSize: 11.5, textAlign: 'center', maxWidth: 112, marginTop: 4 },
  minis: { flex: 1, minWidth: 180, flexDirection: 'row', gap: 6 },
  mini: { flex: 1, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 4, alignItems: 'center', gap: 2 },
  miniNum: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 26 },
  miniLabel: { fontFamily: FONTS.regular, fontSize: 11, textAlign: 'center' },
  best: { fontFamily: FONTS.medium, fontSize: 12.5, marginTop: -6, paddingHorizontal: 6 },
  card: { padding: 14, gap: 10 },
  cardHead: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8 },
  cardTitle: { fontFamily: FONTS.bold, fontSize: 15 },
  cardSub: { fontFamily: FONTS.regular, fontSize: 12 },
  hint: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 19 },
  rule: { paddingHorizontal: 6 },
  week: { flexDirection: 'row', gap: 6, height: 128 },
  weekCol: { flex: 1, alignItems: 'center', gap: 4 },
  weekNum: { fontFamily: FONTS.medium, fontSize: 11 },
  weekTrack: { flex: 1, width: '62%', justifyContent: 'flex-end' },
  weekBar: { width: '100%', borderRadius: 7 },
  weekDay: { fontFamily: FONTS.medium, fontSize: 10.5 },
  juz: { gap: 4 },
  juzRow: { flexDirection: 'row', gap: 4 },
  juzCell: { flex: 1, aspectRatio: 1.15, borderRadius: 7, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  juzPart: { position: 'absolute', top: 0, bottom: 0, start: 0 },
  juzNum: { fontFamily: FONTS.semibold, fontSize: 11 },
  suraRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  suraName: { fontFamily: FONTS.semibold, fontSize: 13.5, width: '36%' },
  suraTrack: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  suraBar: { height: '100%', borderRadius: 4 },
  suraPct: { fontFamily: FONTS.medium, fontSize: 12, minWidth: 44, textAlign: 'center' },
  trendRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  trendLast: { fontFamily: FONTS.bold, fontSize: 22 },
  weak: { gap: 2, marginTop: 4 },
  weakTitle: { fontFamily: FONTS.semibold, fontSize: 13, marginBottom: 2 },
  weakRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth },
  weakWord: { fontFamily: FONTS.mushaf, fontSize: 22, lineHeight: 40 },
  weakRef: { fontFamily: FONTS.regular, fontSize: 12, flex: 1 },
  weakN: { fontFamily: FONTS.bold, fontSize: 13 },
  heatHead: { flexDirection: 'row' },
  heatDay: { flex: 1, textAlign: 'center', fontFamily: FONTS.medium, fontSize: 10.5 },
  heat: { flexDirection: 'row', flexWrap: 'wrap' },
  heatCell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 3 },
  heatBox: { flex: 1, borderRadius: 7, borderWidth: 1.5 },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  legendText: { fontFamily: FONTS.regular, fontSize: 11 },
  legendBox: { width: 12, height: 12, borderRadius: 3 },
});
