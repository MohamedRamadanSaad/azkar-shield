import { BANNER_LINE_MAX, MAX_SCHEDULED, RAWATIB_AFTER_MIN, RAWATIB_AHEAD, nudgesAt, nudgesFor, planNotifications, sessionEnd } from '../../src/domain/notificationPlan';
import { addDays, computeDayTimes } from '../../src/domain/prayerTimes';
import { DEFAULT_SETTINGS, mergeSettings, withAlert } from '../../src/domain/settings';
import { PLACES } from '../../src/data/places';
import type { Settings } from '../../src/domain/types';

const NOW = new Date(2026, 10, 19, 13, 0); // after Dhuhr, before Asr

describe('planNotifications', () => {
  it('only plans future moments, sorted, within the iOS cap', () => {
    const plan = planNotifications(NOW, DEFAULT_SETTINGS, 10);
    expect(plan.filter((p) => p.kind !== 'rawatib').length).toBeLessThanOrEqual(MAX_SCHEDULED);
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

  it('places the morning reminder 20 minutes before sunrise and the evening one 20 minutes before Maghrib (Mohamed, 2 Jan)', () => {
    const times = computeDayTimes(NOW, DEFAULT_SETTINGS.location);
    const plan = planNotifications(NOW, DEFAULT_SETTINGS, 1);
    const evening = plan.find((p) => p.kind === 'azkar-e')!;
    expect(times.maghrib.getTime() - evening.at.getTime()).toBe(20 * 60000);
    const tomorrow = planNotifications(new Date(2026, 10, 20, 0, 30), DEFAULT_SETTINGS, 1);
    const morning = tomorrow.find((p) => p.kind === 'azkar-m')!;
    const times20 = computeDayTimes(new Date(2026, 10, 20, 12), DEFAULT_SETTINGS.location);
    expect(times20.sunrise.getTime() - morning.at.getTime()).toBe(20 * 60000);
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
    const off = { on: false, anchor: 'after' as const, minutes: 15 };
    const settings = { ...DEFAULT_SETTINGS, reminders: { m: off, e: off } };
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
    expect(plan[0].title).toBe('حان وقت صلاة العصر');
    expect(plan[0].body).toMatch(/^الرياض، \d|^الرياض، [٠-٩]/);
  });

  it('caps a long horizon at the maximum', () => {
    const plan = planNotifications(NOW, DEFAULT_SETTINGS, 30);
    expect(plan.filter((p) => p.kind !== 'rawatib')).toHaveLength(MAX_SCHEDULED);
    expect(plan.filter((p) => p.kind === 'rawatib')).toHaveLength(RAWATIB_AHEAD);
  });
});

describe('the regular sunnah after the adhan (Mohamed, 13 Dec; restored 20 Dec)', () => {
  it('follows each adhan by a few minutes with that prayer\'s sunnah, quiet, and opens its hadith', () => {
    const plan = planNotifications(NOW, DEFAULT_SETTINGS, 1);
    const rawatib = plan.filter((p) => p.kind === 'rawatib');
    // Thursday 19 Nov after Dhuhr: Asr, Maghrib, Isha.
    expect(rawatib.map((p) => p.prayer)).toEqual(['asr', 'maghrib', 'isha']);
    for (const r of rawatib) {
      const adhan = plan.find((p) => p.kind === 'adhan' && p.prayer === r.prayer)!;
      expect(r.at.getTime() - adhan.at.getTime()).toBe(RAWATIB_AFTER_MIN * 60_000);
    }
    expect(rawatib[1]).toEqual(expect.objectContaining({ title: 'سنة المغرب', body: 'ركعتان بعد الصلاة', sunnah: 'maghrib' }));
    expect(rawatib[0]).toEqual(expect.objectContaining({ title: 'قبل العصر', body: 'يُستحب أربع ركعات قبلها' }));
  });

  it('carries the Friday line at Dhuhr on a Friday', () => {
    const friday = new Date(2026, 10, 20, 0, 30);
    const dhuhr = planNotifications(friday, DEFAULT_SETTINGS, 1).find((p) => p.kind === 'rawatib' && p.prayer === 'dhuhr')!;
    expect(dhuhr).toEqual(expect.objectContaining({ title: 'سنة الجمعة', body: 'أربع بعدها أو ركعتان', sunnah: 'jumuah' }));
  });

  it('is on by default, follows its switch, and stays silent for a silent prayer', () => {
    expect(DEFAULT_SETTINGS.rawatib).toBe(true);
    expect(mergeSettings({}).rawatib).toBe(true);
    expect(mergeSettings({ rawatib: false } as never).rawatib).toBe(false);
    expect(planNotifications(NOW, { ...DEFAULT_SETTINGS, rawatib: false }, 1).some((p) => p.kind === 'rawatib')).toBe(false);
    const quietAsr = withAlert(DEFAULT_SETTINGS, 'asr', 'silent');
    expect(planNotifications(NOW, quietAsr, 1).filter((p) => p.kind === 'rawatib').map((p) => p.prayer)).toEqual(['maghrib', 'isha']);
  });
});

describe('banner texts fit one line', () => {
  it('keeps every title and body short in both languages, for every place in the list', () => {
    for (const language of ['ar', 'en'] as const) {
      for (const place of PLACES) {
        const location = { latitude: place.latitude, longitude: place.longitude, label: place.name, placeId: place.id };
        const plan = planNotifications(new Date(2026, 10, 19, 1), { ...DEFAULT_SETTINGS, language, location, sunrise: { alert: 'notify' as const, showInWidget: false } }, 1);
        for (const p of plan) {
          expect([language, place.id, p.title, p.title.length <= BANNER_LINE_MAX]).toEqual([language, place.id, p.title, true]);
          expect([language, place.id, p.body, p.body.length <= BANNER_LINE_MAX]).toEqual([language, place.id, p.body, true]);
        }
      }
    }
  });
});

describe('reminders before the end, and sunrise', () => {
  it('places "before" reminders ahead of sunrise and Maghrib, clamped inside the azkar time', () => {
    const times = computeDayTimes(NOW, DEFAULT_SETTINGS.location);
    const settings = { ...DEFAULT_SETTINGS, reminders: { m: { on: true, anchor: 'before' as const, minutes: 20 }, e: { on: true, anchor: 'before' as const, minutes: 20 } } };
    const plan = planNotifications(new Date(2026, 10, 19, 0, 30), settings, 1);
    expect(plan.find((p) => p.kind === 'azkar-m')!.at.getTime()).toBe(times.sunrise.getTime() - 20 * 60000);
    expect(plan.find((p) => p.kind === 'azkar-e')!.at.getTime()).toBe(times.maghrib.getTime() - 20 * 60000);
    // 120 minutes before sunrise is before Fajr: it stays at Fajr
    const early = planNotifications(new Date(2026, 10, 19, 0, 30), { ...settings, reminders: { ...settings.reminders, m: { on: true, anchor: 'before', minutes: 120 } } }, 1);
    expect(early.find((p) => p.kind === 'azkar-m')!.at.getTime()).toBe(times.fajr.getTime());
  });

  it('plans sunrise as a takbir by default, a silent vibration or nothing, never as a prayer', () => {
    const times = computeDayTimes(NOW, DEFAULT_SETTINGS.location);
    const at = new Date(2026, 10, 19, 0, 30);
    expect(planNotifications(at, DEFAULT_SETTINGS, 1).find((p) => p.id.endsWith(':sunrise'))!.kind).toBe('sunrise-notify');
    expect(planNotifications(at, { ...DEFAULT_SETTINGS, sunrise: { alert: 'silent', showInWidget: false } }, 1).some((p) => p.kind.startsWith('sunrise'))).toBe(false);
    const takbir = planNotifications(at, { ...DEFAULT_SETTINGS, sunrise: { alert: 'notify', showInWidget: false } }, 1).find((p) => p.id.endsWith(':sunrise'))!;
    expect(takbir.kind).toBe('sunrise-notify');
    expect(takbir.at.getTime()).toBe(times.sunrise.getTime());
    expect(takbir.prayer).toBeUndefined();
    expect(takbir.title).toBe('حان وقت الشروق');
    const vib = planNotifications(at, { ...DEFAULT_SETTINGS, sunrise: { alert: 'vibrate', showInWidget: false } }, 1).find((p) => p.id.endsWith(':sunrise'))!;
    expect(vib.kind).toBe('sunrise-vibrate');
  });
});

describe('vibrating azkar reminders', () => {
  const before = { ...DEFAULT_SETTINGS, reminders: { m: { on: true, anchor: 'before' as const, minutes: 20 }, e: { on: true, anchor: 'after' as const, minutes: 15 } } };
  const at = new Date(2026, 10, 19, 0, 30);
  const times = computeDayTimes(at, DEFAULT_SETTINGS.location);

  it('is on by default (Mohamed, 20 Dec): turned on once more for every phone with v11 (2 Jan), then a stored choice survives', () => {
    expect(DEFAULT_SETTINGS.azkarNudge).toBe(true);
    expect(mergeSettings(undefined).azkarNudge).toBe(true);
    // Saved before v11, whatever it was: on once.
    expect(mergeSettings({ settingsVersion: 6, azkarNudge: false } as never).azkarNudge).toBe(true);
    expect(mergeSettings({ settingsVersion: 6 } as never).azkarNudge).toBe(true);
    expect(mergeSettings({ settingsVersion: 10, azkarNudge: false } as never).azkarNudge).toBe(true);
    // From v11 a choice is kept, off included.
    expect(mergeSettings({ settingsVersion: 11, azkarNudge: false } as never).azkarNudge).toBe(false);
    expect(mergeSettings({ settingsVersion: 11, azkarNudge: true } as never).azkarNudge).toBe(true);
    expect(mergeSettings({ settingsVersion: 11, azkarNudge: 'yes' } as never).azkarNudge).toBe(true);
    const off = { ...before, azkarNudge: false };
    expect(nudgesFor(planNotifications(at, off, 1), off)).toEqual([]);
  });

  it('starts with each reminder (the one set before sunrise included) and lasts until that azkar time ends', () => {
    const on = { ...before, azkarNudge: true };
    const nudges = nudgesFor(planNotifications(at, on, 1), on);
    expect(nudges).toEqual([
      { at: times.sunrise.getTime() - 20 * 60000, until: times.sunrise.getTime() },
      { at: times.asr.getTime() + 15 * 60000, until: times.maghrib.getTime() },
    ]);
  });

  it('keeps a reminder that is already vibrating when the app re-plans (morning bug, 15 Dec)', () => {
    const on = { ...before, azkarNudge: true };
    // Ten minutes after the morning reminder started, before sunrise: the app is opened and re-plans.
    const during = new Date(times.sunrise.getTime() - 10 * 60000);
    const nudges = nudgesAt(during, on);
    expect(nudges[0]).toEqual({ at: times.sunrise.getTime() - 20 * 60000, until: times.sunrise.getTime() });
    // The evening one of the same day and the next days follow; nothing already over is kept.
    expect(nudges[1]).toEqual({ at: times.asr.getTime() + 15 * 60000, until: times.maghrib.getTime() });
    for (const n of nudges) expect(n.until).toBeGreaterThan(during.getTime());
    // The same holds for the evening one between its time and Maghrib.
    const evening = new Date(times.maghrib.getTime() - 5 * 60000);
    expect(nudgesAt(evening, on)[0]).toEqual({ at: times.asr.getTime() + 15 * 60000, until: times.maghrib.getTime() });
  });

  it('only for reminders that are on', () => {
    const on = { ...before, azkarNudge: true, reminders: { ...before.reminders, e: { ...before.reminders.e, on: false } } };
    expect(nudgesFor(planNotifications(at, on, 1), on)).toHaveLength(1);
  });

  it('opening the azkar silences the session they belong to', () => {
    expect(sessionEnd('m', at, DEFAULT_SETTINGS)).toEqual(times.sunrise);
    expect(sessionEnd('e', new Date(2026, 10, 19, 16, 0), DEFAULT_SETTINGS)).toEqual(times.maghrib);
    // Evening azkar read after midnight belong to yesterday's evening: today's reminder stays.
    const yesterday = computeDayTimes(addDays(at, -1), DEFAULT_SETTINGS.location);
    expect(sessionEnd('e', at, DEFAULT_SETTINGS)).toEqual(yesterday.maghrib);
  });
});

describe('nudgeSession', () => {
  const { nudgeSession } = require('../../src/domain/notificationPlan') as typeof import('../../src/domain/notificationPlan');
  const now = new Date(2026, 10, 19, 13, 0);
  it('names the session whose end the taps run to', () => {
    expect(nudgeSession(sessionEnd('e', now, DEFAULT_SETTINGS).getTime(), now, DEFAULT_SETTINGS)).toBe('e');
    expect(nudgeSession(sessionEnd('m', now, DEFAULT_SETTINGS).getTime(), now, DEFAULT_SETTINGS)).toBe('m');
  });
  it('before Fajr, the evening taps still end at yesterday Maghrib', () => {
    const early = new Date(2026, 10, 19, 3, 0);
    expect(nudgeSession(sessionEnd('e', early, DEFAULT_SETTINGS).getTime(), early, DEFAULT_SETTINGS)).toBe('e');
  });
  it('a test vibration goes to the nearer session', () => {
    expect(nudgeSession(sessionEnd('e', now, DEFAULT_SETTINGS).getTime() - 2 * 60000, now, DEFAULT_SETTINGS)).toBe('e');
  });
});

describe('tapping the regular sunnah notification', () => {
  it('opens the hadith of that sunnah; the Friday line, which has none, opens the home page', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { openTargetOf } = require('../../src/services/notifications');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { openForTarget } = require('../../src/ui/routes');
    expect(openTargetOf({ kind: 'rawatib', prayer: 'fajr', sunnah: 'fajr' })).toBe('rawatib:fajr');
    expect(openTargetOf({ kind: 'rawatib', prayer: 'fajr', sunnah: 'nope' })).toBeNull();
    expect(openForTarget('rawatib:fajr')).toEqual({ route: { name: 'hadithRead', id: 66400, list: [66400], back: { name: 'home' } } });
    expect(openForTarget('rawatib:jumuah')).toEqual({ route: { name: 'home' } });
  });
});
