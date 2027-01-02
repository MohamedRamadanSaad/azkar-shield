/** «الإعلانات والزينة» (Mohamed, 1 Jan 2027): what the site may say, and when it shows. */
import { cleanNotices, DEFAULT_NOTICES, inRamadan, isShown, WORDS_MOST } from '../../src/domain/decor';
import { fireworksPlan, RISE_S, SHELLS, SKY_S } from '../../src/domain/fireworks';
import { mergeSettings } from '../../src/domain/settings';
import { needsReplan } from '../../src/domain/settingsImpact';

const decor = { on: true, shape: 'stars', motion: 'strong', party: 'tap', sky: true, when: 'dates', from: '2027-03-09T15:00:00Z', to: '2027-03-13T00:00:00Z' };
const words = { on: true, text: '  كل  عام\nوأنتم بخير ', motion: 'glow', color: 2, when: 'always' };

describe('what comes from the site', () => {
  it('is taken as it is when it is well made', () => {
    expect(cleanNotices({ decor, words })).toMatchObject({ decor, words: { on: true, text: 'كل عام وأنتم بخير', motion: 'glow', color: 2, when: 'always', from: null, to: null } });
  });

  it('is not an answer when it is something else', () => {
    for (const x of [null, undefined, 7, 'x', [], {}, { other: 1 }]) expect(cleanNotices(x)).toBeNull();
  });

  it('falls to what the app knows, and a time it does not know shows nothing', () => {
    const odd = cleanNotices({ decor: { on: true, shape: 'balloons', motion: 9, party: 'x', sky: 'yes', when: 'eid' }, words: { on: true, text: '', when: 'always', color: 9 } })!;
    expect(odd.decor).toMatchObject({ on: false, shape: 'khayamiya', motion: 'breeze', party: 'off', sky: false });
    expect(odd.words).toMatchObject({ on: false, color: 0, motion: 'pass' });
    expect(cleanNotices({ words: { ...words, text: 'س'.repeat(900) } })!.words.text).toHaveLength(WORDS_MOST);
    expect(cleanNotices({ words })!.decor.on).toBe(false);
  });
});

describe('when it shows', () => {
  // Umm al-Qura: Ramadan 1448 is from 8 February to 9 March 2027.
  it('is Ramadan from the evening before its first day to the evening of its last', () => {
    expect(inRamadan(new Date(2027, 1, 7, 17, 0))).toBe(false);
    expect(inRamadan(new Date(2027, 1, 7, 18, 30))).toBe(true);
    expect(inRamadan(new Date(2027, 1, 20, 12, 0))).toBe(true);
    expect(inRamadan(new Date(2027, 0, 1, 12, 0))).toBe(false);
    expect(inRamadan(new Date(2027, 2, 12, 12, 0))).toBe(false);
  });

  it('follows its days, its switch and its dates', () => {
    const now = new Date('2027-03-10T10:00:00Z');
    const d = cleanNotices({ decor })!.decor;
    expect(isShown(d, now)).toBe(true);
    expect(isShown({ ...d, on: false }, now)).toBe(false);
    expect(isShown(d, new Date('2027-03-09T14:59:00Z'))).toBe(false);
    expect(isShown(d, new Date('2027-03-13T00:00:00Z'))).toBe(false);
    expect(isShown({ ...d, from: null }, new Date('2027-01-01T00:00:00Z'))).toBe(true);
    expect(isShown({ ...d, from: null, to: null }, now)).toBe(false);
    expect(isShown({ ...d, when: 'always' }, now)).toBe(true);
    expect(isShown(DEFAULT_NOTICES.decor, new Date(2027, 0, 1))).toBe(false);
    expect(isShown(DEFAULT_NOTICES.words, now)).toBe(false);
  });
});

it('is on for everyone until it is put off, and the alerts are not planned again for it', () => {
  const s = mergeSettings({});
  expect(s.decor).toBe(true);
  expect(mergeSettings({ decor: false }).decor).toBe(false);
  expect(needsReplan(s, { ...s, decor: false })).toBe(false);
});

describe('the fireworks', () => {
  it('open within the sky, one after another, and are over in time', () => {
    for (const chance of [() => 0, () => 0.999, Math.random]) {
      const plan = fireworksPlan(chance);
      expect(plan.length).toBeGreaterThan(6);
      for (const b of plan) {
        expect(SHELLS).toContain(b.kind);
        expect(b.t).toBeGreaterThanOrEqual(RISE_S);
        expect(b.t + 3).toBeLessThanOrEqual(SKY_S);
        expect(b.x).toBeGreaterThan(0.1);
        expect(b.x).toBeLessThan(0.9);
        expect(b.y).toBeGreaterThan(0.1);
        expect(b.y).toBeLessThan(0.5);
        expect(b.s).toBeGreaterThan(0);
        expect(`${b.a}${b.b}`).toMatch(/^(#[0-9a-f]{6}){2}$/);
      }
    }
  });
});
