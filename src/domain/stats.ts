/**
 * Statistics, computed from daily session records. Pure: the database only
 * stores rows; every number on the stats screen is derived (and tested) here.
 */
import { AZKAR } from '../data/azkar';
import type { ProgressState, SessionKind, Zikr } from './types';

export interface SessionRecord {
  /** YYYY-MM-DD of the session (the bucket's date). */
  readonly day: string;
  readonly kind: SessionKind;
  readonly done: number;
  readonly total: number;
  readonly essentialDone: number;
  /** Total taps (every repetition counted). */
  readonly taps: number;
  /** Epoch ms when the session was first completed; null while incomplete. */
  readonly completedAt: number | null;
  /** One char per dhikr in AZKAR order: '1' done, '0' not. Missing on rows saved before it existed. */
  readonly doneMask?: string;
  /** Epoch ms of the session's first count; null/missing when unknown (rows saved before it existed). */
  readonly startedAt?: number | null;
  /** Count said of each dhikr, in AZKAR order, comma-separated. Missing on rows saved before it existed. */
  readonly counts?: string;
}

/** A missed dhikr of a past session that was made up later (from the stats). */
export interface MadeUp {
  readonly day: string;
  readonly kind: SessionKind;
  readonly index: number;
}

export interface StatsData {
  readonly sessions: readonly SessionRecord[];
  /** Extra tahlil said after finishing, per day. */
  readonly extras: Readonly<Record<string, number>>;
  /** Missed azkar made up later; they no longer count as missed. */
  readonly makeups?: readonly MadeUp[];
}

const ESSENTIALS = AZKAR.map((z, i) => (z.essential ? i : -1)).filter((i) => i >= 0);

/** AZKAR's length before the opening line (z00) was added at its end on 20 Dec. */
const LENGTH_BEFORE_OPENING = 32;
/**
 * The opening line (z00) is not a narrated dhikr: never owed, never made up, never needed for a
 * session to be complete (Islamic review, 20 Dec). Its place in a mask always reads '1'.
 */
const isOpening = (i: number): boolean => AZKAR[i]?.kind === 'opening';
/** The azkar a session is made of: all but the opening line. */
const SESSION_TOTAL = AZKAR.filter((z) => z.kind !== 'opening').length;
/**
 * A record's per-dhikr mask is usable when it covers every zikr, or every one that existed when it
 * was saved (records written before z00 are one shorter; z00 counts as said there, it did not exist).
 */
const maskFits = (mask: string | undefined): mask is string => !!mask && mask.length >= LENGTH_BEFORE_OPENING && mask.length <= AZKAR.length;
const maskAt = (mask: string, i: number): string => (i < mask.length ? mask[i] : '1');
export const ESSENTIAL_COUNT = ESSENTIALS.length;

/**
 * Whether a session finished the essentials. With its per-dhikr mask it is
 * judged by the user's current essentials; older rows only know how many.
 */
function essentialsDone(s: SessionRecord, essentials: readonly number[]): boolean {
  if (isComplete(s)) return true;
  // No essentials (or nothing said) is never a finished short list.
  if (!essentials.length || s.taps <= 0) return false;
  if (maskFits(s.doneMask)) return essentials.every((i) => maskAt(s.doneMask!, i) === '1');
  return s.essentialDone >= essentials.length;
}

/**
 * Whether a session counts as read for the day: the whole list, or all its essentials («مستعجل؟»).
 * A tester (Safiya, 20 Dec) finished the urgent list and found the day empty in the month: the
 * calendar, the streak and the month's session counts now take a finished short list as read.
 * The day's percentage stays honest about the whole list, and the missed azkar of such a session
 * are still listed to make up.
 */
export function isRead(s: SessionRecord, essentials: readonly number[] = ESSENTIALS): boolean {
  return essentialsDone(s, essentials);
}

/** Taps that can land before the first record is written (quick taps batched in one render). */
const FIRST_TAPS = 3;

