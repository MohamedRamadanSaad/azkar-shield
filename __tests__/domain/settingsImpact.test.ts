/**
 * What he reads in the app plans no alert again (Mohamed, 28 Dec): the keys called «reading only» are
 * read by no part of the plan, its adhan guard, or the widgets' snapshot.
 */
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { needsReplan, READING_ONLY } from '../../src/domain/settingsImpact';
import { buildSnapshot } from '../../src/domain/snapshot';
import type { PrayerId, Settings } from '../../src/domain/types';
import { reschedule } from '../../src/services/notifications';

const now = new Date(2026, 10, 19, 13);

/** The settings, noting each key that is read. */
function watched(s: Settings) {
  const read = new Set<string>();
  return { read, s: new Proxy(s, { get: (o, k) => (read.add(String(k)), Reflect.get(o, k)) }) };
}
const readingOnly = (read: Set<string>) => [...read].filter((k) => READING_ONLY.has(k as keyof Settings));

const talib = { ...DEFAULT_SETTINGS.talib, on: true };
const everything: Settings = {
  ...DEFAULT_SETTINGS,
  azkarNudge: true,
  talib,
  alerts: Object.fromEntries((Object.keys(DEFAULT_SETTINGS.alerts) as PrayerId[]).map((k) => [k, 'adhan'])) as Settings['alerts'],
};

describe('which settings touch the alerts', () => {
  it.each([['the settings of a new phone', DEFAULT_SETTINGS], ['every alert on', everything]])('the plan reads none of the reading keys: %s', async (_n, settings) => {
    const w = watched(settings);
    const api = { setNotificationCategoryAsync: jest.fn(), getAllScheduledNotificationsAsync: jest.fn(async () => []), cancelScheduledNotificationAsync: jest.fn(), scheduleNotificationAsync: jest.fn(async () => 'id') };
    const sink = { schedule: jest.fn(), scheduleNudges: jest.fn(), scheduleAlarms: jest.fn(), setGuard: jest.fn(), scheduleSilence: jest.fn(), scheduleAdhanScreens: jest.fn(), nudgeTexts: jest.fn() };
    expect(await reschedule(w.s, now, api as never, 'android', sink as never)).toBeGreaterThan(0);
    expect(w.read.size).toBeGreaterThan(5);
    expect(readingOnly(w.read)).toEqual([]);
  });

  it('the widgets read none of them', () => {
    const w = watched(everything);
    buildSnapshot(now, w.s, EMPTY_PROGRESS);
    expect(w.read.size).toBeGreaterThan(5);
    expect(readingOnly(w.read)).toEqual([]);
  });

  it('asks for a new plan for anything else, and for the same settings handed over anew', () => {
    const s = DEFAULT_SETTINGS;
    expect(needsReplan(s, { ...s, hisnLast: 4 })).toBe(false);
    expect(needsReplan(s, { ...s, quran: { ...s.quran, page: 9 }, appearance: 'dark' })).toBe(false);
    expect(needsReplan(s, { ...s, alerts: { ...s.alerts, fajr: 'silent' } })).toBe(true);
    expect(needsReplan(s, { ...s, hisnLast: 4, language: 'en' })).toBe(true);
    expect(needsReplan(s, { ...s })).toBe(true);
  });
});
