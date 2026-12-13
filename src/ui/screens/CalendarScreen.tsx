/**
 * Hijri and Gregorian calendar. Either calendar can lead the grid; every day
 * shows both numbers with their era letter («هـ» / «م») and occasion dots.
 * Tapping a day opens a tooltip pointing at it with that day's occasions.
 * The grid is built as explicit week rows (seven equal flex cells each), so
 * every weekday column, Friday included, always fits on one line. Occasions are computed on the device from
 * the Umm al-Qura calendar.
 */
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getHijriMonthStarts, hijriMonthDays, monthKey, shiftHijriMonth, toHijri } from '../../domain/hijri';
import { eventsOn, nextOccasion, type EventKind } from '../../domain/islamicEvents';
import { dayKey, toWeeks } from '../../domain/stats';
import { ERA, ERA_SHORT, GREG_MONTHS, HIJRI_MONTHS, WEEKDAYS_SHORT } from '../../i18n/format';
import { useApp } from '../../state/AppState';
import { tintHijriYear } from '../components/HijriYear';
import { Chevron } from '../components/Chevron';
import { Segmented } from '../components/Segmented';
import { Tooltip, type TooltipPlacement } from '../components/Tooltip';
import { FONTS, GOLD, MIN_TOUCH, softCard, type Tokens } from '../theme';
import { useUi } from '../useUi';

type Lead = 'hijri' | 'greg';
const SAT_FIRST = [6, 0, 1, 2, 3, 4, 5];
const SAPPHIRE_DOT = '#2F7BFF';
/** The Friday Kahf dot (Mohamed asked for green). */
const SUNNAH_GREEN = '#16A34A';
const FRIDAY = 5;

/** The Friday column's soft grey, on the card in either appearance (Mohamed, 12 Dec). */
export function fridayTint(c: Tokens): string {
  return c.mode === 'dark' ? 'rgba(148,163,184,0.16)' : 'rgba(100,116,139,0.12)';
}
export const DAY_ROW_HEIGHT = 66;

