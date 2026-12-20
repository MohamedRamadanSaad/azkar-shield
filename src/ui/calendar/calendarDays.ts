/**
 * The calendar's pure helpers: the month's days and weeks (Saturday first), the timetable's
 * 12-hour marks, how far a day's time is from today's, and the colours of events and Fridays.
 */
import { hijriMonthDays } from '../../domain/hijri';
import type { EventKind } from '../../domain/islamicEvents';
import { addDays } from '../../domain/prayerTimes';
import { toWeeks } from '../../domain/stats';
import type { TimeId } from '../../domain/types';
import { GOLD, type Tokens } from '../theme';

export type Lead = 'hijri' | 'greg';

const SAPPHIRE_DOT = '#2F7BFF';
/** The Friday Kahf dot (Mohamed asked for green). */
const SUNNAH_GREEN = '#16A34A';

/** The Friday column's soft grey, on the card in either appearance (Mohamed, 12 Dec). */
export function fridayTint(c: Tokens): string {
  return c.mode === 'dark' ? 'rgba(148,163,184,0.16)' : 'rgba(100,116,139,0.12)';
}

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

export const TABLE_TIMES: readonly TimeId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

/** For each timetable column, the ص/م all its days share, or '' where it changes within the month. */
export function columnMarksOf(days: readonly Record<TimeId, Date>[], clock: (d: Date) => string): Record<TimeId, string> {
  const out = {} as Record<TimeId, string>;
  for (const id of TABLE_TIMES) {
    const marks = new Set(days.map((t) => hm(t[id], clock).mark));
    out[id] = marks.size === 1 ? [...marks][0] : '';
  }
  return out;
}

/**
 * The timetable's 12-hour clock split in two: «٥:٠٦» and «ص». Mohamed (14 Dec): the times on a
 * 12-hour clock with ص/م. The mark goes under the time so six columns still fit at 320.
 */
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
