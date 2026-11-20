import { MAX_SCHEDULED, planNotifications } from '../../src/domain/notificationPlan';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { DEFAULT_SETTINGS, withAlert } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';

const NOW = new Date(2026, 10, 19, 13, 0); // after Dhuhr, before Asr

describe('planNotifications', () => {
  it('only plans future moments, sorted, within the iOS cap', () => {
    const plan = planNotifications(NOW, DEFAULT_SETTINGS, 10);
    expect(plan.length).toBeLessThanOrEqual(MAX_SCHEDULED);
    expect(plan[0].at.getTime()).toBeGreaterThan(NOW.getTime());
    for (let i = 1; i < plan.length; i++) {
      expect(plan[i].at.getTime()).toBeGreaterThanOrEqual(plan[i - 1].at.getTime());
    }
  });

  it('starts with today\'s Asr adhan and skips prayers already passed', () => {
    const plan = planNotifications(NOW, DEFAULT_SETTINGS, 1);
    const ids = plan.map((p) => p.id);
    expect(ids[0]).toBe('2026-11-19:asr');
    expect(ids).not.toContain('2026-11-19:fajr');
    expect(ids).not.toContain('2026-11-19:dhuhr');
    expect(ids).not.toContain('2026-11-19:azkar-m');
  });

  it('places azkar reminders 15 minutes after Fajr and Asr', () => {
    const times = computeDayTimes(NOW, DEFAULT_SETTINGS.location);
    const plan = planNotifications(NOW, DEFAULT_SETTINGS, 1);
    const evening = plan.find((p) => p.kind === 'azkar-e')!;
    expect(evening.at.getTime() - times.asr.getTime()).toBe(15 * 60000);
    const tomorrow = planNotifications(new Date(2026, 10, 20, 0, 30), DEFAULT_SETTINGS, 1);
    const morning = tomorrow.find((p) => p.kind === 'azkar-m')!;
    const times20 = computeDayTimes(new Date(2026, 10, 20, 12), DEFAULT_SETTINGS.location);
    expect(morning.at.getTime() - times20.fajr.getTime()).toBe(15 * 60000);
  });

  it('skips silent prayers and keeps the chosen kind for others', () => {
    let settings: Settings = withAlert(DEFAULT_SETTINGS, 'maghrib', 'silent');
    settings = withAlert(settings, 'isha', 'notify');
    const plan = planNotifications(NOW, settings, 1);
    expect(plan.find((p) => p.id.endsWith(':maghrib'))).toBeUndefined();
    expect(plan.find((p) => p.id.endsWith(':isha'))!.kind).toBe('notify');
    expect(plan.find((p) => p.id.endsWith(':asr'))!.kind).toBe('adhan');
  });

  it('omits reminders that are turned off', () => {
    const settings = { ...DEFAULT_SETTINGS, morningReminder: false, eveningReminder: false };
    const plan = planNotifications(NOW, settings, 3);
    expect(plan.some((p) => p.kind === 'azkar-m' || p.kind === 'azkar-e')).toBe(false);
  });

  it('respects manual offsets', () => {
    const settings = { ...DEFAULT_SETTINGS, offsets: { ...DEFAULT_SETTINGS.offsets, asr: 3 } };
    const base = planNotifications(NOW, DEFAULT_SETTINGS, 1).find((p) => p.id.endsWith(':asr'))!;
    const shifted = planNotifications(NOW, settings, 1).find((p) => p.id.endsWith(':asr'))!;
    expect(shifted.at.getTime() - base.at.getTime()).toBe(3 * 60000);
  });

  it('tags prayer alerts with their prayer', () => {
    const plan = planNotifications(NOW, DEFAULT_SETTINGS, 1);
    expect(plan.find((p) => p.id.endsWith(':asr'))!.prayer).toBe('asr');
    expect(plan.find((p) => p.kind === 'azkar-e')!.prayer).toBeUndefined();
  });

  it('writes Arabic titles with the prayer name', () => {
    const plan = planNotifications(NOW, DEFAULT_SETTINGS, 1);
    expect(plan[0].title).toBe('حان الآن وقت صلاة العصر');
  });

  it('caps a long horizon at the maximum', () => {
    expect(planNotifications(NOW, DEFAULT_SETTINGS, 30)).toHaveLength(MAX_SCHEDULED);
  });
});
