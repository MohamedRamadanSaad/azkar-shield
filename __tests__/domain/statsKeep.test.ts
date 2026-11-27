import { AZKAR } from '../../src/data/azkar';
import { createProgressReducer, EMPTY_PROGRESS } from '../../src/domain/progress';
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

  it('merges another install\'s progress: each zikr keeps the larger count', () => {
    const reduce = createProgressReducer(AZKAR);
    const mine = { buckets: { 'm:2026-11-27': AZKAR.map((z, i) => (i === 0 ? z.repeat : 0)) } };
    const theirs = { buckets: { 'm:2026-11-27': AZKAR.map((_, i) => (i === 1 ? 1 : 0)), 'e:2026-11-26': AZKAR.map(() => 1) } };
    const out = reduce(reduce(EMPTY_PROGRESS, { type: 'hydrate', state: mine }), { type: 'merge', state: theirs });
    expect(out.buckets['m:2026-11-27']![0]).toBe(AZKAR[0].repeat);
    expect(out.buckets['m:2026-11-27']![1]).toBe(1);
    expect(out.buckets['e:2026-11-26']).toHaveLength(T);
  });
});
