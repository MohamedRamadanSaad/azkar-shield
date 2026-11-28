import { AZKAR } from '../../src/data/azkar';
import { dayFill, dayProgress, isComplete } from '../../src/domain/stats';
import { memoryStatsStore } from '../../src/services/statsDb';

const T = AZKAR.length;
const rec = (day: string, kind: 'm' | 'e', done: number, completedAt: number | null = null) => ({ day, kind, done, total: T, essentialDone: 0, taps: done, completedAt, doneMask: '1'.repeat(done) + '0'.repeat(T - done) });

describe('a finished day stays finished', () => {
  it('counts a session finished earlier as complete even if the counts were raised later', () => {
    const raised = rec('2026-11-25', 'm', T - 4, 1_700_000_000_000);
    expect(isComplete(raised)).toBe(true);
    expect(dayFill('2026-11-25', [raised])).toBe('morning');
    expect(dayProgress('2026-11-25', [raised])).toBe(50);
    expect(isComplete(rec('2026-11-25', 'e', T - 4))).toBe(false);
  });

  it('never lowers a stored day: done, taps and completion time are kept', async () => {
    const store = memoryStatsStore({ sessions: [rec('2026-11-26', 'e', T, 111)] });
    await store.saveSessions([rec('2026-11-26', 'e', 10)]);
    const [s] = (await store.load('2026-11-26', '2026-11-26')).sessions;
    expect(s.done).toBe(T);
    expect(s.completedAt).toBe(111);
    expect(s.doneMask).toBe('1'.repeat(T));
    await store.saveSessions([{ ...rec('2026-11-27', 'm', 5) }]);
    await store.saveSessions([{ ...rec('2026-11-27', 'm', 9) }]);
    expect((await store.load('2026-11-27', '2026-11-27')).sessions[0].done).toBe(9);
  });
});

import { AZKAR as LIST } from '../../src/data/azkar';
import { averageDuration, monthSummary, recordsFromProgress as records } from '../../src/domain/stats';
import { fmt } from '../../src/i18n/format';

describe('time to finish a session', () => {
  const key = 'm:2026-11-28';
  const at = (taps: number[]) => ({ buckets: { [key]: LIST.map((z, i) => Math.min(z.repeat, taps[i] ?? 0)) } });
  const full = () => ({ buckets: { [key]: LIST.map((z) => z.repeat) } });

  it('starts at the first count and ends at completion', () => {
    const t0 = 1_000_000;
    let r = records({ buckets: { [key]: LIST.map(() => 0) } }, t0 - 5000);
    expect(r[0].startedAt).toBeNull();
    r = records(at([1]), t0, r);
    expect(r[0].startedAt).toBe(t0);
    r = records(at([1, 1]), t0 + 60_000, r);
    expect(r[0].startedAt).toBe(t0);
    r = records(full(), t0 + 600_000, r);
    expect(r[0].completedAt).toBe(t0 + 600_000);
    expect(averageDuration(r, 'm')).toBe(600_000);
    expect(averageDuration(r, 'e')).toBeNull();
  });

  it('leaves the start unknown for a session first seen already under way', () => {
    expect(records(at([1, 1, 1, 1, 1]), 5)[0].startedAt).toBeNull();
    expect(records(at([1]), 5)[0].startedAt).toBe(5);
  });

  it('averages finished sessions of the month per kind', () => {
    const s = (day: string, kind: 'm' | 'e', startedAt: number | null, completedAt: number | null) => ({ day, kind, done: 32, total: 32, essentialDone: 0, taps: 1, startedAt, completedAt });
    const data = { sessions: [s('2026-11-02', 'm', 0, 600_000), s('2026-11-03', 'm', 0, 1_200_000), s('2026-11-03', 'e', null, 5), s('2026-11-04', 'e', 100, 50), s('2026-10-30', 'm', 0, 9_000_000)], extras: {} };
    const sum = monthSummary(2026, 10, new Date(2026, 10, 28), data);
    expect(sum.avgDuration).toEqual({ m: 900_000, e: null });
  });

  it('formats a duration', () => {
    expect(fmt('ar').duration(750_000)).toBe('١٢ د ٣٠ ث');
    expect(fmt('ar').duration(3_900_000)).toBe('١ س ٥ د');
    expect(fmt('ar').duration(45_000)).toBe('٤٥ ث');
    expect(fmt('en').duration(750_000)).toBe('12 min 30 s');
  });
});
