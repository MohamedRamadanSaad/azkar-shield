/**
 * Plans local notifications for the coming days. Pure: the notification service
 * only turns this plan into OS calls, so all timing rules are unit-tested here.
 *
 * iOS keeps at most 64 pending local notifications, so the plan is capped and the
 * app re-plans every time it opens (and whenever settings change).
 */
import { PRAYER_IDS, PRAYER_NAMES, addDays, computeDayTimes } from './prayerTimes';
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
        title: `حان الآن وقت صلاة ${PRAYER_NAMES[id]}`,
        body: settings.location.label,
      });
    }

    const offset = settings.reminderOffsetMin * 60000;
    if (settings.morningReminder) {
      plan.push({
        id: `${dk}:azkar-m`,
        at: new Date(times.fajr.getTime() + offset),
        kind: 'azkar-m',
        title: 'أذكار الصباح',
        body: 'املأ درع الصباح قبل أن تبدأ يومك',
      });
    }
    if (settings.eveningReminder) {
      plan.push({
        id: `${dk}:azkar-e`,
        at: new Date(times.asr.getTime() + offset),
        kind: 'azkar-e',
        title: 'أذكار المساء',
        body: 'ما تقوله الآن يُحسب لدرع المساء',
      });
    }
  }

  return plan
    .filter((p) => p.at.getTime() > now.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_SCHEDULED);
}
