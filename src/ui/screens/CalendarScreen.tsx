/**
 * Hijri and Gregorian calendar. Either calendar can lead the grid; every day
 * shows both numbers with their era letter («هـ» / «م») and occasion dots.
 * Tapping a day folds the month into that day's week at the top, with the day's
 * occasions and prayer times below it (Mohamed, 13 Dec, from a screenshot); «عرض
 * الشهر كاملًا» unfolds it. «عرض المواقيت» shows the month as a prayer timetable.
 * The grid is built as explicit week rows (seven equal flex cells each), so
 * every weekday column, Friday included, always fits on one line. Occasions are computed on the device from
 * the Umm al-Qura calendar.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { getHijriMonthStarts, hijriMonthDays, monthKey, shiftHijriMonth, toHijri } from '../../domain/hijri';
import { eventsOn, nextOccasion, type EventKind } from '../../domain/islamicEvents';
import { addDays, computeDayTimes } from '../../domain/prayerTimes';
import type { TimeId } from '../../domain/types';
import { dayKey, toWeeks } from '../../domain/stats';
import { ERA, ERA_SHORT, GREG_MONTHS, HIJRI_MONTHS, WEEKDAYS_SHORT } from '../../i18n/format';
import { useApp } from '../../state/AppState';
import { tintHijriYear } from '../components/HijriYear';
import { Chevron } from '../components/Chevron';
import { Segmented } from '../components/Segmented';
import { TopBar } from '../components/TopBar';
import { FONTS, GOLD, MIN_TOUCH, softCard, type Tokens } from '../theme';
import { softLayout } from '../motion';
import { TimeBadge } from '../components/TimeBadge';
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

/** The Saturday-first week that holds `day`, each date at midday. */
export function weekOf(day: Date): Date[] {
  const start = addDays(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12), -((day.getDay() + 1) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/**
 * The timetable's 12-hour clock split in two: «٥:٠٦» and «ص». Mohamed (14 Dec): the times on a
 * 12-hour clock with ص/م. The mark goes under the time so six columns still fit at 320.
 */
/** For each timetable column, the ص/م all its days share, or '' where it changes within the month. */
export function columnMarksOf(days: readonly Record<TimeId, Date>[], clock: (d: Date) => string): Record<TimeId, string> {
  const out = {} as Record<TimeId, string>;
  for (const id of TABLE_TIMES) {
    const marks = new Set(days.map((t) => hm(t[id], clock).mark));
    out[id] = marks.size === 1 ? [...marks][0] : '';
  }
  return out;
}

export function hm(d: Date, clock: (d: Date) => string): { time: string; mark: string } {
  const text = clock(d);
  const cut = text.lastIndexOf(' ');
  return cut < 0 ? { time: text, mark: '' } : { time: text.slice(0, cut), mark: text.slice(cut + 1) };
}

/**
 * How much earlier (negative) or later (positive) a time falls in its day than the same prayer
 * today, in whole minutes. Mohamed (14 Dec): a badge on each time of a day picked in the calendar.
 */
export function shiftFromToday(day: Date, today: Date): number {
  const mins = (d: Date) => d.getHours() * 60 + d.getMinutes();
  return mins(day) - mins(today);
}

const DAY_TIMES: readonly TimeId[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const TABLE_TIMES: readonly TimeId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const CONTENT_PAD = 20;
const CARD_PAD = 12;

/** Folding the month into a week and back, the same on both platforms. */
const animate = softLayout;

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

/**
 * `initialLead`: which calendar leads when opened (the Hijri or Gregorian date tapped on the home page). It always opens on today;
 * `openToday` opens it already folded on today's week with today's times.
 */
export function CalendarScreen({ initialLead = 'hijri', openToday = false }: { initialLead?: Lead; openToday?: boolean } = {}) {
  const { now, settings, updateSettings } = useApp();
  const { t, f, lang, rtl, tokens: c } = useUi();
  const [lead, setLead] = useState<Lead>(initialLead);
  const [view, setView] = useState<'month' | 'times'>('month');
  const [anchor, setAnchor] = useState(() => new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12));
  const [sel, setSel] = useState(() => new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12));
  // Folded on the selected day's week, with that day's times below.
  const [focus, setFocus] = useState(openToday);

  const days = useMemo(() => monthDays(anchor, lead), [anchor, lead]);
  const rows = useMemo(() => weekRows(days), [days]);
  const selected = dayKey(sel);
  const todayKey = dayKey(now);
  const showsToday = focus ? weekOf(sel).some((d) => dayKey(d) === todayKey) : days.some((d) => dayKey(d) === todayKey);
  const era = ERA[lang];
  const cellEra = ERA_SHORT[lang];
  const timesOf = (d: Date) => computeDayTimes(d, settings.location, settings.offsets, settings.method);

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

  const weekMode = focus && view === 'month';
  const shift = (d: 1 | -1) => {
    if (weekMode) {
      const next = addDays(sel, 7 * d);
      setSel(next);
      setAnchor(next);
      return;
    }
    setAnchor(lead === 'hijri' ? shiftHijriMonth(anchor, d) : new Date(anchor.getFullYear(), anchor.getMonth() + d, 1, 12));
  };
  const pick = (d: Date) => {
    if (!focus) animate();
    setSel(d);
    setFocus(true);
    if (!days.some((x) => dayKey(x) === dayKey(d))) setAnchor(d);
  };
  const unfold = () => {
    animate();
    setFocus(false);
  };
  const goToday = () => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    setAnchor(d);
    setSel(d);
  };

  const selEvents = eventsOn(sel);
  const selTimes = useMemo(() => timesOf(sel), [sel, settings.location, settings.offsets, settings.method]); // eslint-disable-line react-hooks/exhaustive-deps
  const todayTimes = useMemo(() => timesOf(now), [todayKey, settings.location, settings.offsets, settings.method]); // eslint-disable-line react-hooks/exhaustive-deps
  const isSelToday = selected === todayKey;
  const shiftText = (id: TimeId): string => {
    const m = shiftFromToday(selTimes[id], todayTimes[id]);
    if (m === 0) return t.calendar.sameAsToday;
    const d = f.duration(Math.abs(m) * 60000);
    return m < 0 ? t.calendar.earlier(d) : t.calendar.later(d);
  };
  // The next time still to come, when the folded day is today.
  const nextId = selected === todayKey ? DAY_TIMES.find((id) => selTimes[id].getTime() > now.getTime()) : undefined;
  const table = useMemo(() => (view === 'times' ? days.map((d) => ({ d, times: timesOf(d) })) : []), [view, days, settings.location, settings.offsets, settings.method]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Per column, its ص/م when every day of the table shares it; '' when it changes in the month. */
  const columnMarks = useMemo(() => columnMarksOf(table.map((r) => r.times), f.clock), [table, f]);
  // The timetable's header stays at the top while its rows scroll (Mohamed, 14 Dec): a copy of it
  // is laid over the top of the screen once the real one has scrolled away, until the table ends.
  const [timesBox, setTimesBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [headH, setHeadH] = useState(0);
  const [stuck, setStuck] = useState(false);
  const onScroll = (y: number) => {
    if (view !== 'times' || !timesBox) return;
    const top = tableY + timesBox.y;
    const next = y > top && y < top + timesBox.height - headH * 2;
    if (next !== stuck) setStuck(next);
  };
  const tableHead = (id: string) => (
      <View testID={id} style={[styles.tRow, styles.tHead, { backgroundColor: c.accent }]} onLayout={id === 'cal-times-head' ? (e) => setHeadH(e.nativeEvent.layout.height) : undefined}>
        <Text style={[styles.tDay, styles.tHeadText, { color: c.onAccent }]} numberOfLines={1}>{t.calendar.dayCol}</Text>
        {TABLE_TIMES.map((p) => (
          <View key={p} style={styles.tCell}>
            <Text style={[styles.tHeadText, { color: c.onAccent }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.1}>{t.prayers[p]}</Text>
            {/* ص or م once here when the whole column shares it (Mohamed, 14 Dec). */}
            {columnMarks[p] ? (
              <Text testID={id === 'cal-times-head' ? `cal-times-mark-${p}` : undefined} style={[styles.tMark, { color: c.onAccent, opacity: 0.85 }]} numberOfLines={1} maxFontSizeMultiplier={1.15}>{columnMarks[p]}</Text>
            ) : null}
          </View>
        ))}
      </View>
  );
  // The timetable opens on today's row (Mohamed, 14 Dec: today got lost among the rows).
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [todayY, setTodayY] = useState<number | null>(null);
  const [tableY, setTableY] = useState(0);
  useEffect(() => {
    if (view === 'times' && todayY !== null) scrollRef.current?.scrollTo({ y: Math.max(0, tableY + todayY - 120), animated: true });
  }, [view, todayY, tableY]);
  const upcoming = useMemo(() => nextOccasion(now), [now]);
  // Weekly ones (Monday and Thursday fasts, Friday's Kahf) stay as dots only, not in the month's list.
  const monthEvents = days.flatMap((d) => eventsOn(d).filter((e) => !['monday', 'thursday', 'kahf'].includes(e.id)).map((e) => ({ d, e })));
  const shown = weekMode ? [weekOf(sel)] : rows;

  const dayCell = (d: Date | null, r: number, i: number) => {
    if (!d) return <View key={`pad-${r}-${i}`} style={styles.cell} />;
    const key = dayKey(d);
    const h = toHijri(d);
    const evs = eventsOn(d);
    const kinds = [...new Set(evs.map((e) => e.kind))].slice(0, 3);
    const isToday = key === todayKey;
    const isSel = focus && key === selected;
    const primary = lead === 'hijri' ? `${f.num(h.day)}` : `${f.num(d.getDate())}`;
    const secondary = lead === 'hijri' ? `${f.num(d.getDate())}` : `${f.num(h.day)}`;
    return (
      <Pressable
        key={key}
        testID={`cal-day-${key}`}
        accessibilityRole="button"
        accessibilityState={{ selected: isSel }}
        accessibilityLabel={`${f.weekday(d)} ${f.hijri(d)}${t.common.comma}${f.gregorianFull(d)}${evs.length ? `${t.common.comma}${evs.map((e) => e.name[lang]).join(t.common.comma)}` : ''}`}
        onPress={() => pick(d)}
        style={styles.cell}
      >
        {/* The day boxes are sized from the grid width: their numbers keep their size with a large system font (8 Dec). */}
        <View
          testID={d.getDay() === FRIDAY ? `cal-friday-${key}` : undefined}
          style={[styles.day, { backgroundColor: isSel ? c.accent : isToday ? `${c.hijriYear}22` : d.getDay() === FRIDAY ? fridayTint(c) : c.bg, borderColor: isToday && !isSel ? c.hijriYear : 'transparent' }]}
        >
          <View style={styles.numRow}>
            <Text allowFontScaling={false} style={[styles.primary, { color: isSel ? c.onAccent : isToday ? c.hijriYear : c.ink }, isToday && styles.bold]}>{primary}</Text>
            <Text allowFontScaling={false} style={[styles.era, { color: isSel ? c.onAccent : c.muted }]}>{lead === 'hijri' ? cellEra.hijri : cellEra.greg}</Text>
          </View>
          <View style={styles.numRow}>
            <Text allowFontScaling={false} style={[styles.secondary, { color: isSel ? c.onAccent : c.muted }]}>{secondary}</Text>
            <Text allowFontScaling={false} style={[styles.eraSmall, { color: isSel ? c.onAccent : c.muted }]}>{lead === 'hijri' ? cellEra.greg : cellEra.hijri}</Text>
          </View>
          <View style={styles.dots}>
            {kinds.map((k) => (
              <View key={k} testID={`cal-dot-${key}-${k}`} style={[styles.dot, { backgroundColor: isSel ? c.onAccent : eventColor(k, c) }]} />
            ))}
          </View>
        </View>
      </Pressable>
    );
  };

  // Design أ (Mohamed, 14 Dec): the views and the leading calendar sit in the title row, so the
  // month starts right under it.
  const controls = (
    <View style={styles.headControls}>
      <Segmented
        testID="calendar-view"
        label={t.calendar.view}
        value={view}
        onChange={(v: 'month' | 'times') => {
          animate();
          setView(v);
        }}
        options={[
          { value: 'month', label: t.calendar.viewMonth, icon: 'calendar' },
          { value: 'times', label: t.calendar.viewTimes, icon: 'clock' },
        ]}
        colors={{ track: c.card, active: c.accent, activeInk: c.onAccent, ink: c.muted }}
        compact
      />
      <Segmented
        testID="calendar-lead"
        label={t.calendar.drive}
        value={lead}
        onChange={(v: Lead) => setLead(v)}
        options={[
          { value: 'hijri', label: ERA_SHORT[lang].hijri },
          { value: 'greg', label: ERA_SHORT[lang].greg },
        ]}
        colors={{ track: c.card, active: c.accent, activeInk: c.onAccent, ink: c.muted }}
        compact
      />
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <TopBar
        title={t.tabs.calendar}
        tokens={c}
        darkA11y={c.mode === 'dark' ? t.topBar.light : t.topBar.dark}
        onToggleDark={() => updateSettings((x) => ({ ...x, appearance: x.appearance === 'dark' ? 'light' : 'dark' }))}
        extra={controls}
      />
    <View style={styles.screen}>
    <ScrollView
      ref={scrollRef}
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={styles.content}
      testID="calendar-screen"
      scrollEventThrottle={32}
      onScroll={(e) => onScroll(e.nativeEvent.contentOffset.y)}
    >
      <View style={[softCard(c), styles.calendar]} onLayout={(e) => setTableY(e.nativeEvent.layout.y)}>
        <View style={styles.monthHead}>
          <Pressable testID="cal-prev" accessibilityRole="button" accessibilityLabel={weekMode ? t.calendar.prevWeek : t.calendar.prev} onPress={() => shift(-1)} style={styles.navBtn}>
            <Chevron direction={rtl ? 'right' : 'left'} color={c.ink} />
          </Pressable>
          <View style={styles.titles}>
            <Text testID="cal-title" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.15} style={[styles.title, { color: c.ink }]}>{tintHijriYear(title, lang, c.hijriYear)}</Text>
            <Text testID="cal-subtitle" style={[styles.small, { color: c.muted }]}>{tintHijriYear(subtitle, lang, c.hijriYear)}</Text>
          </View>
          <Pressable testID="cal-next" accessibilityRole="button" accessibilityLabel={weekMode ? t.calendar.nextWeek : t.calendar.next} onPress={() => shift(1)} style={styles.navBtn}>
            <Chevron direction={rtl ? 'left' : 'right'} color={c.ink} />
          </Pressable>
        </View>
        {!showsToday ? (
          <Pressable testID="cal-today" accessibilityRole="button" onPress={goToday} style={[styles.todayBtn, { backgroundColor: c.accentSoft }]}>
            <Text style={[styles.todayText, { color: c.accent }]}>{t.calendar.today}</Text>
          </Pressable>
        ) : null}

        {view === 'month' ? (
          <>
            <View style={styles.week}>
              {SAT_FIRST.map((d) => (
                <Text key={d} testID={d === FRIDAY ? 'cal-friday-head' : undefined} style={[styles.weekday, { color: c.muted }, d === FRIDAY && [styles.fridayHead, { color: c.ink }]]}>{WEEKDAYS_SHORT[lang][d]}</Text>
              ))}
            </View>
            <View style={styles.grid} testID="cal-grid">
              {shown.map((week, r) => (
                <View key={weekMode ? `f-${dayKey(week[0] as Date)}` : `w-${r}`} style={styles.weekRow} testID={weekMode ? 'cal-week-focus' : `cal-week-${r}`}>
                  {week.map((d, i) => dayCell(d, r, i))}
                </View>
              ))}
            </View>
            {weekMode ? (
              <Pressable testID="cal-unfold" accessibilityRole="button" onPress={unfold} style={styles.unfold} hitSlop={6}>
                <View style={[styles.handle, { backgroundColor: c.line }]} />
                <Text style={[styles.small, { color: c.accent }]}>{t.calendar.showMonth}</Text>
              </Pressable>
            ) : (
              <View style={styles.legend}>
                {(['occasion', 'fast', 'white', 'sunnah'] as const).map((k) => (
                  <View key={k} style={styles.legendItem}>
                    <View style={[styles.dot, { backgroundColor: eventColor(k, c) }]} />
                    <Text style={[styles.small, { color: c.muted }]}>{t.calendar.legend[k]}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        ) : (
          <View testID="cal-times" style={[styles.table, { borderColor: c.line }]} onLayout={(e) => setTimesBox(e.nativeEvent.layout)}>
            {tableHead('cal-times-head')}
            {table.map(({ d, times }, i) => {
              const key = dayKey(d);
              const isToday = key === todayKey;
              const h = toHijri(d);
              const n = lead === 'hijri' ? h.day : d.getDate();
              // The other calendar's date under the number, so ٥ رجب is never read as the 5th of the month.
              const other = lead === 'hijri' ? `${f.num(d.getDate())} ${GREG_MONTHS[lang][d.getMonth()]}` : `${f.num(h.day)} ${HIJRI_MONTHS[lang][h.month - 1]}`;
              const green = c.hijriYear;
              return (
                <View
                  key={key}
                  testID={`cal-times-row-${key}`}
                  onLayout={isToday ? (e) => setTodayY(e.nativeEvent.layout.y) : undefined}
                  style={[
                    styles.tRow,
                    styles.tBody,
                    { backgroundColor: isToday ? `${green}22` : d.getDay() === FRIDAY ? fridayTint(c) : i % 2 ? c.bg : c.card },
                    isToday && [styles.tToday, { borderColor: green }],
                  ]}
                >
                  <View style={styles.tDay}>
                    <Text style={[styles.tNum, { color: isToday ? green : c.ink }]} maxFontSizeMultiplier={1.15}>{f.num(n)}</Text>
                    {/* Today says «اليوم» in a green tag where the weekday goes. */}
                    {isToday ? (
                      <Text testID="cal-times-today" style={[styles.tTodayTag, { backgroundColor: green, color: c.mode === 'dark' ? '#0A0F1A' : '#FFFFFF' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.1}>{t.calendar.today}</Text>
                    ) : (
                      <Text style={[styles.tWeek, { color: c.muted }]} numberOfLines={1} maxFontSizeMultiplier={1.15}>{WEEKDAYS_SHORT[lang][d.getDay()]}</Text>
                    )}
                    <Text testID={`cal-times-other-${key}`} style={[styles.tWeek, { color: c.muted }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.15}>{other}</Text>
                  </View>
                  {TABLE_TIMES.map((id) => {
                    const { time, mark } = hm(times[id], f.clock);
                    const tint = { color: isToday ? green : c.ink };
                    return (
                      <View key={id} testID={`cal-times-cell-${key}-${id}`} style={styles.tCell}>
                        <Text style={[styles.tTime, tint, isToday && styles.bold]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.15}>
                          {time}
                          {/* The mark only where the column changes between ص and م in this month. */}
                          {columnMarks[id] ? null : <Text style={[styles.tMarkInline, { color: isToday ? green : c.muted }]}>{` ${mark}`}</Text>}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </View>
        )}
      </View>

      {weekMode ? (
        <View testID="cal-day-panel" style={[softCard(c, 20), styles.dayPanel]}>
          <Text testID="cal-day-title" style={[styles.detailTitle, { color: c.ink }]}>
            {tintHijriYear(`${f.weekday(sel)}${t.common.comma}${lead === 'hijri' ? f.hijri(sel) : f.gregorianFull(sel)}`, lang, c.hijriYear)}
          </Text>
          <Text testID="cal-day-sub" style={[styles.small, { color: c.muted }]}>{tintHijriYear(lead === 'hijri' ? f.gregorianFull(sel) : f.hijri(sel), lang, c.hijriYear)}</Text>
          {selEvents.map((e) => (
            <View key={e.id} style={styles.eventRow}>
              <View style={[styles.dot, { backgroundColor: eventColor(e.kind, c) }]} />
              <Text style={[styles.eventName, { color: c.ink }]}>{e.name[lang]}</Text>
            </View>
          ))}
          <Text style={[styles.listTitle, { color: c.ink, marginTop: 6 }]}>{t.calendar.dayTimes}</Text>
          {isSelToday ? null : <Text testID="cal-shift-note" style={[styles.small, { color: c.muted }]}>{t.calendar.shiftNote}</Text>}
          {DAY_TIMES.map((id) => {
            const next = id === nextId;
            return (
              <View key={id} testID={`cal-time-${id}`} style={[styles.timeRow, { borderColor: c.line }, next && { backgroundColor: c.accentSoft, borderColor: c.accent }]}>
                <View style={styles.timeName}>
                  <Text style={[styles.eventName, { color: next ? c.accent : c.ink }, next && styles.bold]}>{t.prayers[id]}</Text>
                  {/* Earlier or later than today's same prayer, for any day but today. */}
                  {isSelToday ? null : <TimeBadge text={shiftText(id)} testID={`cal-shift-${id}`} />}
                </View>
                <Text style={[styles.eventName, { color: next ? c.accent : c.ink }, next && styles.bold]}>{f.clock(selTimes[id])}</Text>
              </View>
            );
          })}
        </View>
      ) : null}

      {view === 'month' && !focus && upcoming ? (
        <View testID="cal-upcoming" style={[softCard(c, 20), styles.upcoming, { backgroundColor: c.accentSoft }]}>
          <Text style={[styles.small, { color: c.accent }]}>{t.calendar.upcoming}</Text>
          <Text style={[styles.detailTitle, { color: c.ink }]}>{upcoming.event.name[lang]}</Text>
          <Text style={[styles.small, { color: c.muted }]}>{tintHijriYear(`${f.hijri(upcoming.date)}${t.common.comma}${t.calendar.inDays(upcoming.daysUntil)}`, lang, c.hijriYear)}</Text>
        </View>
      ) : null}

      {view === 'month' && !focus && monthEvents.length ? (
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
    {stuck && view === 'times' && timesBox ? (
      <View pointerEvents="none" style={[styles.stickyHead, { left: CONTENT_PAD + timesBox.x, width: timesBox.width }]}>
        {tableHead('cal-times-head-sticky')}
      </View>
    ) : null}
    </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headControls: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  content: { padding: CONTENT_PAD, paddingTop: 8, paddingBottom: 32, gap: 14 },
  stickyHead: { position: 'absolute', top: 0, borderBottomLeftRadius: 10, borderBottomRightRadius: 10, overflow: 'hidden', elevation: 3, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  grow: { flex: 1 },
  bold: { fontFamily: FONTS.bold },
  small: { fontFamily: FONTS.regular, fontSize: 12 },
  // The label above a full-width switch: «Gregorianisch» needs the room with large text (13 Dec).
  calendar: { padding: CARD_PAD, gap: 8 },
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
  unfold: { alignItems: 'center', gap: 6, paddingTop: 4, minHeight: 36, justifyContent: 'center' },
  handle: { width: 40, height: 4, borderRadius: 2 },
  dayPanel: { padding: 16, gap: 6 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  table: { borderRadius: 14, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  tRow: { flexDirection: 'row', alignItems: 'center', minHeight: 40, paddingHorizontal: 4 },
  tBody: { minHeight: 46, paddingVertical: 4 },
  // Today: a light green row with a green bar on its reading side and «اليوم» (design أ).
  tToday: { borderStartWidth: 4 },
  tTodayTag: { fontFamily: FONTS.semibold, fontSize: 9.5, paddingHorizontal: 4, borderRadius: 5, overflow: 'hidden', maxWidth: 58 },
  tMarkInline: { fontFamily: FONTS.regular, fontSize: 10 },
  tHead: { minHeight: 36 },
  tHeadText: { fontFamily: FONTS.bold, fontSize: 12 },
  tDay: { width: 62, alignItems: 'flex-start', paddingStart: 4 },
  tNum: { fontFamily: FONTS.bold, fontSize: 14 },
  tWeek: { fontFamily: FONTS.regular, fontSize: 9 },
  tCell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  timeName: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, flexWrap: 'wrap' },
  tTime: { fontFamily: FONTS.medium, fontSize: 13, textAlign: 'center' },
  tMark: { fontFamily: FONTS.regular, fontSize: 11, textAlign: 'center' },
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
