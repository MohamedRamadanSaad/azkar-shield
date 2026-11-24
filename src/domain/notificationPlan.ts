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
/** Longest title or body that still fits one line of a heads-up banner on a narrow phone. */
export const BANNER_LINE_MAX = 24;
import { locationLabel } from '../data/places';
import { fmt } from '../i18n/format';
import { strings } from '../i18n/strings';
import { PRAYER_IDS, addDays, computeDayTimes } from './prayerTimes';
import { dateKey } from './sessions';
import type { PrayerId, Settings } from './types';

export const MAX_SCHEDULED = 60;

export type PlannedKind = 'adhan' | 'notify' | 'azkar-m' | 'azkar-e';

export interface PlannedNotification {
  /** Stable id: same moment and purpose → same id. */
  readonly id: string;
  readonly at: Date;
  readonly kind: PlannedKind;
  /** Set for prayer alerts (adhan / notify). */
  readonly prayer?: PrayerId;
  readonly title: string;
  readonly body: string;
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

    const offset = settings.reminderOffsetMin * 60000;
    if (settings.morningReminder) {
      plan.push({
        id: `${dk}:azkar-m`,
        at: new Date(times.fajr.getTime() + offset),
        kind: 'azkar-m',
        title: t.notif.morningTitle,
        body: t.notif.morningBody,
      });
    }
    if (settings.eveningReminder) {
      plan.push({
        id: `${dk}:azkar-e`,
        at: new Date(times.asr.getTime() + offset),
        kind: 'azkar-e',
        title: t.notif.eveningTitle,
        body: t.notif.eveningBody,
      });
    }
  }

  return plan
    .filter((p) => p.at.getTime() > now.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_SCHEDULED);
}