/** Pads the month with empty cells and splits it into Saturday-first weeks. */
export function weekRows(days: Date[]): (Date | null)[][] {
  const lead0 = (days[0].getDay() + 1) % 7; // Saturday = 0
  const cells: (Date | null)[] = [...Array(lead0).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  return toWeeks(cells);
}

/**
 * Where the tooltip for the day at (row, col) attaches. x is measured from the
 * grid's start edge, the same way the week row lays its days out.
 */
export function tooltipAnchor(row: number, col: number, rows: number, width: number, rowHeight = DAY_ROW_HEIGHT) {
  const x = (col + 0.5) * (width / 7);
  const placement: TooltipPlacement = row >= rows - 2 && rows > 2 ? 'above' : 'below';
  const y = placement === 'below' ? (row + 1) * rowHeight : row * rowHeight;
  return { x, y, placement };
}

export function eventColor(kind: EventKind, c: Tokens): string {
  return kind === 'occasion' ? GOLD.deep : kind === 'white' ? SAPPHIRE_DOT : kind === 'sunnah' ? SUNNAH_GREEN : c.accent;
}

/** Days of the month led by `lead` that contains `anchor`. */
export function monthDays(anchor: Date, lead: Lead): Date[] {
  if (lead === 'hijri') return hijriMonthDays(anchor);
  const days: Date[] = [];
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate();
  for (let d = 1; d <= last; d += 1) days.push(new Date(anchor.getFullYear(), anchor.getMonth(), d, 12));
  return days;
}

/** `initialLead`: which calendar leads when opened (the Hijri or Gregorian date tapped on the home page). It always opens on today. */
export function CalendarScreen({ initialLead = 'hijri', openToday = false }: { initialLead?: Lead; openToday?: boolean } = {}) {
  const { now } = useApp();
  const { t, f, lang, rtl, tokens: c } = useUi();
  const [lead, setLead] = useState<Lead>(initialLead);
  const [anchor, setAnchor] = useState(() => new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12));
  const [selected, setSelected] = useState(() => dayKey(now));
  // Opened from the home page's date: today's card is already open.
  const [tipOpen, setTipOpen] = useState(openToday);
  const [gridW, setGridW] = useState(0);

  const days = useMemo(() => monthDays(anchor, lead), [anchor, lead]);
  const rows = useMemo(() => weekRows(days), [days]);
  const todayKey = dayKey(now);
  const showsToday = days.some((d) => dayKey(d) === todayKey);
  const era = ERA[lang];
  const cellEra = ERA_SHORT[lang];

  const first = days[0];
  const last = days[days.length - 1];
  const hFirst = toHijri(first);
  const hLast = toHijri(last);
  // Months on screen whose start follows an announced sighting rather than the computed calendar.
  const starts = getHijriMonthStarts();
  const sighted = [hFirst, hLast].some((h) => starts[monthKey(h.year, h.month)] !== undefined);
  const title = lead === 'hijri' ? `${HIJRI_MONTHS[lang][hFirst.month - 1]} ${f.num(hFirst.year)} ${era.hijri}` : `${GREG_MONTHS[lang][first.getMonth()]} ${f.num(first.getFullYear())} ${era.greg}`;
  const subtitle =
    lead === 'hijri'
      ? first.getMonth() === last.getMonth()
        ? `${GREG_MONTHS[lang][first.getMonth()]} ${f.num(first.getFullYear())} ${era.greg}`
        : `${GREG_MONTHS[lang][first.getMonth()]} – ${GREG_MONTHS[lang][last.getMonth()]} ${f.num(last.getFullYear())} ${era.greg}`
      : hFirst.month === hLast.month
        ? `${HIJRI_MONTHS[lang][hFirst.month - 1]} ${f.num(hFirst.year)} ${era.hijri}`
        : `${HIJRI_MONTHS[lang][hFirst.month - 1]} – ${HIJRI_MONTHS[lang][hLast.month - 1]} ${f.num(hLast.year)} ${era.hijri}`;

  const shift = (d: 1 | -1) => {
    const next = lead === 'hijri' ? shiftHijriMonth(anchor, d) : new Date(anchor.getFullYear(), anchor.getMonth() + d, 1, 12);
    setAnchor(next);
    setTipOpen(false);
  };
  const pick = (key: string) => {
    setTipOpen((open) => !(open && key === selected));
    setSelected(key);
  };
  const goToday = () => {
    setAnchor(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12));
    setSelected(todayKey);
    setTipOpen(false);
  };

  const selDate = days.find((d) => dayKey(d) === selected) ?? null;
  const selEvents = selDate ? eventsOn(selDate) : [];
  let tip: ReturnType<typeof tooltipAnchor> | null = null;
  if (tipOpen && selDate && gridW > 0) {
    const r = rows.findIndex((week) => week.some((d) => d && dayKey(d) === selected));
    const col = rows[r].findIndex((d) => d && dayKey(d) === selected);
    tip = tooltipAnchor(r, col, rows.length, gridW);
  }
  const upcoming = useMemo(() => nextOccasion(now), [now]);
  // Weekly ones (Monday and Thursday fasts, Friday's Kahf) stay as dots only, not in the month's list.
  const monthEvents = days.flatMap((d) => eventsOn(d).filter((e) => !['monday', 'thursday', 'kahf'].includes(e.id)).map((e) => ({ d, e })));

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content} testID="calendar-screen">
      <View style={styles.leadRow}>
        <Text style={[styles.small, { color: c.muted }]}>{t.calendar.drive}</Text>
        <Segmented
          testID="calendar-lead"
          label={t.calendar.drive}
          compact
          value={lead}
          onChange={(v: Lead) => setLead(v)}
          options={[{ value: 'hijri', label: t.calendar.hijri }, { value: 'greg', label: t.calendar.gregorian }]}
          colors={{ track: c.card, active: c.accent, activeInk: c.onAccent, ink: c.muted }}
        />
      </View>

      <View style={[softCard(c), styles.calendar]}>
        <View style={styles.monthHead}>
          <Pressable testID="cal-prev" accessibilityRole="button" accessibilityLabel={t.calendar.prev} onPress={() => shift(-1)} style={styles.navBtn}>
            <Chevron direction={rtl ? 'right' : 'left'} color={c.ink} />
          </Pressable>
          <View style={styles.titles}>
            <Text testID="cal-title" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.15} style={[styles.title, { color: c.ink }]}>{tintHijriYear(title, lang, c.hijriYear)}</Text>
            <Text testID="cal-subtitle" style={[styles.small, { color: c.muted }]}>{tintHijriYear(subtitle, lang, c.hijriYear)}</Text>
          </View>
          <Pressable testID="cal-next" accessibilityRole="button" accessibilityLabel={t.calendar.next} onPress={() => shift(1)} style={styles.navBtn}>
            <Chevron direction={rtl ? 'left' : 'right'} color={c.ink} />
          </Pressable>
        </View>
        {!showsToday ? (
          <Pressable testID="cal-today" accessibilityRole="button" onPress={goToday} style={[styles.todayBtn, { backgroundColor: c.accentSoft }]}>
            <Text style={[styles.todayText, { color: c.accent }]}>{t.calendar.today}</Text>
          </Pressable>
        ) : null}
        <View style={styles.week}>
          {SAT_FIRST.map((d) => (
            <Text key={d} testID={d === FRIDAY ? 'cal-friday-head' : undefined} style={[styles.weekday, { color: c.muted }, d === FRIDAY && [styles.fridayHead, { color: c.ink }]]}>{WEEKDAYS_SHORT[lang][d]}</Text>
          ))}
        </View>
        <View style={styles.grid} testID="cal-grid" onLayout={(e) => setGridW(e.nativeEvent.layout.width)}>
          {rows.map((week, r) => (
            <View key={`w-${r}`} style={styles.weekRow} testID={`cal-week-${r}`}>
              {week.map((d, i) => {
                if (!d) return <View key={`pad-${r}-${i}`} style={styles.cell} />;
                const key = dayKey(d);
                const h = toHijri(d);
                const evs = eventsOn(d);
                const kinds = [...new Set(evs.map((e) => e.kind))].slice(0, 3);
                const isToday = key === todayKey;
                const isSel = key === selected;
                const primary = lead === 'hijri' ? `${f.num(h.day)}` : `${f.num(d.getDate())}`;
                const secondary = lead === 'hijri' ? `${f.num(d.getDate())}` : `${f.num(h.day)}`;
                return (
                  <Pressable
                    key={key}
                    testID={`cal-day-${key}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSel }}
                    accessibilityLabel={`${f.weekday(d)} ${f.hijri(d)}${t.common.comma}${f.gregorianFull(d)}${evs.length ? `${t.common.comma}${evs.map((e) => e.name[lang]).join(t.common.comma)}` : ''}`}
                    onPress={() => pick(key)}
                    style={styles.cell}
                  >
                    {/* The day boxes are sized from the grid width: their numbers keep their size with a large system font (8 Dec). */}
                    <View testID={d.getDay() === FRIDAY ? `cal-friday-${key}` : undefined} style={[styles.day, { backgroundColor: isToday ? c.tabActiveBg : d.getDay() === FRIDAY ? fridayTint(c) : c.bg, borderColor: isSel ? c.accent : 'transparent' }]}>
                      <View style={styles.numRow}>
                        <Text allowFontScaling={false} style={[styles.primary, { color: c.ink }, isToday && styles.bold]}>{primary}</Text>
                        <Text allowFontScaling={false} style={[styles.era, { color: c.muted }]}>{lead === 'hijri' ? cellEra.hijri : cellEra.greg}</Text>
                      </View>
                      <View style={styles.numRow}>
                        <Text allowFontScaling={false} style={[styles.secondary, { color: c.muted }]}>{secondary}</Text>
                        <Text allowFontScaling={false} style={[styles.eraSmall, { color: c.muted }]}>{lead === 'hijri' ? cellEra.greg : cellEra.hijri}</Text>
                      </View>
                      <View style={styles.dots}>
                        {kinds.map((k) => (
                          <View key={k} testID={`cal-dot-${key}-${k}`} style={[styles.dot, { backgroundColor: eventColor(k, c) }]} />
                        ))}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
          {tip && selDate ? (
            <Tooltip
              testID="cal-tooltip"
              accessibilityLabel={t.common.close}
              anchorX={tip.x}
              anchorY={tip.y}
              placement={tip.placement}
              containerWidth={gridW}
              containerHeight={rows.length * DAY_ROW_HEIGHT}
              background={c.card}
              border={c.line}
              onDismiss={() => setTipOpen(false)}
            >
              <Text testID="cal-tooltip-title" style={[styles.detailTitle, { color: c.ink }]}>
                {tintHijriYear(`${f.weekday(selDate)}${t.common.comma}${lead === 'hijri' ? f.hijri(selDate) : f.gregorianFull(selDate)}`, lang, c.hijriYear)}
              </Text>
              <Text testID="cal-tooltip-sub" style={[styles.small, { color: c.muted }]}>{tintHijriYear(lead === 'hijri' ? f.gregorianFull(selDate) : f.hijri(selDate), lang, c.hijriYear)}</Text>
              {selEvents.length === 0 ? <Text style={[styles.small, { color: c.muted }]}>{t.calendar.noEvents}</Text> : null}
              {selEvents.map((e) => (
                <View key={e.id} style={styles.eventRow}>
                  <View style={[styles.dot, { backgroundColor: eventColor(e.kind, c) }]} />
                  <Text style={[styles.eventName, { color: c.ink }]}>{e.name[lang]}</Text>
                </View>
              ))}
            </Tooltip>
          ) : null}
        </View>
        <View style={styles.legend}>
          {(['occasion', 'fast', 'white', 'sunnah'] as const).map((k) => (
            <View key={k} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: eventColor(k, c) }]} />
              <Text style={[styles.small, { color: c.muted }]}>{t.calendar.legend[k]}</Text>
            </View>
          ))}
        </View>
      </View>

      {upcoming ? (
        <View testID="cal-upcoming" style={[softCard(c, 20), styles.upcoming, { backgroundColor: c.accentSoft }]}>
          <Text style={[styles.small, { color: c.accent }]}>{t.calendar.upcoming}</Text>
          <Text style={[styles.detailTitle, { color: c.ink }]}>{upcoming.event.name[lang]}</Text>
          <Text style={[styles.small, { color: c.muted }]}>{tintHijriYear(`${f.hijri(upcoming.date)}${t.common.comma}${t.calendar.inDays(upcoming.daysUntil)}`, lang, c.hijriYear)}</Text>
        </View>
      ) : null}

      {monthEvents.length ? (
        <View style={[softCard(c, 20), styles.list]}>
          <Text style={[styles.listTitle, { color: c.ink }]}>{t.calendar.monthEvents}</Text>
          {monthEvents.map(({ d, e }) => (
            <View key={`${dayKey(d)}-${e.id}`} style={[styles.listRow, { borderColor: c.line }]}>
              <View style={[styles.bar, { backgroundColor: eventColor(e.kind, c) }]} />
              <View style={styles.grow}>
                <Text style={[styles.eventName, { color: c.ink }]}>{e.name[lang]}</Text>
                <Text style={[styles.small, { color: c.muted }]}>{f.hijriShort(d)}</Text>
              </View>
              <Text style={[styles.small, { color: c.muted }]}>{`${f.num(d.getDate())} ${GREG_MONTHS[lang][d.getMonth()]}`}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <Text testID="calendar-note" style={[styles.note, { color: c.muted }]}>{sighted ? t.calendar.noteSighted : t.calendar.note}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingTop: 8, paddingBottom: 32, gap: 14 },
  grow: { flex: 1 },
  bold: { fontFamily: FONTS.bold },
  small: { fontFamily: FONTS.regular, fontSize: 12 },
  leadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  calendar: { padding: 12, gap: 8 },
  monthHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titles: { alignItems: 'center', flex: 1 },
  title: { fontFamily: FONTS.bold, fontSize: 20 },
  navBtn: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  todayBtn: { alignSelf: 'center', paddingHorizontal: 16, minHeight: 36, borderRadius: 18, justifyContent: 'center' },
  todayText: { fontFamily: FONTS.semibold, fontSize: 13 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontFamily: FONTS.medium, fontSize: 11 },
  fridayHead: { fontFamily: FONTS.bold },
  grid: { position: 'relative' },
  weekRow: { flexDirection: 'row', height: DAY_ROW_HEIGHT },
  cell: { flex: 1, padding: 2 },
  day: { flex: 1, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: 1 },
  numRow: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
  primary: { fontFamily: FONTS.semibold, fontSize: 17 },
  era: { fontFamily: FONTS.regular, fontSize: 9 },
  secondary: { fontFamily: FONTS.regular, fontSize: 11 },
  eraSmall: { fontFamily: FONTS.regular, fontSize: 8 },
  dots: { flexDirection: 'row', gap: 3, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14, paddingTop: 2 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailTitle: { fontFamily: FONTS.bold, fontSize: 16 },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eventName: { fontFamily: FONTS.medium, fontSize: 14 },
  upcoming: { padding: 16, gap: 4 },
  list: { padding: 14, gap: 4 },
  listTitle: { fontFamily: FONTS.bold, fontSize: 15, marginBottom: 4 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  bar: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  note: { fontFamily: FONTS.regular, fontSize: 12, textAlign: 'center', lineHeight: 20 },
});
