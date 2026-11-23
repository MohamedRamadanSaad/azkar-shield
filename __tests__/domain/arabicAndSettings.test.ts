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
    expect(merged.morningReminder).toBe(false);
    expect(merged.eveningReminder).toBe(true);
  });

  it('moves the old default reading size (22) to the new compact default', () => {
    expect(DEFAULT_SETTINGS.fontSize).toBe(19);
    expect(mergeSettings({ fontSize: 22 }).fontSize).toBe(19); // stored by version 1
    expect(mergeSettings({ fontSize: 26 }).fontSize).toBe(26); // a real user choice
    expect(mergeSettings({ settingsVersion: 2, fontSize: 22 }).fontSize).toBe(22); // chosen after the change
    expect(mergeSettings({}).settingsVersion).toBe(3);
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
