/**
 * Plans local notifications for the coming days. Pure: the notification service
 * only turns this plan into OS calls, so all timing rules are unit-tested here.
 *
 * iOS keeps at most 64 pending local notifications, so the plan is capped and the
 * app re-plans every time it opens (and whenever settings change).
 *
 * Texts are short on purpose: a heads-up banner over another app shows only
 * one line of title and one of body, so nothing may need truncating.
 */
import { locationLabel } from '../data/places';
import { fmt } from '../i18n/format';
import { strings } from '../i18n/strings';
import { PRAYER_IDS, addDays, computeDayTimes } from './prayerTimes';
import { azkarWindow, reminderAt } from './azkarTime';
import { dateKey } from './sessions';
import type { PrayerId, SessionKind, Settings } from './types';
import { describe, todayOf, wirdDay } from './wird';

/** Longest title or body that still fits one line of a heads-up banner on a narrow phone. */
export const BANNER_LINE_MAX = 24;
export const MAX_SCHEDULED = 60;

/** sunrise-notify: the short takbir; sunrise-vibrate: a silent vibration. */
/** wird: the daily khatma reminder. */
export type PlannedKind = 'adhan' | 'notify' | 'azkar-m' | 'azkar-e' | 'sunrise-notify' | 'sunrise-vibrate' | 'wird';

export interface PlannedNotification {
  /** Stable id: same moment and purpose → same id. */
  readonly id: string;
  readonly at: Date;
  readonly kind: PlannedKind;
  /** Set for prayer alerts (adhan / notify). */
  readonly prayer?: PrayerId;
  readonly title: string;
  readonly body: string;
  /** Azkar reminders: the end of that azkar time (sunrise / Maghrib). */
  readonly endsAt?: Date;
}

export function planNotifications(now: Date, settings: Settings, days = 10): PlannedNotification[] {
  const plan: PlannedNotification[] = [];
  const t = strings(settings.language ?? 'ar');
  const f = fmt(settings.language ?? 'ar');
  const place = locationLabel(settings.location, settings.language ?? 'ar');
  for (let i = 0; i < days; i++) {
    const day = addDays(now, i);
    const times = computeDayTimes(day, settings.location, settings.offsets, settings.method);
    const dk = dateKey(day);

    for (const id of PRAYER_IDS) {
      const mode = settings.alerts[id];
      if (mode === 'silent') continue;
      plan.push({
        id: `${dk}:${id}`,
        at: times[id],
        kind: mode,
        prayer: id,
        title: t.notif.prayerTitle(t.prayers[id]),
        body: t.notif.prayerBody(place, f.clock(times[id])),
      });
    }

    if (settings.sunrise.alert !== 'silent') {
      plan.push({
        id: `${dk}:sunrise`,
        at: times.sunrise,
        kind: settings.sunrise.alert === 'notify' ? 'sunrise-notify' : 'sunrise-vibrate',
        title: t.notif.sunriseTitle,
        body: t.notif.prayerBody(place, f.clock(times.sunrise)),
      });
    }

    for (const kind of ['m', 'e'] as const) {
      const r = settings.reminders[kind];
      if (!r.on) continue;
      plan.push({
        id: `${dk}:azkar-${kind}`,
        at: reminderAt(kind, times, r),
        endsAt: azkarWindow(kind, times).end,
        kind: kind === 'm' ? 'azkar-m' : 'azkar-e',
        title: kind === 'm' ? t.notif.morningTitle : t.notif.eveningTitle,
        body: kind === 'm' ? t.notif.morningBody : t.notif.eveningBody,
      });
    }

    // The khatma reminder, with the pages of that day's portion as the plan now stands
    // (re-planned whenever a portion is marked read, so a read day drops out).
    const w = settings.wird;
    if (w.plan && w.reminder.on) {
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(w.reminder.minute / 60), w.reminder.minute % 60);
      const today = todayOf(w.plan, wirdDay(at, w.dayStart, times.fajr));
      if (!today.done && !today.finished) {
        const info = describe(w.plan.startAyah, today.portion);
        plan.push({ id: `${dk}:wird`, at, kind: 'wird', title: t.wird.notif.title, body: t.wird.pagesRange(info.fromPage, info.toPage) });
      }
    }
  }

  return plan
    .filter((p) => p.at.getTime() > now.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_SCHEDULED);
}

/** A vibrating reminder: from `at` until `until` (epoch ms), unless the azkar are opened first. */
export interface Nudge {
  readonly at: number;
  readonly until: number;
}

/** The vibrating reminders: one per planned azkar reminder, until that azkar time ends. */
export function nudgesFor(plan: readonly PlannedNotification[], settings: Settings): Nudge[] {
  if (!settings.azkarNudge) return [];
  return plan
    .filter((p) => (p.kind === 'azkar-m' || p.kind === 'azkar-e') && p.endsAt && p.endsAt.getTime() > p.at.getTime())
    .map((p) => ({ at: p.at.getTime(), until: p.endsAt!.getTime() }));
}

/**
 * The end of the session a list of azkar opened now belongs to: today's
 * sunrise for the morning; for the evening, today's Maghrib, or yesterday's
 * before Fajr (the evening session runs until Fajr). Opening the azkar silences
 * every vibrating reminder up to that moment.
 */
export function sessionEnd(kind: SessionKind, now: Date, settings: Settings): Date {
  const times = (d: Date) => computeDayTimes(d, settings.location, settings.offsets, settings.method);
  const today = times(now);
  if (kind === 'm') return today.sunrise;
  return now.getTime() < today.fajr.getTime() ? times(addDays(now, -1)).maghrib : today.maghrib;
}
