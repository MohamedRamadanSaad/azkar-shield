import {
  formatClock,
  formatCountdown,
  formatCountdownClock,
  formatGregorian,
  formatHijriShort,
  formatHijri,
  timesPhrase,
  toArabicDigits,
} from '../../src/domain/arabic';
import { DEFAULT_SETTINGS, mergeSettings, withAlert } from '../../src/domain/settings';

describe('arabic formatting', () => {
  it('converts digits', () => {
    expect(toArabicDigits(2026)).toBe('٢٠٢٦');
    expect(toArabicDigits('a1b0')).toBe('a١b٠');
  });

  it('formats 12-hour clock times with ص/م', () => {
    expect(formatClock(new Date(2026, 10, 19, 4, 51))).toBe('٤:٥١ ص');
    expect(formatClock(new Date(2026, 10, 19, 14, 4))).toBe('٢:٠٤ م');
    expect(formatClock(new Date(2026, 10, 19, 0, 5))).toBe('١٢:٠٥ ص');
    expect(formatClock(new Date(2026, 10, 19, 12, 0))).toBe('١٢:٠٠ م');
  });

  it('formats countdowns with correct Arabic plurals', () => {
    const t0 = 0;
    const min = 60000;
    expect(formatCountdown(t0, 0)).toBe('الآن');
    expect(formatCountdown(t0, 1 * min)).toBe('بعد دقيقة');
    expect(formatCountdown(t0, 2 * min)).toBe('بعد دقيقتين');
    expect(formatCountdown(t0, 5 * min)).toBe('بعد ٥ دقائق');
    expect(formatCountdown(t0, 38 * min)).toBe('بعد ٣٨ دقيقة');
    expect(formatCountdown(t0, 60 * min)).toBe('بعد ساعة');
    expect(formatCountdown(t0, 125 * min)).toBe('بعد ساعتين و٥ دقائق');
    expect(formatCountdown(t0, 411 * min)).toBe('بعد ٦ ساعات و٥١ دقيقة');
    expect(formatCountdown(t0, 30 * 1000)).toBe('بعد دقيقة');
  });

  it('formats repeat counts', () => {
    expect(timesPhrase(1)).toBe('مرة');
    expect(timesPhrase(2)).toBe('مرتين');
    expect(timesPhrase(7)).toBe('٧ مرات');
    expect(timesPhrase(100)).toBe('١٠٠ مرة');
  });

  it('formats the Umm al-Qura Hijri date', () => {
    expect(formatHijri(new Date(2026, 10, 19, 12))).toContain('جمادى الآخرة');
    expect(formatHijri(new Date(2026, 10, 19, 12))).toContain('١٤٤٨');
  });

  it('formats the Gregorian date in Arabic', () => {
    const s = formatGregorian(new Date(2026, 10, 19, 12));
    expect(s).toContain('الخميس');
    expect(s).toContain('١٩');
  });
});

describe('clock countdown and short Hijri', () => {
  it('formats the remaining time as h:mm:ss in Arabic digits', () => {
    expect(formatCountdownClock(0, (2 * 3600 + 5 * 60 + 9) * 1000)).toBe('٢:٠٥:٠٩');
    expect(formatCountdownClock(5000, 1000)).toBe('٠:٠٠:٠٠');
  });

  it('gives the Hijri day and month without the year', () => {
    const h = formatHijriShort(new Date(2026, 10, 19, 12));
    expect(h).toMatch(/^[٠-٩]+ /);
    expect(h).not.toMatch(/١٤٤٨/);
  });
});

