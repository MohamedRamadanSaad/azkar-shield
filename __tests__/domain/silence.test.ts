import { cleanSilence, DEFAULT_SILENCE, silentWindows } from '../../src/domain/silence';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';

const on = { ...DEFAULT_SETTINGS, silence: { on: true, after: 5, lasts: 20 } };
const MIN = 60_000;

describe('«صامت وقت الصلاة» (25 Dec)', () => {
  it('is off until it is asked for', () => {
    expect(silentWindows(new Date(), DEFAULT_SETTINGS)).toEqual([]);
  });

  it('starts after each adhan, not with it, for the minutes chosen; an hour at Friday’s Dhuhr', () => {
    const friday = new Date(2026, 11, 25, 0, 5);
    const t = computeDayTimes(friday, on.location, on.offsets, on.method);
    const day = silentWindows(friday, on, 1);
    expect(day).toHaveLength(5);
    expect(day[0]).toEqual({ from: t.fajr.getTime() + 5 * MIN, to: t.fajr.getTime() + 25 * MIN });
    expect(day[1].to - day[1].from).toBe(60 * MIN);
    const saturday = silentWindows(new Date(2026, 11, 26, 0, 5), on, 1);
    expect(saturday[1].to - saturday[1].from).toBe(20 * MIN);
  });

  it('a prayer already begun is not silenced again', () => {
    const t = computeDayTimes(new Date(2026, 11, 26), on.location, on.offsets, on.method);
    expect(silentWindows(new Date(t.asr.getTime() + 6 * MIN), on, 1)).toHaveLength(2);
  });

  it('stored values that are not offered go back to the default', () => {
    expect(cleanSilence(undefined)).toEqual(DEFAULT_SILENCE);
    expect(cleanSilence({ on: true, after: 0, lasts: 30 })).toEqual({ on: true, after: 5, lasts: 30 });
  });
});