/** Session records for every bucket in the progress state. `previous` keeps completion times. */
export function recordsFromProgress(progress: ProgressState, nowMs: number, previous: readonly SessionRecord[] = [], azkar: readonly Zikr[] = AZKAR): SessionRecord[] {
  const out: SessionRecord[] = [];
  for (const [key, counts] of Object.entries(progress.buckets)) {
    const [kind, day] = key.split(':') as [SessionKind, string];
    const done = azkar.filter((z, i) => z.kind !== 'opening' && (counts[i] ?? 0) >= z.repeat).length;
    const essentialDone = azkar.filter((z, i) => z.kind !== 'opening' && z.essential && (counts[i] ?? 0) >= z.repeat).length;
    const taps = counts.reduce((a, b) => a + (b ?? 0), 0);
    const prev = previous.find((r) => r.day === day && r.kind === kind);
    const complete = done === SESSION_TOTAL;
    const doneMask = azkar.map((z, i) => (z.kind === 'opening' || (counts[i] ?? 0) >= z.repeat ? '1' : '0')).join('');
    // Each dhikr's count never goes down in the record (a reset keeps what was said).
    const before = prev?.counts ? prev.counts.split(',').map(Number) : [];
    const said = azkar.map((_z, i) => Math.max(counts[i] ?? 0, before[i] ?? 0)).join(',');
    // The first count: seen the moment taps leave zero. A session first met
    // with many taps already (saved before start times existed) stays unknown.
    const startedAt = prev ? (prev.startedAt ?? ((prev.taps === 0 && taps > 0) ? nowMs : null)) : taps > 0 && taps <= FIRST_TAPS ? nowMs : null;
    out.push({
      day,
      kind,
      done,
      total: SESSION_TOTAL,
      essentialDone,
      taps,
      completedAt: complete ? (prev?.completedAt ?? nowMs) : null,
      doneMask,
      startedAt,
      counts: said,
    });
  }
  return out.sort((a, b) => (a.day === b.day ? a.kind.localeCompare(b.kind) : a.day.localeCompare(b.day)));
}

/**
 * A session counts as complete once it was finished, even if the required
 * counts were later raised (a finished day stays finished).
 */
export const isComplete = (s: SessionRecord): boolean => s.completedAt !== null || s.done >= s.total;

/** Fill of one calendar day: morning complete = half, both = full. */
export type DayFill = 'none' | 'morning' | 'evening' | 'full';

export function dayFill(day: string, sessions: readonly SessionRecord[], essentials: readonly number[] = ESSENTIALS): DayFill {
  const m = sessions.find((s) => s.day === day && s.kind === 'm');
  const e = sessions.find((s) => s.day === day && s.kind === 'e');
  const mDone = !!m && isRead(m, essentials);
  const eDone = !!e && isRead(e, essentials);
  if (mDone && eDone) return 'full';
  if (mDone) return 'morning';
  if (eDone) return 'evening';
  return 'none';
}

/**
 * How much of a day's azkar is done (0–100): each session is half the day, and
 * a session counts in proportion to the azkar finished in it. Finishing the
 * morning alone makes the day 50%.
 */
export function dayProgress(day: string, sessions: readonly SessionRecord[]): number {
  const part = (kind: SessionKind) => {
    const s = sessions.find((r) => r.day === day && r.kind === kind);
    return !s ? 0 : isComplete(s) ? 1 : s.total ? Math.min(1, s.done / s.total) : 0;
  };
  return Math.round(((part('m') + part('e')) / 2) * 100);
}

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function shift(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + delta, 12));
}

/** A day "counts" for a streak when at least one session (morning or evening) is complete. */
function counts(day: string, sessions: readonly SessionRecord[], essentials: readonly number[]): boolean {
  return dayFill(day, sessions, essentials) !== 'none';
}

/**
 * Current streak: consecutive counted days ending today (or yesterday, so an
 * unfinished today does not break it). Best: the longest run on record.
 */
export function streaks(today: string, sessions: readonly SessionRecord[], essentials: readonly number[] = ESSENTIALS): { current: number; best: number } {
  let start = counts(today, sessions, essentials) ? today : shift(today, -1);
  let current = 0;
  while (counts(start, sessions, essentials)) {
    current += 1;
    start = shift(start, -1);
  }
  const days = [...new Set(sessions.map((s) => s.day))].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    if (!counts(d, sessions, essentials)) {
      run = 0;
      prev = d;
      continue;
    }
    run = prev && shift(prev, 1) === d && run > 0 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { current, best: Math.max(best, current) };
}

