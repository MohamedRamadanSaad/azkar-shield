import { azkarAlert, azkarWindow, reminderAt } from '../../src/domain/azkarTime';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot } from '../../src/domain/snapshot';
import { moonBody, skyState, sunBody } from '../../src/domain/sky';
import type { Settings } from '../../src/domain/types';

const RIYADH = DEFAULT_SETTINGS.location;
const day = new Date(2026, 10, 25, 12);
const times = computeDayTimes(day, RIYADH);
const at = (ms: number) => new Date(ms);
const MIN = 60000;

describe('sky: the sun follows the real day', () => {
  it('is on the horizon at sunrise and Maghrib, highest at solar noon, absent at night', () => {
    const rise = sunBody(at(times.sunrise.getTime() + MIN), RIYADH, times.sunrise, times.maghrib)!;
    expect(rise.progress).toBeLessThan(0.01);
    expect(rise.height).toBeLessThan(0.05);
    const mid = at((times.sunrise.getTime() + times.maghrib.getTime()) / 2);
    const noon = sunBody(mid, RIYADH, times.sunrise, times.maghrib)!;
    expect(noon.progress).toBeCloseTo(0.5, 2);
    expect(noon.height).toBeGreaterThan(0.99);
    const set = sunBody(at(times.maghrib.getTime() - MIN), RIYADH, times.sunrise, times.maghrib)!;
    expect(set.progress).toBeGreaterThan(0.99);
    expect(set.height).toBeLessThan(0.05);
    expect(sunBody(at(times.maghrib.getTime() + MIN), RIYADH, times.sunrise, times.maghrib)).toBeNull();
    expect(sunBody(at(times.fajr.getTime()), RIYADH, times.sunrise, times.maghrib)).toBeNull();
  });

  it('rises symmetrically: equal heights at equal times from noon', () => {
    const mid = (times.sunrise.getTime() + times.maghrib.getTime()) / 2;
    const am = sunBody(at(mid - 2 * 3600000), RIYADH, times.sunrise, times.maghrib)!;
    const pm = sunBody(at(mid + 2 * 3600000), RIYADH, times.sunrise, times.maghrib)!;
    expect(Math.abs(am.height - pm.height)).toBeLessThan(0.03);
  });

  it('names the phases: dawn light grows to sunrise, dusk fades by Isha', () => {
    const dawn = skyState(at((times.fajr.getTime() + times.sunrise.getTime()) / 2), RIYADH, times);
    expect(dawn.phase).toBe('dawn');
    expect(dawn.dawn).toBeCloseTo(0.5, 1);
    expect(dawn.sun).toBeNull();
    expect(skyState(at(times.sunrise.getTime() + 10 * MIN), RIYADH, times).phase).toBe('day');
    const dusk = skyState(at(times.maghrib.getTime() + MIN), RIYADH, times);
    expect(dusk.phase).toBe('dusk');
    expect(dusk.dusk).toBeGreaterThan(0.9);
    expect(skyState(at(times.isha.getTime() + 60 * MIN), RIYADH, times).phase).toBe('night');
  });
});

describe('sky: the moon keeps its own times', () => {
  // 14 Jumada II 1448 is 24 Nov 2026, a nearly full moon: up all night.
  it('is up through a full-moon night, and drawn nearly full', () => {
    const midnight = new Date(2026, 10, 25, 0, 30);
    const moon = moonBody(midnight, RIYADH)!;
    expect(moon).not.toBeNull();
    expect(moon.fraction).toBeGreaterThan(0.95);
    expect(moon.progress).toBeGreaterThan(0.3);
    expect(moon.progress).toBeLessThan(0.7);
  });

  it('is below the horizon on a new-moon midnight (stars only)', () => {
    // New moon around 9 Dec 2026
    expect(moonBody(new Date(2026, 11, 9, 0, 0), RIYADH)).toBeNull();
    const t = computeDayTimes(new Date(2026, 11, 9, 12), RIYADH);
    expect(skyState(new Date(2026, 11, 9, 0, 0), RIYADH, t).moon).toBeNull();
  });

  it('is never drawn during the day', () => {
    expect(skyState(at(times.sunrise.getTime() + 3 * 3600000), RIYADH, times).moon).toBeNull();
  });
});

