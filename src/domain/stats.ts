/**
 * Statistics, computed from daily session records. Pure: the database only
 * stores rows; every number on the stats screen is derived (and tested) here.
 */
import { AZKAR } from '../data/azkar';
import type { ProgressState, SessionKind } from './types';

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
}

export interface StatsData {
  readonly sessions: readonly SessionRecord[];
  /** Extra tahlil said after finishing, per day. */
  readonly extras: Readonly<Record<string, number>>;
}

const ESSENTIALS = AZKAR.map((z, i) => (z.essential ? i : -1)).filter((i) => i >= 0);

/** Session records for every bucket in the progress state. `previous` keeps completion times. */
export function recordsFromProgress(progress: ProgressState, nowMs: number, previous: readonly SessionRecord[] = []): SessionRecord[] {
  const out: SessionRecord[] = [];
  for (const [key, counts] of Object.entries(progress.buckets)) {
    const [kind, day] = key.split(':') as [SessionKind, string];
    const done = AZKAR.filter((z, i) => (counts[i] ?? 0) >= z.repeat).length;
    const essentialDone = ESSENTIALS.filter((i) => (counts[i] ?? 0) >= AZKAR[i].repeat).length;
    const taps = counts.reduce((a, b) => a + (b ?? 0), 0);
    const prev = previous.find((r) => r.day === day && r.kind === kind);
    const complete = done === AZKAR.length;
    out.push({
      day,
      kind,
      done,
      total: AZKAR.length,
      essentialDone,
      taps,
      completedAt: complete ? (prev?.completedAt ?? nowMs) : null,
    });
  }
  return out.sort((a, b) => (a.day === b.day ? a.kind.localeCompare(b.kind) : a.day.localeCompare(b.day)));
}

/** Fill of one calendar day: morning complete = half, both = full. */
export type DayFill = 'none' | 'morning' | 'evening' | 'full';

export function dayFill(day: string, sessions: readonly SessionRecord[]): DayFill {
  const m = sessions.find((s) => s.day === day && s.kind === 'm');
  const e = sessions.find((s) => s.day === day && s.kind === 'e');
  const mDone = !!m && m.done >= m.total;
  const eDone = !!e && e.done >= e.total;
  if (mDone && eDone) return 'full';
  if (mDone) return 'morning';
  if (eDone) return 'evening';
  return 'none';
}

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function shift(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + delta, 12));
}

/** A day "counts" for a streak when at least one session (morning or evening) is complete. */
function counts(day: string, sessions: readonly SessionRecord[]): boolean {
  return dayFill(day, sessions) !== 'none';
}

/**
 * Current streak: consecutive counted days ending today (or yesterday, so an
 * unfinished today does not break it). Best: the longest run on record.
 */
export function streaks(today: string, sessions: readonly SessionRecord[]): { current: number; best: number } {
  let start = counts(today, sessions) ? today : shift(today, -1);
  let current = 0;
  while (counts(start, sessions)) {
    current += 1;
    start = shift(start, -1);
  }
  const days = [...new Set(sessions.map((s) => s.day))].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    if (!counts(d, sessions)) {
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
}

export function monthSummary(year: number, month0: number, today: Date, data: StatsData): MonthSummary {
  const last = new Date(year, month0 + 1, 0).getDate();
  const isCurrent = today.getFullYear() === year && today.getMonth() === month0;
  const isPast = new Date(year, month0 + 1, 1) <= today;
  const elapsed = isCurrent ? today.getDate() : isPast ? last : 0;
  const prefix = `${year}-${pad(month0 + 1)}-`;
  const inMonth = data.sessions.filter((s) => s.day.startsWith(prefix) && Number(s.day.slice(8)) <= Math.max(elapsed, 0));
  const doneM = inMonth.filter((s) => s.kind === 'm' && s.done >= s.total);
  const doneE = inMonth.filter((s) => s.kind === 'e' && s.done >= s.total);
  const fullDays = doneM.filter((m) => doneE.some((e) => e.day === m.day)).length;
  const finishes = doneM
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
    avgMorningFinish: finishes.length ? Math.round(finishes.reduce((a, b) => a + b, 0) / finishes.length) : null,
  };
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
