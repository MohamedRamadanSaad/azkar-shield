/**
 * The moon as it is in the sky (Mohamed, 21 Dec: «القمر يكون بنفس الشكل اللي موجود عليه … الهلال ما
 * بيبقاش باصص الناحية دي خالص»; board «azkartimesarc», design ج): its lit share, waxing or waning, and
 * which way its bright side faces from Riyadh, on tonight and on the month's landmarks.
 */
import { moonPhaseAt, skyState } from '../../src/domain/sky';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { moonNodes, MIN_LIT } from '../../src/art/moon';
import { skyIconSvg, skyParams } from '../../src/art/skyIcon';
import { weatherSvg } from '../../src/art/weather';

const RIYADH = DEFAULT_SETTINGS.location;
/** The limb's direction as a unit vector on the picture (x right, y down). */
const dir = (deg: number) => ({ x: Math.cos((deg * Math.PI) / 180), y: Math.sin((deg * Math.PI) / 180) });

describe('the moon tonight and on the month\'s landmarks, from Riyadh', () => {
  it('21 Dec 2026, 20:05 (12 Rajab 1448): a waxing gibbous moon, 92.5 % lit, its light up and 10° to the west', () => {
    const m = moonPhaseAt(new Date(2026, 11, 21, 20, 5), RIYADH);
    expect(m.fraction).toBeCloseTo(0.925, 2);
    expect(m.waxing).toBe(true);
    expect(m.limb).toBeCloseTo(-80, 0);
    // A second, independent count: the moon's age from a known new moon (6 Jan 2000, 18:14 UT) and the mean month.
    const synodic = 29.530588853;
    const age = (((new Date(2026, 11, 21, 20, 5).getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % synodic + synodic) % synodic;
    expect(age).toBeGreaterThan(12);
    expect(age).toBeLessThan(12.6);
    const lit = (1 - Math.cos((2 * Math.PI * age) / synodic)) / 2;
    expect(Math.abs(lit - m.fraction)).toBeLessThan(0.03);
  });

  it('a new crescent after Maghrib (11 Dec, 18:00) lies on its back: lit below and towards the set sun', () => {
    const m = moonPhaseAt(new Date(2026, 11, 11, 18, 0), RIYADH);
    expect(m.fraction).toBeLessThan(0.1);
    expect(m.waxing).toBe(true);
    const d = dir(m.limb);
    expect(d.y).toBeGreaterThan(0.5); // down
    expect(d.x).toBeGreaterThan(0.3); // and to the right (west)
  });

  it('the first quarter (17 Dec, 18:30) is lit on its right, the last (31 Dec, 05:00) on its left', () => {
    const first = moonPhaseAt(new Date(2026, 11, 17, 18, 30), RIYADH);
    expect(first.fraction).toBeGreaterThan(0.45);
    expect(first.fraction).toBeLessThan(0.65);
    expect(first.waxing).toBe(true);
    expect(dir(first.limb).x).toBeGreaterThan(0.5);
    const last = moonPhaseAt(new Date(2026, 11, 31, 5, 0), RIYADH);
    expect(last.fraction).toBeGreaterThan(0.4);
    expect(last.fraction).toBeLessThan(0.55);
    expect(last.waxing).toBe(false);
    expect(dir(last.limb).x).toBeLessThan(-0.5);
  });

  it('below the horizon (Fajr tonight) it is drawn as pictures draw it: lit right while it waxes, left as it wanes', () => {
    expect(moonPhaseAt(new Date(2026, 11, 22, 5, 10), RIYADH)).toMatchObject({ waxing: true, limb: 0 });
    // 3 Jan 2027, 18:00: a waning moon not yet risen.
    expect(moonPhaseAt(new Date(2027, 0, 3, 18, 0), RIYADH)).toMatchObject({ waxing: false, limb: 180 });
  });

  it('the full moon (24 Dec, 21:00) is whole', () => {
    expect(moonPhaseAt(new Date(2026, 11, 24, 21, 0), RIYADH).fraction).toBeGreaterThan(0.98);
  });

  it('the sky carries the moon up on the arc and its look for the night picture', () => {
    const at = new Date(2026, 11, 21, 20, 5);
    const sky = skyState(at, RIYADH, computeDayTimes(at, RIYADH, DEFAULT_SETTINGS.offsets, DEFAULT_SETTINGS.method));
    expect(sky.moon).not.toBeNull();
    expect(sky.moon!.limb).toBeCloseTo(-80, 0);
    expect(sky.moonPhase!.fraction).toBeCloseTo(0.925, 2);
  });
});

describe('the moon\'s drawing', () => {
  const lit = (nodes: ReturnType<typeof moonNodes>) => {
    const kids = (nodes[0] as unknown as { kids: { t: string; d?: string; fill?: string }[] }).kids;
    return kids.find((k) => k.t === 'path')!.d!;
  };

  it('draws the whole disc faint and the lit part over it, turned the way it faces, with a soft halo', () => {
    const nodes = moonNodes(24, 24, 10, { fraction: 0.925, limb: -80 });
    const kids = (nodes[0] as unknown as { kids: { t: string; r?: number; opacity?: number; clip?: string }[] }).kids;
    // Two halo rings, the faint disc, the lit part, and the seas kept on the lit part.
    expect(kids.filter((k) => k.t === 'circle' && (k.r ?? 0) > 10).length).toBe(2);
    expect(kids.some((k) => k.t === 'circle' && k.r === 10 && (k.opacity ?? 1) < 0.7)).toBe(true);
    expect(lit(nodes)).toContain(' -80 0 1 ');
    expect(kids.some((k) => k.t === 'g' && k.clip === lit(nodes))).toBe(true);
  });

  it('keeps a thin crescent visible, and never draws the old fixed crescent', () => {
    // 3 % lit is drawn as MIN_LIT: the terminator's half-width is r · |1 − 2·0.12|.
    expect(lit(moonNodes(24, 24, 10, { fraction: 0.03, limb: 0 }))).toContain(`A${Math.round(10 * (1 - 2 * MIN_LIT) * 100) / 100} 10 0 0 0`);
    const tonight = weatherSvg('moon', false, true, false, { fraction: 0.925, limb: -80 });
    const crescent = weatherSvg('moon', false, true, false, { fraction: 0.06, limb: 57 });
    expect(tonight).not.toBe(crescent);
    expect(tonight).toContain(' -80 0 1 ');
    expect(crescent).toContain(' 57 0 0 ');
    // The same night picture under a cloud keeps the moon's phase.
    expect(skyIconSvg(skyParams('partly'), { night: true, moon: { fraction: 0.925, limb: -80 } }, 24)).toContain(' -80 0 1 ');
  });
});
