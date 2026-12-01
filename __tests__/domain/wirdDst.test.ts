import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { dateKeyOf, daysBetween, newPlan, todayOf, wirdDay } from '../../src/domain/wird';

// Runs once in the test zone (Riyadh, no daylight saving) and once more, in a
// child run, in Europe/Paris, whose clocks go forward on 29 March 2026 and back
// on 25 October 2026.
const inParis = process.env.JEST_TZ === 'Europe/Paris';

describe('daylight saving', () => {
  if (!inParis) {
    it('passes again in a zone with daylight saving', () => {
      const jest = require.resolve('jest/bin/jest');
      const r = spawnSync(process.execPath, [jest, '--ci', '--runTestsByPath', join(__dirname, 'wirdDst.test.ts')], {
        env: { ...process.env, JEST_TZ: 'Europe/Paris' },
        cwd: join(__dirname, '../..'),
        encoding: 'utf8',
      });
      if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    }, 120_000);
    return;
  }

  it('a 23-hour and a 25-hour day each count as one day', () => {
    expect(new Date(2026, 2, 29, 12).getTimezoneOffset()).not.toBe(new Date(2026, 2, 28, 12).getTimezoneOffset());
    expect(daysBetween(dateKeyOf(new Date(2026, 2, 28, 23, 30)), dateKeyOf(new Date(2026, 2, 29, 23, 30)))).toBe(1);
    expect(daysBetween(dateKeyOf(new Date(2026, 9, 24, 0, 30)), dateKeyOf(new Date(2026, 9, 26, 0, 30)))).toBe(2);
  });

  it('the plan day moves on at midnight or Fajr, not 24 hours later', () => {
    const plan = newPlan({ startDate: '2026-03-28', startAyah: 0, mode: { kind: 'days', days: 30 }, now: 1 });
    const fajr = new Date(2026, 2, 29, 6, 10);
    expect(todayOf(plan, wirdDay(new Date(2026, 2, 29, 0, 5), 'midnight', fajr)).day).toBe(2);
    expect(todayOf(plan, wirdDay(new Date(2026, 2, 29, 5, 0), 'fajr', fajr)).day).toBe(1);
    expect(todayOf(plan, wirdDay(new Date(2026, 2, 29, 6, 30), 'fajr', fajr)).day).toBe(2);
  });
});
