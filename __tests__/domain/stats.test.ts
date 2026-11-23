import { AZKAR } from '../../src/data/azkar';
import { dayFill, monthGrid, monthSummary, recordsFromProgress, streaks, type SessionRecord } from '../../src/domain/stats';
import { memoryStatsStore, sqliteStatsStore } from '../../src/services/statsDb';

const full = () => AZKAR.map((z) => z.repeat);
const rec = (day: string, kind: 'm' | 'e', done = 32, completedAt: number | null = done === 32 ? Date.parse(`${day}T05:30:00`) : null): SessionRecord => ({
  day,
  kind,
  done,
  total: 32,
  essentialDone: 15,
  taps: done * 3,
  completedAt,
});

describe('records from progress', () => {
  it('derives done, essentials, taps and the completion time', () => {
    const counts = AZKAR.map((z, i) => (i < 6 ? z.repeat : 0));
    const [r] = recordsFromProgress({ buckets: { 'm:2026-11-23': counts } }, 1000);
    expect(r).toMatchObject({ day: '2026-11-23', kind: 'm', done: 6, total: 32, essentialDone: 6, completedAt: null });
    expect(r.taps).toBe(1 + 1 + 1 + 3 + 3 + 3);
    const [doneRec] = recordsFromProgress({ buckets: { 'e:2026-11-23': full() } }, 5000);
    expect(doneRec.completedAt).toBe(5000);
  });

  it('keeps the first completion time', () => {
    const progress = { buckets: { 'm:2026-11-23': full() } } as const;
    const first = recordsFromProgress(progress, 1000);
    expect(recordsFromProgress(progress, 9999, first)[0].completedAt).toBe(1000);
  });
});

describe('calendar fill', () => {
  const sessions = [rec('2026-11-01', 'm'), rec('2026-11-02', 'm'), rec('2026-11-02', 'e'), rec('2026-11-03', 'e'), rec('2026-11-04', 'm', 20)];

  it('is half for the morning, full for both, and empty when incomplete', () => {
    expect(dayFill('2026-11-01', sessions)).toBe('morning');
    expect(dayFill('2026-11-02', sessions)).toBe('full');
    expect(dayFill('2026-11-03', sessions)).toBe('evening');
    expect(dayFill('2026-11-04', sessions)).toBe('none');
    expect(dayFill('2026-11-05', sessions)).toBe('none');
  });

  it('lays out weeks from Saturday (1 Nov 2026 is a Sunday)', () => {
    const grid = monthGrid(2026, 10);
    expect(grid[0]).toBeNull();
    expect(grid[1]!.getDate()).toBe(1);
    expect(grid.length % 7).toBe(0);
    expect(grid.filter(Boolean)).toHaveLength(30);
  });
});

describe('streaks', () => {
  const run = ['2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22'].map((d) => rec(d, 'm'));

  it('counts consecutive days, and an unfinished today does not break it', () => {
    expect(streaks('2026-11-22', run).current).toBe(5);
    expect(streaks('2026-11-23', run).current).toBe(5);
    expect(streaks('2026-11-24', run).current).toBe(0);
  });

  it('remembers the best run', () => {
    const data = [...['2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05', '2026-10-06', '2026-10-07'].map((d) => rec(d, 'e')), ...run];
    expect(streaks('2026-11-23', data)).toEqual({ current: 5, best: 7 });
  });

  it('a gap resets the run', () => {
    const gap = [rec('2026-11-20', 'm'), rec('2026-11-22', 'm')];
    expect(streaks('2026-11-22', gap)).toEqual({ current: 1, best: 1 });
  });
});

describe('month summary', () => {
  it('computes completion, days, taps, extras and the average morning finish', () => {
    const today = new Date(2026, 10, 10, 20);
    const data = {
      sessions: [rec('2026-11-01', 'm'), rec('2026-11-01', 'e'), rec('2026-11-02', 'm'), rec('2026-11-03', 'm', 10), rec('2026-10-31', 'm'), rec('2026-11-20', 'm')],
      extras: { '2026-11-02': 33, '2026-10-30': 100 },
    };
    const s = monthSummary(2026, 10, today, data);
    expect(s.elapsed).toBe(10);
    expect(s.morningDays).toBe(2);
    expect(s.eveningDays).toBe(1);
    expect(s.fullDays).toBe(1);
    expect(s.completion).toBe(Math.round((3 / 20) * 100));
    expect(s.taps).toBe(32 * 3 * 3 + 30);
    expect(s.extras).toBe(33);
    expect(s.avgMorningFinish).toBe(5 * 60 + 30);
  });

  it('is empty for a future month', () => {
    expect(monthSummary(2027, 0, new Date(2026, 10, 10), { sessions: [], extras: {} })).toMatchObject({ elapsed: 0, completion: 0, avgMorningFinish: null });
  });
});

describe('stats stores', () => {
  it('memory store keeps the first completion, the highest taps and adds extras', async () => {
    const store = memoryStatsStore();
    await store.saveSessions([rec('2026-11-23', 'm', 32, 100)]);
    await store.saveSessions([{ ...rec('2026-11-23', 'm', 32, 999), taps: 5 }]);
    await store.addExtra('2026-11-23', 2);
    await store.addExtra('2026-11-23', 3);
    const data = await store.load('2026-11-01', '2026-11-30');
    expect(data.sessions[0].completedAt).toBe(100);
    expect(data.sessions[0].taps).toBe(96);
    expect(data.extras['2026-11-23']).toBe(5);
    expect((await store.load('2026-12-01', '2026-12-31')).sessions).toEqual([]);
  });

  it('sqlite store creates its tables once, upserts in a transaction and maps rows', async () => {
    const calls: { sql: string; params?: unknown[] }[] = [];
    const db = {
      execAsync: jest.fn(async (sql: string) => void calls.push({ sql })),
      runAsync: jest.fn(async (sql: string, params: unknown[]) => void calls.push({ sql, params })),
      withTransactionAsync: jest.fn(async (fn: () => Promise<void>) => fn()),
      getAllAsync: jest.fn(async (sql: string) =>
        sql.includes('FROM sessions')
          ? [{ day: '2026-11-23', kind: 'm', done: 32, total: 32, essential_done: 15, taps: 96, completed_at: 7 }]
          : [{ day: '2026-11-23', count: 4 }],
      ),
    };
    jest.doMock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn(async () => db) }), { virtual: false });
    const store = sqliteStatsStore('test.db');
    await store.saveSessions([rec('2026-11-23', 'm')]);
    await store.addExtra('2026-11-23', 1);
    const data = await store.load('2026-11-01', '2026-11-30');
    expect(db.execAsync).toHaveBeenCalledTimes(1);
    expect(calls[0].sql).toContain('CREATE TABLE IF NOT EXISTS sessions');
    expect(calls[0].sql).toContain('CREATE TABLE IF NOT EXISTS extras');
    expect(db.withTransactionAsync).toHaveBeenCalledTimes(1);
    const upsert = calls.find((c) => c.sql.includes('INSERT INTO sessions'))!;
    expect(upsert.sql).toContain('COALESCE(sessions.completed_at, excluded.completed_at)');
    expect(upsert.params).toEqual(['2026-11-23', 'm', 32, 32, 15, 96, rec('2026-11-23', 'm').completedAt]);
    expect(data).toEqual({ sessions: [{ day: '2026-11-23', kind: 'm', done: 32, total: 32, essentialDone: 15, taps: 96, completedAt: 7 }], extras: { '2026-11-23': 4 } });
  });
});
