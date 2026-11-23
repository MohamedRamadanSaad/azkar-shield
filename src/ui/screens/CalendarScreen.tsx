/**
 * Hijri and Gregorian calendar. Either calendar can lead the grid; every day
 * shows both numbers with their era letter («هـ» / «م»), occasion dots, and a
 * details card for the selected day. Occasions are computed on the device from
 * the Umm al-Qura calendar.
 */
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { hijriMonthDays, shiftHijriMonth, toHijri } from '../../domain/hijri';
import { eventsOn, nextOccasion, type EventKind } from '../../domain/islamicEvents';
import { dayKey } from '../../domain/stats';
import { ERA, GREG_MONTHS, HIJRI_MONTHS, WEEKDAYS_SHORT } from '../../i18n/format';
import { useApp } from '../../state/AppState';
import { Chevron } from '../components/Chevron';
import { Segmented } from '../components/Segmented';
import { FONTS, GOLD, MIN_TOUCH, softCard, type Tokens } from '../theme';
import { useUi } from '../useUi';

type Lead = 'hijri' | 'greg';
const SAT_FIRST = [6, 0, 1, 2, 3, 4, 5];
const SAPPHIRE_DOT = '#2F7BFF';

export function eventColor(kind: EventKind, c: Tokens): string {
  return kind === 'occasion' ? GOLD.deep : kind === 'white' ? SAPPHIRE_DOT : c.accent;
}

/** Days of the month led by `lead` that contains `anchor`. */
export function monthDays(anchor: Date, lead: Lead): Date[] {
  if (lead === 'hijri') return hijriMonthDays(anchor);
  const days: Date[] = [];
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate();
  for (let d = 1; d <= last; d += 1) days.push(new Date(anchor.getFullYear(), anchor.getMonth(), d, 12));
  return days;
}

export function CalendarScreen() {
  const { now } = useApp();
  const { t, f, lang, rtl, tokens: c } = useUi();
  const [lead, setLead] = useState<Lead>('hijri');
  const [anchor, setAnchor] = useState(() => new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12));
  const [selected, setSelected] = useState(() => dayKey(now));

  const days = useMemo(() => monthDays(anchor, lead), [anchor, lead]);
  const lead0 = (days[0].getDay() + 1) % 7; // Saturday = 0
  const cells: (Date | null)[] = [...Array(lead0).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const todayKey = dayKey(now);
  const showsToday = days.some((d) => dayKey(d) === todayKey);
  const era = ERA[lang];

  const first = days[0];
  const last = days[days.length - 1];
  const hFirst = toHijri(first);
  const hLast = toHijri(last);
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
  };
  const goToday = () => {
    setAnchor(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12));
    setSelected(todayKey);
  };

  const selDate = days.find((d) => dayKey(d) === selected) ?? null;
  const selEvents = selDate ? eventsOn(selDate) : [];
  const upcoming = useMemo(() => nextOccasion(now), [now]);
  const monthEvents = days.flatMap((d) => eventsOn(d).filter((e) => e.kind !== 'fast' || !['monday', 'thursday'].includes(e.id)).map((e) => ({ d, e })));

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
            <Text testID="cal-title" style={[styles.title, { color: c.ink }]}>{title}</Text>
            <Text testID="cal-subtitle" style={[styles.small, { color: c.muted }]}>{subtitle}</Text>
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
            <Text key={d} style={[styles.weekday, { color: c.muted }]}>{WEEKDAYS_SHORT[lang][d]}</Text>
          ))}
        </View>
        <View style={styles.grid}>
          {cells.map((d, i) => {
            if (!d) return <View key={`pad-${i}`} style={styles.cell} />;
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
                accessibilityLabel={`${f.weekday(d)} ${f.hijri(d)}، ${f.gregorianFull(d)}${evs.length ? `، ${evs.map((e) => e.name[lang]).join('، ')}` : ''}`}
                onPress={() => setSelected(key)}
                style={styles.cell}
              >
                <View style={[styles.day, { backgroundColor: isToday ? c.tabActiveBg : c.bg, borderColor: isSel ? c.accent : 'transparent' }]}>
                  <View style={styles.numRow}>
                    <Text style={[styles.primary, { color: c.ink }, isToday && styles.bold]}>{primary}</Text>
                    <Text style={[styles.era, { color: c.muted }]}>{lead === 'hijri' ? era.hijri : era.greg}</Text>
                  </View>
                  <View style={styles.numRow}>
                    <Text style={[styles.secondary, { color: c.muted }]}>{secondary}</Text>
                    <Text style={[styles.eraSmall, { color: c.muted }]}>{lead === 'hijri' ? era.greg : era.hijri}</Text>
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
        <View style={styles.legend}>
          {(['occasion', 'fast', 'white'] as const).map((k) => (
            <View key={k} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: eventColor(k, c) }]} />
              <Text style={[styles.small, { color: c.muted }]}>{t.calendar.legend[k]}</Text>
            </View>
          ))}
        </View>
      </View>

      {selDate ? (
        <View testID="cal-details" style={[softCard(c, 20), styles.details]}>
          <Text style={[styles.detailTitle, { color: c.ink }]}>{`${f.weekday(selDate)}، ${f.hijri(selDate)}`}</Text>
          <Text style={[styles.small, { color: c.muted }]}>{f.gregorianFull(selDate)}</Text>
          {selEvents.length === 0 ? <Text style={[styles.small, { color: c.muted }]}>{t.calendar.noEvents}</Text> : null}
          {selEvents.map((e) => (
            <View key={e.id} style={styles.eventRow}>
              <View style={[styles.dot, { backgroundColor: eventColor(e.kind, c) }]} />
              <Text style={[styles.eventName, { color: c.ink }]}>{e.name[lang]}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {upcoming ? (
        <View testID="cal-upcoming" style={[softCard(c, 20), styles.upcoming, { backgroundColor: c.accentSoft }]}>
          <Text style={[styles.small, { color: c.accent }]}>{t.calendar.upcoming}</Text>
          <Text style={[styles.detailTitle, { color: c.ink }]}>{upcoming.event.name[lang]}</Text>
          <Text style={[styles.small, { color: c.muted }]}>{`${f.hijri(upcoming.date)}، ${t.calendar.inDays(upcoming.daysUntil)}`}</Text>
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

      <Text style={[styles.note, { color: c.muted }]}>{t.calendar.note}</Text>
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
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 66, padding: 2 },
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
  details: { padding: 16, gap: 6 },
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
