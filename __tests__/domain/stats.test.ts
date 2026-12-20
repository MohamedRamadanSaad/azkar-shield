import { AZKAR } from '../../src/data/azkar';
import { ESSENTIAL_COUNT, dayFill, dayProgress, monthComparison, monthGrid, monthSummary, missedSince, mostMissed, previousMonth, recordsFromProgress, streaks, toWeeks, weekdayRates, yearHeatmap, type SessionRecord } from '../../src/domain/stats';
import { memoryStatsStore, sqliteStatsStore } from '../../src/services/statsDb';

const full = () => AZKAR.map((z) => z.repeat);
const rec = (day: string, kind: 'm' | 'e', done = 32, completedAt: number | null = done === 32 ? Date.parse(`${day}T05:30:00`) : null): SessionRecord => ({
  day,
  kind,
  done,
  total: 32,
  // A partial session here has not finished its essentials (a finished short list counts as read, 20 Dec).
  essentialDone: done >= 32 ? ESSENTIAL_COUNT : 0,
  taps: done * 3,
  completedAt,
});

describe('records from progress', () => {
  it('derives done, essentials, taps and the completion time', () => {
    const counts = AZKAR.map((z, i) => (i < 6 ? z.repeat : 0));
    const [r] = recordsFromProgress({ buckets: { 'm:2026-11-23': counts } }, 1000);
    expect(r).toMatchObject({ day: '2026-11-23', kind: 'm', done: 6, total: 32, essentialDone: 6, completedAt: null });
    expect(r.taps).toBe(1 + 1 + 1 + 3 + 3 + 3);
    // The opening line (stored last) always reads as said: it is never owed.
    expect(r.doneMask).toBe('1'.repeat(6) + '0'.repeat(26) + '1');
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

  it('counts only sessions finished after the averages were reset toward the averages', () => {
    const today = new Date(2026, 10, 10, 20);
    const data = { sessions: [rec('2026-11-01', 'm'), rec('2026-11-02', 'm', 10)], extras: {} };
    const before = monthSummary(2026, 10, today, data);
    expect(before.avgMorningFinish).not.toBeNull();
    const after = monthSummary(2026, 10, today, data, Date.parse('2026-11-05T00:00:00'));
    expect(after.avgMorningFinish).toBeNull();
    expect(after.avgDuration).toEqual({ m: null, e: null });
    // The rest of the month's stats do not change.
    expect(after.morningDays).toBe(before.morningDays);
    expect(after.taps).toBe(before.taps);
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
        sql.startsWith('PRAGMA')
          ? [{ name: 'day' }, { name: 'kind' }, { name: 'completed_at' }]
          : sql.includes('FROM sessions')
          ? [{ day: '2026-11-23', kind: 'm', done: 32, total: 32, essential_done: 15, taps: 96, completed_at: 7 }]
          : sql.includes('FROM makeups')
          ? [{ day: '2026-11-22', kind: 'e', zikr: 5 }]
          : [{ day: '2026-11-23', count: 4 }],
      ),
    };
    jest.doMock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn(async () => db) }), { virtual: false });
    const store = sqliteStatsStore('test.db');
    await store.saveSessions([rec('2026-11-23', 'm')]);
    await store.addExtra('2026-11-23', 1);
    await store.saveMakeup({ day: '2026-11-22', kind: 'e', index: 5 });
    const data = await store.load('2026-11-01', '2026-11-30');
    // schema once, then the done_mask, started_at and counts columns added to the older table
    expect(db.execAsync).toHaveBeenCalledTimes(4);
    expect(calls[1].sql).toBe('ALTER TABLE sessions ADD COLUMN done_mask TEXT');
    expect(calls[2].sql).toBe('ALTER TABLE sessions ADD COLUMN started_at INTEGER');
    expect(calls[3].sql).toBe('ALTER TABLE sessions ADD COLUMN counts TEXT');
    expect(calls[0].sql).toContain('CREATE TABLE IF NOT EXISTS makeups');
    expect(calls.find((c) => c.sql.startsWith('INSERT OR IGNORE INTO makeups'))!.params).toEqual(['2026-11-22', 'e', 5]);
    expect(calls[0].sql).toContain('CREATE TABLE IF NOT EXISTS sessions');
    expect(calls[0].sql).toContain('CREATE TABLE IF NOT EXISTS extras');
    expect(db.withTransactionAsync).toHaveBeenCalledTimes(1);
    const upsert = calls.find((c) => c.sql.includes('INSERT INTO sessions'))!;
    expect(upsert.sql).toContain('COALESCE(sessions.completed_at, excluded.completed_at)');
    expect(upsert.sql).toContain('COALESCE(excluded.done_mask, sessions.done_mask)');
    expect(upsert.sql).toContain('COALESCE(sessions.started_at, excluded.started_at)');
    expect(upsert.params).toEqual(['2026-11-23', 'm', 32, 32, ESSENTIAL_COUNT, 96, rec('2026-11-23', 'm').completedAt, null, null, null]);
    expect(data).toEqual({
      sessions: [{ day: '2026-11-23', kind: 'm', done: 32, total: 32, essentialDone: 15, taps: 96, completedAt: 7, startedAt: null }],
      extras: { '2026-11-23': 4 },
      makeups: [{ day: '2026-11-22', kind: 'e', index: 5 }],
    });
  });
});