export interface MonthSummary {
  /** Days of the month up to today. */
  readonly elapsed: number;
  readonly morningDays: number;
  readonly eveningDays: number;
  readonly fullDays: number;
  /** Share of possible sessions completed so far (0–100). */
  readonly completion: number;
  readonly taps: number;
  readonly extras: number;
  /** Average clock time the morning azkar were finished, in minutes after midnight. */
  readonly avgMorningFinish: number | null;
  /** Average time from the first count to the last (completion), in ms, per session kind. */
  readonly avgDuration: Readonly<Record<SessionKind, number | null>>;
  /** Days on which at least one session had all the essential azkar done. */
  readonly essentialDays: number;
}

/** averagesSince: only sessions finished from then on count toward the averages (after their reset). */
export function monthSummary(year: number, month0: number, today: Date, data: StatsData, averagesSince: number | null = null, essentials: readonly number[] = ESSENTIALS): MonthSummary {
  const last = new Date(year, month0 + 1, 0).getDate();
  const isCurrent = today.getFullYear() === year && today.getMonth() === month0;
  const isPast = new Date(year, month0 + 1, 1) <= today;
  const elapsed = isCurrent ? today.getDate() : isPast ? last : 0;
  const prefix = `${year}-${pad(month0 + 1)}-`;
  const inMonth = data.sessions.filter((s) => s.day.startsWith(prefix) && Number(s.day.slice(8)) <= Math.max(elapsed, 0));
  const doneM = inMonth.filter((s) => s.kind === 'm' && isRead(s, essentials));
  const doneE = inMonth.filter((s) => s.kind === 'e' && isRead(s, essentials));
  const fullDays = doneM.filter((m) => doneE.some((e) => e.day === m.day)).length;
  const sinceReset = (s: SessionRecord) => averagesSince === null || (s.completedAt != null && s.completedAt >= averagesSince);
  const finishes = doneM
    .filter(sinceReset)
    .map((s) => (s.completedAt ? new Date(s.completedAt) : null))
    .filter((d): d is Date => !!d)
    .map((d) => d.getHours() * 60 + d.getMinutes());
  const extras = Object.entries(data.extras)
    .filter(([d]) => d.startsWith(prefix))
    .reduce((a, [, n]) => a + n, 0);
  return {
    elapsed,
    morningDays: doneM.length,
    eveningDays: doneE.length,
    fullDays,
    completion: elapsed ? Math.round(((doneM.length + doneE.length) / (elapsed * 2)) * 100) : 0,
    taps: inMonth.reduce((a, s) => a + s.taps, 0),
    extras,
    essentialDays: new Set(inMonth.filter((s) => essentialsDone(s, essentials)).map((s) => s.day)).size,
    avgMorningFinish: finishes.length ? Math.round(finishes.reduce((a, b) => a + b, 0) / finishes.length) : null,
    avgDuration: { m: averageDuration(inMonth.filter(sinceReset), 'm'), e: averageDuration(inMonth.filter(sinceReset), 'e') },
  };
}

/** Time from the first count to completion, when both are known. */
export function sessionDuration(s: SessionRecord): number | null {
  if (s.startedAt == null || s.completedAt == null) return null;
  const d = s.completedAt - s.startedAt;
  return d > 0 ? d : null;
}

/** Average first-count-to-completion time of the finished sessions of one kind, in ms. */
export function averageDuration(sessions: readonly SessionRecord[], kind: SessionKind): number | null {
  const ds = sessions.filter((s) => s.kind === kind).map(sessionDuration).filter((d): d is number => d !== null);
  return ds.length ? Math.round(ds.reduce((a, b) => a + b, 0) / ds.length) : null;
}

