/**
 * The time of each azkar session and what the app and widget should say about
 * it. Pure, so every rule is unit-tested.
 *
 *   Morning azkar: from Fajr until sunrise.   Evening azkar: from Asr until Maghrib.
 *
 * Reminder "after": N minutes after the start (Fajr / Asr).
 * Reminder "before": N minutes before the end (sunrise / Maghrib) — the last
 * moment that still leaves time to say them all.
 *
 * Alert shown on the widget and in the app while the session's azkar are not done:
 *   - "due"    (an exclamation badge): from the reminder time on, for an "after"
 *              reminder; and for both kinds once the time has ended.
 *   - "urgent" (a softly pulsing orange lamp with a countdown to the end):
 *              from the "before" reminder until the end.
 * Nothing is shown once the session is complete, or when the alert is switched off.
 */
import type { AzkarReminder, DayTimes, SessionKind, Settings } from './types';

export interface AzkarWindow {
  readonly start: Date;
  readonly end: Date;
}

export function azkarWindow(kind: SessionKind, times: DayTimes): AzkarWindow {
  return kind === 'm' ? { start: times.fajr, end: times.sunrise } : { start: times.asr, end: times.maghrib };
}

/** When the reminder fires, kept inside the azkar time. */
export function reminderAt(kind: SessionKind, times: DayTimes, r: AzkarReminder): Date {
  const w = azkarWindow(kind, times);
  const ms = r.minutes * 60000;
  const at = r.anchor === 'after' ? w.start.getTime() + ms : w.end.getTime() - ms;
  return new Date(Math.min(Math.max(at, w.start.getTime()), w.end.getTime()));
}

export type AzkarAlertLevel = 'none' | 'due' | 'urgent';

export interface AzkarAlert {
  readonly level: AzkarAlertLevel;
  readonly kind: SessionKind;
  /** End of the azkar time (sunrise / Maghrib); the countdown target when urgent. */
  readonly endsAt: Date | null;
  /** The next moment the alert changes by itself, for refreshing the widget. */
  readonly changesAt: Date | null;
}

/**
 * @param kind     the session the shield shows now (morning from Fajr to Asr, evening from Asr to Fajr)
 * @param times    prayer times of the day that session belongs to
 * @param complete whether that session's azkar are all done
 */
export function azkarAlert(now: Date, kind: SessionKind, times: DayTimes, settings: Settings, complete: boolean): AzkarAlert {
  const none = (changesAt: Date | null = null): AzkarAlert => ({ level: 'none', kind, endsAt: null, changesAt });
  if (complete || !settings.azkarAlertInWidget) return none();
  const r = settings.reminders[kind];
  const w = azkarWindow(kind, times);
  const t = now.getTime();
  const from = reminderAt(kind, times, r);
  if (t >= w.end.getTime()) return { level: 'due', kind, endsAt: w.end, changesAt: null };
  if (t < from.getTime()) return none(from);
  if (r.anchor === 'before') return { level: 'urgent', kind, endsAt: w.end, changesAt: w.end };
  return { level: 'due', kind, endsAt: w.end, changesAt: null };
}