const masked = (day: string, kind: 'm' | 'e', undone: number[], taps = 10): SessionRecord => ({
  ...rec(day, kind, 32 - undone.length),
  taps,
  doneMask: AZKAR.map((_, i) => (undone.includes(i) ? '0' : '1')).join(''),
});

describe('extra statistics', () => {
  it('finds the azkar most often left undone on past days, with the sessions they were missed in', () => {
    const sessions = [
      masked('2026-11-20', 'm', [5, 9]),
      masked('2026-11-21', 'm', [9]),
      masked('2026-11-21', 'e', [9, 30]),
      masked('2026-11-22', 'm', [0, 1, 2], 0), // never started: ignored
      rec('2026-11-22', 'e', 10), // saved before masks: ignored
      masked('2026-10-30', 'm', [3]), // out of range
      masked('2026-11-25', 'm', [0, 1]), // today: can still be finished
      { ...masked('2026-11-19', 'e', [7]), completedAt: 99 }, // completed (counts raised later): nothing missed
    ];
    const r = mostMissed(sessions, '2026-11-01', '2026-11-30', '2026-11-25');
    expect(r.map(({ index, missed, of }) => ({ index, missed, of }))).toEqual([
      { index: 9, missed: 3, of: 4 },
      { index: 5, missed: 1, of: 4 },
      { index: 30, missed: 1, of: 4 },
    ]);
    // Sessions saved before per-dhikr counts owe the whole count (4 for this dhikr).
    expect(r[0].when).toEqual([
      { day: '2026-11-21', kind: 'e', left: AZKAR[9].repeat },
      { day: '2026-11-21', kind: 'm', left: AZKAR[9].repeat },
      { day: '2026-11-20', kind: 'm', left: AZKAR[9].repeat },
    ]);
    expect(mostMissed(sessions, '2026-11-01', '2026-11-30', '2026-11-25', 1)).toHaveLength(1);
    expect(mostMissed([masked('2026-11-20', 'm', [])], '2026-11-01', '2026-11-30', '2026-11-25')).toEqual([]);
    expect(mostMissed([], '2026-11-01', '2026-11-30', '2026-11-25')).toEqual([]);
  });

  it('owes only what was left unsaid, and drops a dhikr once it is made up', () => {
    const counts = AZKAR.map((z, i) => (i === 9 ? 1 : z.repeat)).join(',');
    const sessions = [{ ...masked('2026-11-20', 'm', [9]), counts }, masked('2026-11-21', 'e', [9])];
    const r = mostMissed(sessions, '2026-11-01', '2026-11-30', '2026-11-25');
    expect(r[0].when).toEqual([
      { day: '2026-11-21', kind: 'e', left: AZKAR[9].repeat },
      { day: '2026-11-20', kind: 'm', left: AZKAR[9].repeat - 1 },
    ]);
    const after = mostMissed(sessions, '2026-11-01', '2026-11-30', '2026-11-25', 3, [{ day: '2026-11-21', kind: 'e', index: 9 }]);
    expect(after[0].when).toEqual([{ day: '2026-11-20', kind: 'm', left: AZKAR[9].repeat - 1 }]);
    expect(after[0].missed).toBe(1);
    const allMade = mostMissed(sessions, '2026-11-01', '2026-11-30', '2026-11-25', 3, [
      { day: '2026-11-21', kind: 'e', index: 9 },
      { day: '2026-11-20', kind: 'm', index: 9 },
    ]);
    expect(allMade).toEqual([]);
  });

  it('counts missed azkar since a chosen day and session, unopened days in full', () => {
    // From the evening of the 20th up to yesterday (the 22nd): 20e, 21m, 21e, 22m, 22e.
    const sessions = [
      { ...masked('2026-11-21', 'm', [9]) }, // opened, dhikr 9 left
      rec('2026-11-21', 'e'), // complete
    ];
    const r = missedSince(sessions, { day: '2026-11-20', kind: 'e' }, '2026-11-23');
    const nine = r.find((x) => x.index === 9)!;
    expect(nine.of).toBe(5);
    // Missed in the three unopened sessions and in the opened morning.
    expect(nine.when.map((w) => `${w.day}${w.kind}`)).toEqual(['2026-11-22e', '2026-11-22m', '2026-11-21m', '2026-11-20e']);
    expect(nine.when[0].left).toBe(AZKAR[9].repeat);
    const zero = r.find((x) => x.index === 0)!;
    expect(zero.missed).toBe(3); // only the unopened sessions
    // The morning of the 20th is before the start; today is never counted.
    expect(r.every((x) => x.when.every((w) => !(w.day === '2026-11-20' && w.kind === 'm') && w.day < '2026-11-23'))).toBe(true);
    // Made up: gone.
    const after = missedSince(sessions, { day: '2026-11-20', kind: 'e' }, '2026-11-23', [{ day: '2026-11-21', kind: 'm', index: 9 }]);
    expect(after.find((x) => x.index === 9)!.missed).toBe(3);
  });

  it('keeps each dhikr count in the session record, never lowering it', () => {
    const progress = { buckets: { 'm:2026-11-20': [1, 0, 2] } };
    const [first] = recordsFromProgress(progress, 1000);
    expect(first.counts!.split(',').slice(0, 3)).toEqual(['1', '0', '2']);
    const [again] = recordsFromProgress({ buckets: { 'm:2026-11-20': [0, 1, 0] } }, 2000, [first]);
    expect(again.counts!.split(',').slice(0, 3)).toEqual(['1', '1', '2']);
  });

  it('rates each weekday from the first recorded day and picks the best', () => {
    // 2026-11-16 is a Monday. Mondays: both sessions; Tuesday: morning only.
    const sessions = [rec('2026-11-16', 'm'), rec('2026-11-16', 'e'), rec('2026-11-17', 'm'), rec('2026-11-23', 'm'), rec('2026-11-23', 'e')];
    const r = weekdayRates('2026-11-23', sessions)!;
    expect(r.best).toEqual({ weekday: 1, rate: 100 });
    expect(r.rates[2]).toEqual({ weekday: 2, rate: 50 });
    expect(r.rates[5]).toEqual({ weekday: 5, rate: 0 });
    expect(weekdayRates('2026-11-23', [])).toBeNull();
    expect(weekdayRates('2026-11-23', [rec('2026-11-20', 'm', 4)])).toBeNull();
  });

  it('compares a month with the one before', () => {
    expect(previousMonth(2026, 0)).toEqual({ y: 2025, m: 11 });
    expect(previousMonth(2026, 10)).toEqual({ y: 2026, m: 9 });
    const today = new Date(2026, 10, 2, 20);
    // October: 31 days, 31 sessions done = 50%. November so far: 2 days, all 4 sessions = 100%.
    const oct = Array.from({ length: 31 }, (_, i) => rec(`2026-10-${String(i + 1).padStart(2, '0')}`, 'm'));
    const nov = [rec('2026-11-01', 'm'), rec('2026-11-01', 'e'), rec('2026-11-02', 'm'), rec('2026-11-02', 'e')];
    expect(monthComparison(2026, 10, today, { sessions: [...oct, ...nov], extras: {} })).toEqual({ current: 100, previous: 50, delta: 50 });
    expect(monthComparison(2026, 10, today, { sessions: nov, extras: {} })).toBeNull();
  });

  it('counts the days the essential azkar were all done', () => {
    const today = new Date(2026, 10, 23, 20);
    const sessions = [
      { ...rec('2026-11-20', 'm', 20), essentialDone: ESSENTIAL_COUNT },
      { ...rec('2026-11-20', 'e', 20), essentialDone: ESSENTIAL_COUNT },
      { ...rec('2026-11-21', 'm', 10), essentialDone: ESSENTIAL_COUNT - 1 },
      { ...rec('2026-11-22', 'e', 32) },
    ];
    expect(ESSENTIAL_COUNT).toBe(13);
    expect(monthSummary(2026, 10, today, { sessions, extras: {} }).essentialDays).toBe(2);
  });

  it('lays out a year heatmap of Saturday-first weeks ending this week', () => {
    const today = new Date(2026, 10, 23, 10); // Monday
    const cols = yearHeatmap(today, [rec('2026-11-21', 'm'), rec('2026-11-21', 'e'), rec('2026-11-22', 'e')]);
    expect(cols).toHaveLength(53);
    expect(cols.every((c) => c.length === 7)).toBe(true);
    const last = cols[52];
    expect(last[0].day).toBe('2026-11-21'); // Saturday
    expect(last[0].fill).toBe('full');
    expect(last[1].fill).toBe('evening');
    expect(last[2]).toEqual({ day: '2026-11-23', fill: 'none' });
    expect(last[3].fill).toBeNull(); // tomorrow
    expect(last[6].day).toBe('2026-11-27');
    expect(cols[0][0].day).toBe('2025-11-22');
  });

  it('splits cells into weeks of seven', () => {
    expect(toWeeks([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14])).toEqual([[1, 2, 3, 4, 5, 6, 7], [8, 9, 10, 11, 12, 13, 14]]);
  });
});