describe('azkar time and its alert', () => {
  const withReminder = (kind: 'm' | 'e', anchor: 'after' | 'before', minutes: number): Settings => ({
    ...DEFAULT_SETTINGS,
    reminders: { ...DEFAULT_SETTINGS.reminders, [kind]: { on: true, anchor, minutes } },
  });

  it('defines the morning as Fajr → sunrise and the evening as Asr → Maghrib', () => {
    expect(azkarWindow('m', times)).toEqual({ start: times.fajr, end: times.sunrise });
    expect(azkarWindow('e', times)).toEqual({ start: times.asr, end: times.maghrib });
  });

  it('puts the reminder after the start or before the end, never outside the time', () => {
    expect(reminderAt('e', times, { on: true, anchor: 'after', minutes: 15 }).getTime()).toBe(times.asr.getTime() + 15 * MIN);
    expect(reminderAt('e', times, { on: true, anchor: 'before', minutes: 20 }).getTime()).toBe(times.maghrib.getTime() - 20 * MIN);
    expect(reminderAt('e', times, { on: true, anchor: 'after', minutes: 999 }).getTime()).toBe(times.maghrib.getTime());
  });

  it('"after": nothing before the reminder, then "!" until done', () => {
    const s = withReminder('e', 'after', 15);
    expect(azkarAlert(at(times.asr.getTime() + 5 * MIN), 'e', times, s, false)).toMatchObject({ level: 'none', changesAt: at(times.asr.getTime() + 15 * MIN) });
    expect(azkarAlert(at(times.asr.getTime() + 20 * MIN), 'e', times, s, false).level).toBe('due');
    expect(azkarAlert(at(times.asr.getTime() + 20 * MIN), 'e', times, s, true).level).toBe('none');
  });

  it('"before": the calm lamp with a countdown to Maghrib, then "!" after Maghrib', () => {
    const s = withReminder('e', 'before', 20);
    expect(azkarAlert(at(times.maghrib.getTime() - 25 * MIN), 'e', times, s, false).level).toBe('none');
    const urgent = azkarAlert(at(times.maghrib.getTime() - 10 * MIN), 'e', times, s, false);
    expect(urgent).toMatchObject({ level: 'urgent', endsAt: times.maghrib, changesAt: times.maghrib });
    expect(azkarAlert(at(times.maghrib.getTime() + 5 * MIN), 'e', times, s, false).level).toBe('due');
  });

  it('can be switched off', () => {
    const s = { ...withReminder('e', 'before', 20), azkarAlertInWidget: false };
    expect(azkarAlert(at(times.maghrib.getTime() - 10 * MIN), 'e', times, s, false).level).toBe('none');
  });

  it('reaches the snapshot, with the widget refresh moved to the next change', () => {
    const s = withReminder('e', 'before', 20);
    const now = at(times.maghrib.getTime() - 30 * MIN);
    const snap = buildSnapshot(now, s, { buckets: {} });
    expect(snap.azkarAlert.level).toBe('none');
    expect(snap.refreshAtMs).toBe(times.maghrib.getTime() - 20 * MIN);
    const later = buildSnapshot(at(times.maghrib.getTime() - 10 * MIN), s, { buckets: {} });
    expect(later.azkarAlert).toEqual({ level: 'urgent', endsAtMs: times.maghrib.getTime(), endsLabel: 'حتى المغرب', endsAt: 'maghrib' });
    expect(later.refreshAtMs).toBe(times.maghrib.getTime());
    expect(later.sunrise.name).toBe('الشروق');
    expect(later.sunrise.showInWidget).toBe(false);
  });
});

describe('sky drawing geometry', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { archPoint, moonLitPath, BASE } = require('../../src/art/sky');
  it('starts and ends the arch on the horizon and peaks in the middle', () => {
    expect(archPoint(0).y).toBeCloseTo(BASE);
    expect(archPoint(1).y).toBeCloseTo(BASE);
    expect(archPoint(0.5).y).toBeLessThan(archPoint(0.25).y);
    expect(archPoint(0.25).y).toBeCloseTo(archPoint(0.75).y);
  });
  it('draws a crescent with the terminator curving back, a gibbous with it bulging past the centre', () => {
    // The bright limb to the right (0°): from the top round the right to the bottom; the terminator
    // turns back for a crescent (sweep 0) and bulges past the centre for a gibbous moon (sweep 1).
    expect(moonLitPath(10, 10, 5, 0.2, 0)).toBe('M10 5A5 5 0 0 1 10 15A3 5 0 0 0 10 5Z');
    expect(moonLitPath(10, 10, 5, 0.8, 0)).toBe('M10 5A5 5 0 0 1 10 15A3 5 0 0 1 10 5Z');
    // Turned to the left (a waning moon in the south): the same shape from the bottom round the left.
    expect(moonLitPath(10, 10, 5, 0.2, 180)).toBe('M10 15A5 5 0 0 1 10 5A3 5 180 0 0 10 15Z');
    // Lit upwards (tonight in Riyadh, 21 Dec): from the left round the top to the right.
    expect(moonLitPath(10, 10, 5, 0.9, -90)).toBe('M5 10A5 5 0 0 1 15 10A4 5 -90 0 1 5 10Z');
  });
});

describe('feathered dawn and dusk glow', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { GLOW, GLOW_STOPS, SKY_W, glowCenter, skySvg } = require('../../src/art/sky');
  it('stays wholly inside the drawing and fades to nothing at its own edge', () => {
    for (const side of ['dawn', 'dusk'] as const) {
      const { cx } = glowCenter(side);
      expect(cx - GLOW.rx).toBeGreaterThanOrEqual(0);
      expect(cx + GLOW.rx).toBeLessThanOrEqual(SKY_W);
    }
    expect(GLOW_STOPS[GLOW_STOPS.length - 1]).toEqual({ offset: 1, opacity: 0 });
  });
  it('is clipped at the horizon, and the horizon itself fades out at both ends', () => {
    const svg = skySvg({ phase: 'dawn', sun: null, moon: null, dawn: 1, dusk: 0 }, '#FFFFFF');
    expect(svg).toContain('clip-path="url(#above)"');
    expect(svg).toContain('fill="url(#h)"');
    expect(svg).not.toContain('<line x1="0"');
  });
});