describe('settings', () => {
  it('falls back to defaults for missing or broken data', () => {
    expect(mergeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(mergeSettings('garbage')).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid stored values and rejects invalid ones', () => {
    const merged = mergeSettings({
      alerts: { fajr: 'notify', dhuhr: 'loud' },
      offsets: { asr: 99, isha: -4 },
      location: { latitude: 21.42, longitude: 39.82, label: 'مكة' },
      fontSize: 200,
      morningReminder: false,
    });
    expect(merged.alerts.fajr).toBe('notify');
    expect(merged.alerts.dhuhr).toBe('adhan');
    expect(merged.offsets.asr).toBe(30);
    expect(merged.offsets.isha).toBe(-4);
    expect(merged.location.label).toBe('مكة');
    expect(merged.fontSize).toBe(34);
    // whatever they were: on, twenty minutes before the end of their time (version 11)
    expect(merged.reminders.m).toEqual({ on: true, anchor: 'before', minutes: 20 });
    expect(merged.reminders.e).toEqual({ on: true, anchor: 'before', minutes: 20 });
  });

  it('puts both azkar reminders on, twenty minutes before sunrise and before Maghrib, on every phone, once (Mohamed, 2 Jan)', () => {
    const twenty = { on: true, anchor: 'before' as const, minutes: 20 };
    const own = { on: false, anchor: 'after' as const, minutes: 30 };
    expect(DEFAULT_SETTINGS.reminders).toEqual({ m: twenty, e: twenty });
    for (const settingsVersion of [undefined, 3, 5, 9, 10]) expect(mergeSettings({ settingsVersion, reminders: { m: own, e: own } } as never).reminders).toEqual({ m: twenty, e: twenty });
    // The sound he chose for it stays.
    expect(mergeSettings({ settingsVersion: 10, reminders: { m: { ...own, sound: 'jamanahum' }, e: own } } as never).reminders.m).toEqual({ ...twenty, sound: 'jamanahum' });
    // Changed after that, it is his: opened again and again, it is not touched.
    let s = mergeSettings({ settingsVersion: 10 } as never);
    s = { ...s, azkarNudge: false, reminders: { m: own, e: { ...own, on: true } } };
    for (let open = 0; open < 3; open++) s = mergeSettings(JSON.parse(JSON.stringify(s)));
    expect([s.reminders, s.azkarNudge]).toEqual([{ m: own, e: { ...own, on: true } }, false]);
  });

  it('migrates v3 reminders and vibration and validates the new v4 fields', () => {
    const v3 = mergeSettings({ settingsVersion: 3, morningReminder: true, eveningReminder: false, reminderOffsetMin: 30, vibrate: false });
    expect(v3.vibration).toEqual({ adhan: false, notifications: true, zikrDone: true, zikrCount: true });
    expect(v3.sunrise).toEqual({ alert: 'notify', showInWidget: false }); // the old silent default moves to the takbir
    expect(v3.azkarAlertInWidget).toBe(true);
    const v4 = mergeSettings({
      settingsVersion: 11,
      reminders: { m: { on: true, anchor: 'before', minutes: 500 }, e: { on: 'x', anchor: 'sideways', minutes: 20 } },
      sunrise: { alert: 'adhan', showInWidget: true },
      vibration: { adhan: true, notifications: false, zikrDone: 'no' },
      azkarAlertInWidget: false,
    } as never);
    expect(v4.reminders.m).toEqual({ on: true, anchor: 'before', minutes: 120 });
    expect(v4.reminders.e).toEqual({ on: true, anchor: 'before', minutes: 20 }); // broken fields take today's default
    expect(v4.sunrise).toEqual({ alert: 'notify', showInWidget: true }); // sunrise never gets an adhan
    expect(v4.vibration).toEqual({ adhan: true, notifications: false, zikrDone: true, zikrCount: true });
    expect(v4.azkarAlertInWidget).toBe(false);
  });

  it('moves the default reading sizes of before (22, then 19) to the new one, and keeps what was chosen', () => {
    expect(DEFAULT_SETTINGS.fontSize).toBe(23);
    expect(mergeSettings({ fontSize: 22 }).fontSize).toBe(23); // stored by version 1
    expect(mergeSettings({ fontSize: 26 }).fontSize).toBe(26); // a real user choice
    expect(mergeSettings({ settingsVersion: 2, fontSize: 22 }).fontSize).toBe(22); // chosen after the change
    expect(mergeSettings({ settingsVersion: 8, fontSize: 19 }).fontSize).toBe(23); // never changed
    expect(mergeSettings({ settingsVersion: 8, fontSize: 21 }).fontSize).toBe(21);
    expect(mergeSettings({ settingsVersion: 9, fontSize: 19 }).fontSize).toBe(19); // chosen after the change
    expect(mergeSettings({}).settingsVersion).toBe(11);
    // Silent sunrise chosen from version 5 on is kept.
    expect(mergeSettings({ settingsVersion: 5, sunrise: { alert: 'silent', showInWidget: false } }).sunrise.alert).toBe('silent');
  });

  it('makes Sheikh Mohamed Omran\u2019s adhan Fajr\u2019s on every phone, once, and then leaves it to its owner (Mohamed, 1 Jan)', () => {
    const omran = { source: 'muezzin', muezzin: 'october' };
    const none = { dhuhr: null, asr: null, maghrib: null, isha: null };
    // A new install, and every phone that has the app: whatever its voice, and whatever its Fajr was.
    expect(DEFAULT_SETTINGS.prayerAdhan).toEqual({ fajr: omran, ...none });
    for (const settingsVersion of [undefined, 1, 7, 9, 10])
      for (const fajr of [null, { source: 'muezzin', muezzin: 'tobar' }, { source: 'file', file: { uri: 'content://x', name: 'x' } }]) {
        const s = mergeSettings({ settingsVersion, muezzin: 'surayhi', alerts: { ...DEFAULT_SETTINGS.alerts, fajr: 'silent' }, prayerAdhan: { ...none, fajr, asr: { source: 'muezzin', muezzin: 'tobar' } } } as never);
        expect(s.prayerAdhan.fajr).toEqual(omran);
        // Fajr\u2019s adhan alone: the voice, the other prayers, and a Fajr kept silent are as they were.
        expect([s.muezzin, s.prayerAdhan.asr, s.prayerAdhan.isha, s.alerts.fajr]).toEqual(['surayhi', { source: 'muezzin', muezzin: 'tobar' }, null, 'silent']);
      }
    // Changed after that, it is his: opened again and again, it is not touched.
    for (const fajr of [null, { source: 'muezzin', muezzin: 'tobar' }, { source: 'muezzin', muezzin: 'fajr' }]) {
      let s = mergeSettings({ settingsVersion: 9 } as never);
      s = { ...s, prayerAdhan: { ...s.prayerAdhan, fajr } } as typeof s;
      for (let open = 0; open < 3; open++) s = mergeSettings(JSON.parse(JSON.stringify(s)));
      expect(s.prayerAdhan.fajr).toEqual(fajr);
    }
  });

  it('rejects impossible coordinates', () => {
    const merged = mergeSettings({ location: { latitude: 200, longitude: 0, label: 'x' } });
    expect(merged.location).toEqual(DEFAULT_SETTINGS.location);
  });

  it('changes one alert immutably', () => {
    const next = withAlert(DEFAULT_SETTINGS, 'isha', 'silent');
    expect(next.alerts.isha).toBe('silent');
    expect(DEFAULT_SETTINGS.alerts.isha).toBe('adhan');
  });
});

describe('tap-anywhere lock setting', () => {
  it('starts locked, and keeps a stored choice', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { mergeSettings: merge, DEFAULT_SETTINGS: D } = require('../../src/domain/settings');
    expect(D.tapAnywhere).toBe(false);
    expect(merge({}).tapAnywhere).toBe(false);
    expect(merge({ tapAnywhere: 'yes' }).tapAnywhere).toBe(false);
    expect(merge({ tapAnywhere: true }).tapAnywhere).toBe(true);
  });
});