/** Splits padded cells into rows of seven (a calendar laid out week by week). */
export function toWeeks<T>(cells: readonly T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

/** Month grid cells (Saturday-first weeks), null for padding. */
export function monthGrid(year: number, month0: number): (Date | null)[] {
  const first = new Date(year, month0, 1, 12);
  const days = new Date(year, month0 + 1, 0).getDate();
  const lead = (first.getDay() + 1) % 7; // Saturday = 0
  const cells: (Date | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= days; d += 1) cells.push(new Date(year, month0, d, 12));
  while (cells.length % 7) cells.push(null);
  return cells;
}

/** The previous calendar month of (year, month0). */
export function previousMonth(year: number, month0: number): { y: number; m: number } {
  return month0 === 0 ? { y: year - 1, m: 11 } : { y: year, m: month0 - 1 };
}

/** Completion of a month against the one before it, in percentage points. Null when there is nothing to compare. */
export function monthComparison(year: number, month0: number, today: Date, data: StatsData): { current: number; previous: number; delta: number } | null {
  const cur = monthSummary(year, month0, today, data);
  const p = previousMonth(year, month0);
  const prev = monthSummary(p.y, p.m, today, data);
  const prefix = `${p.y}-${pad(p.m + 1)}-`;
  if (!cur.elapsed || !data.sessions.some((s) => s.day.startsWith(prefix))) return null;
  return { current: cur.completion, previous: prev.completion, delta: cur.completion - prev.completion };
}

export interface MissedZikr {
  /** Index in AZKAR. */
  readonly index: number;
  readonly missed: number;
  /** Started sessions this was measured over. */
  readonly of: number;
  /** The sessions it was missed in, newest first, with how many were left unsaid. */
  readonly when: readonly { day: string; kind: SessionKind; left: number }[];
}

/**
 * The azkar most often left undone between two days, most missed first.
 * Counted over sessions that were started (taps > 0) on days already over
 * (today can still be finished); a session that was completed misses
 * nothing, even if counts were raised later. Sessions saved before per-dhikr
 * tracking are skipped. Each result lists the sessions it was missed in and
 * how many were left: the count still owed, or the whole count when the
 * session was saved before per-dhikr counts were kept. Azkar made up later
 * (from the stats) no longer count as missed.
 */
export function mostMissed(
  sessions: readonly SessionRecord[],
  fromDay: string,
  toDay: string,
  today: string,
  limit = 3,
  makeups: readonly MadeUp[] = [],
  azkar: readonly Zikr[] = AZKAR,
): MissedZikr[] {
  const started = sessions.filter(
    (s) => s.day >= fromDay && s.day <= toDay && s.day < today && s.taps > 0 && maskFits(s.doneMask),
  );
  if (!started.length) return [];
  return AZKAR.map((_, index) => {
    if (isOpening(index)) return { index, missed: 0, of: started.length, when: [] };
    const madeUp = (s: SessionRecord) => makeups.some((m) => m.day === s.day && m.kind === s.kind && m.index === index);
    const left = (s: SessionRecord) => {
      const said = s.counts ? Number(s.counts.split(',')[index]) || 0 : 0;
      return Math.max(1, azkar[index].repeat - said);
    };
    const when = started
      .filter((s) => !isComplete(s) && maskAt(s.doneMask!, index) === '0' && !madeUp(s))
      .map((s) => ({ day: s.day, kind: s.kind, left: left(s) }))
      .sort((a, b) => (a.day === b.day ? a.kind.localeCompare(b.kind) : b.day.localeCompare(a.day)));
    return { index, missed: when.length, of: started.length, when };
  })
    .filter((m) => m.missed > 0)
    .sort((a, b) => b.missed - a.missed || a.index - b.index)
    .slice(0, limit);
}

/** Where counting the missed azkar starts: a day and the session that day (morning or evening). */
export interface MissedSince {
  readonly day: string;
  readonly kind: SessionKind;
}

/**
 * The azkar missed since a chosen day and session, up to yesterday: every
 * session in that span counts, including days the app was not opened (all of
 * that session's azkar are then owed, in full). Made-up ones are left out.
 * Sorted by how often each was missed; the screen pages through them.
 */
export function missedSince(
  sessions: readonly SessionRecord[],
  since: MissedSince,
  today: string,
  makeups: readonly MadeUp[] = [],
  azkar: readonly Zikr[] = AZKAR,
): MissedZikr[] {
  const byKey = new Map(sessions.map((s) => [`${s.day}:${s.kind}`, s]));
  const slots: { day: string; kind: SessionKind; rec?: SessionRecord }[] = [];
  const [y, m, d] = since.day.split('-').map(Number);
  for (let at = new Date(y, m - 1, d); ; at.setDate(at.getDate() + 1)) {
    const day = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
    if (day >= today) break;
    for (const kind of ['m', 'e'] as const) {
      if (day === since.day && since.kind === 'e' && kind === 'm') continue;
      slots.push({ day, kind, rec: byKey.get(`${day}:${kind}`) });
    }
  }
  if (!slots.length) return [];
  return azkar
    .map((z, index) => {
      const when = slots
        .filter(({ day, kind, rec }) => {
          if (makeups.some((x) => x.day === day && x.kind === kind && x.index === index)) return false;
          if (z.kind === 'opening') return false;
          if (!rec) return true;
          if (isComplete(rec)) return false;
          return maskFits(rec.doneMask) ? maskAt(rec.doneMask, index) === '0' : true;
        })
        .map(({ day, kind, rec }) => {
          const said = rec?.counts ? Number(rec.counts.split(',')[index]) || 0 : 0;
          return { day, kind, left: Math.max(1, z.repeat - said) };
        })
        .sort((a, b) => (a.day === b.day ? a.kind.localeCompare(b.kind) : b.day.localeCompare(a.day)));
      return { index, missed: when.length, of: slots.length, when };
    })
    .filter((x) => x.missed > 0)
    .sort((a, b) => b.missed - a.missed || a.index - b.index);
}

export interface WeekdayRate {
  /** 0 = Sunday … 6 = Saturday (Date#getDay). */
  readonly weekday: number;
  /** Completed sessions over possible sessions for that weekday (0–100). */
  readonly rate: number;
}

/**
 * Completion rate per weekday from the first recorded day up to today, and the
 * best of them. Null until something has been completed.
 */
export function weekdayRates(today: string, sessions: readonly SessionRecord[], essentials: readonly number[] = ESSENTIALS): { rates: WeekdayRate[]; best: WeekdayRate } | null {
  const days = sessions.map((s) => s.day).sort();
  if (!days.length || !sessions.some((s) => isRead(s, essentials))) return null;
  const seen = Array(7).fill(0);
  const done = Array(7).fill(0);
  for (let d = days[0]; d <= today; d = shift(d, 1)) {
    const [y, m, dd] = d.split('-').map(Number);
    const wd = new Date(y, m - 1, dd, 12).getDay();
    seen[wd] += 2;
    done[wd] += sessions.filter((s) => s.day === d && isRead(s, essentials)).length;
  }
  const rates = seen.map((n, weekday) => ({ weekday, rate: n ? Math.round((done[weekday] / n) * 100) : 0 }));
  const best = rates.reduce((a, b) => (b.rate > a.rate ? b : a));
  return { rates, best };
}

/** One square of the year heatmap. `fill` is null for days after today. */
export interface HeatCell {
  readonly day: string;
  readonly fill: DayFill | null;
}

/**
 * The last `weeks` weeks as Saturday-first columns ending with the current
 * week: columns[0] is the oldest week, each column holds Saturday..Friday.
 */
export function yearHeatmap(today: Date, sessions: readonly SessionRecord[], weeks = 53, essentials: readonly number[] = ESSENTIALS): HeatCell[][] {
  const todayKey = dayKey(today);
  const sinceSat = (today.getDay() + 1) % 7;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - sinceSat - (weeks - 1) * 7, 12);
  const byDay = new Map<string, SessionRecord[]>();
  for (const s of sessions) byDay.set(s.day, [...(byDay.get(s.day) ?? []), s]);
  const cols: HeatCell[][] = [];
  for (let w = 0; w < weeks; w += 1) {
    const col: HeatCell[] = [];
    for (let d = 0; d < 7; d += 1) {
      const key = dayKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d, 12));
      col.push({ day: key, fill: key > todayKey ? null : dayFill(key, byDay.get(key) ?? [], essentials) });
    }
    cols.push(col);
  }
  return cols;
}
