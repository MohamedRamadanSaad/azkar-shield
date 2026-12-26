/**
 * The day's two azkar sessions for the prayer widgets (Mohamed, 20 Dec): whether each is read,
 * and when its reminder comes. A session counts as read when all of it is said, or all of the
 * azkar starred for «مستعجل؟» (the same rule as the stats, Safiya, 20 Dec); the opening line
 * never counts. Pure, like the snapshot.
 */
import { reminderAt, azkarWindow } from './azkarTime';
import { addDays, computeDayTimes } from './prayerTimes';
import { summarize } from './progress';
import { sessionKey } from './sessions';
import type { ProgressState, SessionKey, SessionKind, Settings, Zikr } from './types';

export type AzkarDayState = 'read' | 'later' | 'now' | 'missed';

export interface AzkarDayLine {
  readonly kind: SessionKind;
  readonly state: AzkarDayState;
  /** When its reminder fires (or its time starts, with the reminder off); for «later» only. */
  readonly atMs: number | null;
}

export interface AzkarDay {
  readonly m: AzkarDayLine;
  readonly e: AzkarDayLine;
  /** The session the small widget shows: the one open now if not read, else the next one. */
  readonly show: AzkarDayLine;
  /** Both of the day's sessions read: the shield is full. */
  readonly both: boolean;
  /** 0, 50 or 100: half the shield for each session read. */
  readonly percent: number;
}

/** Whether a session is read: all of it, or all its starred («مستعجل؟») azkar. */
export function sessionRead(progress: ProgressState, key: SessionKey, azkar: readonly Zikr[]): boolean {
  const s = summarize(progress, key, azkar);
  if (s.complete) return true;
  const starred = azkar.map((z, i) => (z.essential && z.kind !== 'opening' ? i : -1)).filter((i) => i >= 0);
  return starred.length > 0 && starred.every((i) => s.lit[i]);
}

export function azkarDay(now: Date, settings: Settings, progress: ProgressState, azkar: readonly Zikr[]): AzkarDay {
  const t = now.getTime();
  const todayTimes = computeDayTimes(now, settings.location, settings.offsets, settings.method, settings.asr);
  // Before Fajr the day's sessions are still yesterday's.
  const day = t < todayTimes.fajr.getTime() ? addDays(now, -1) : now;
  const times = day === now ? todayTimes : computeDayTimes(day, settings.location, settings.offsets, settings.method, settings.asr);
  const lineOf = (kind: SessionKind, d: Date, dt: typeof times): AzkarDayLine => {
    if (sessionRead(progress, sessionKey(kind, d), azkar)) return { kind, state: 'read', atMs: null };
    const w = azkarWindow(kind, dt);
    const r = settings.reminders[kind];
    const at = r.on ? reminderAt(kind, dt, r).getTime() : w.start.getTime();
    if (t < at) return { kind, state: 'later', atMs: at };
    if (t < w.end.getTime()) return { kind, state: 'now', atMs: null };
    return { kind, state: 'missed', atMs: null };
  };
  const m = lineOf('m', day, times);
  const e = lineOf('e', day, times);
  // The one open now or next: the morning until Asr, then the evening; once the evening is read
  // (or over) the next day's morning.
  const eveningTime = t >= times.asr.getTime();
  let show: AzkarDayLine;
  if (!eveningTime) show = m.state === 'read' || m.state === 'missed' ? e : m;
  else if (e.state !== 'read' && e.state !== 'missed') show = e;
  else {
    const next = addDays(day, 1);
    show = lineOf('m', next, computeDayTimes(next, settings.location, settings.offsets, settings.method, settings.asr));
  }
  const percent = (m.state === 'read' ? 50 : 0) + (e.state === 'read' ? 50 : 0);
  return { m, e, show, both: percent === 100, percent };
}