describe('day progress', () => {
  it('counts each session as half the day, in proportion to the azkar done', () => {
    expect(dayProgress('2026-11-23', [])).toBe(0);
    expect(dayProgress('2026-11-23', [rec('2026-11-23', 'm')])).toBe(50);
    expect(dayProgress('2026-11-23', [rec('2026-11-23', 'm'), rec('2026-11-23', 'e')])).toBe(100);
    expect(dayProgress('2026-11-23', [rec('2026-11-23', 'm'), rec('2026-11-23', 'e', 16)])).toBe(75);
    expect(dayProgress('2026-11-23', [rec('2026-11-22', 'm')])).toBe(0);
  });
});


describe('«مستعجل؟»: a finished short list counts the session as read (Safiya, 20 Dec)', () => {
  /** A session from real progress: only the essentials said, at their counts. */
  const urgent = (day: string, kind: 'm' | 'e', upto = Infinity) => {
    let left = upto;
    const counts = AZKAR.map((z) => (z.essential && left-- > 0 ? z.repeat : 0));
    return recordsFromProgress({ buckets: { [`${kind}:${day}`]: counts } }, Date.parse(`${day}T06:00:00`))[0];
  };

  it('fills the month day, keeps the streak and counts the month sessions; the percentage stays honest', () => {
    const m = urgent('2026-12-20', 'm');
    expect(m.completedAt).toBeNull();
    expect(dayFill('2026-12-20', [m])).toBe('morning');
    expect(dayFill('2026-12-20', [m, urgent('2026-12-20', 'e')])).toBe('full');
    expect(streaks('2026-12-20', [m]).current).toBe(1);
    expect(streaks('2026-12-21', [m, urgent('2026-12-21', 'e')]).current).toBe(2);
    const sum = monthSummary(2026, 11, new Date(2026, 11, 20, 20), { sessions: [m], extras: {} });
    expect(sum.morningDays).toBe(1);
    expect(sum.essentialDays).toBe(1);
    expect(yearHeatmap(new Date(2026, 11, 20, 20), [m]).flat().find((c) => c.day === '2026-12-20')?.fill).toBe('morning');
    expect(dayProgress('2026-12-20', [m])).toBeLessThan(50);
  });

  it('leaves a short list said only in part empty', () => {
    const part = urgent('2026-12-20', 'm', ESSENTIAL_COUNT - 1);
    expect(dayFill('2026-12-20', [part])).toBe('none');
    expect(streaks('2026-12-20', [part]).current).toBe(0);
  });

  it('judges by the user\'s own stars', () => {
    const m = urgent('2026-12-20', 'm');
    const firstStar = AZKAR.findIndex((z) => z.essential);
    const notSaid = AZKAR.findIndex((z, i) => !z.essential && z.kind !== 'opening' && m.doneMask![i] === '0');
    expect(dayFill('2026-12-20', [m], [firstStar, notSaid])).toBe('none');
    expect(dayFill('2026-12-20', [m], [firstStar])).toBe('morning');
  });
});
