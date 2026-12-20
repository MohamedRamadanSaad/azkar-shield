import { PAGE_STARTS, SURAS } from '../../src/data/quranMeta';
import {
  EMPTY_LOG,
  IDLE_MS,
  PAGE_MAX_SECONDS,
  PAGE_MIN_SECONDS,
  accuracyOf,
  addListen,
  addSeconds,
  addTasmee,
  cleanLog,
  levelOf,
  listenOfDay,
  minutesOfDay,
  pageKey,
  pagesOfDay,
  quranView,
  tasmeeDays,
  type QuranLog,
} from '../../src/domain/quranStats';
import type { TasmeeRecord } from '../../src/domain/tasmee';
import { newPlan, TOTAL_AYAHS } from '../../src/domain/wird';
import { countedMs } from '../../src/ui/mushaf/usePageTime';

// Sunday 20 Dec 2026, noon.
const NOW = new Date(2026, 11, 20, 12, 0);
const view = (log: QuranLog, extra: Partial<Parameters<typeof quranView>[0]> = {}) =>
  quranView({ log, now: NOW, plan: null, history: [], weak: {}, done: [], ...extra });

describe('the 30-second rule', () => {
  test('a page counts only after 30 s in the day', () => {
    let log = addSeconds(EMPTY_LOG, '2026-12-20', '12', 29);
    expect(pagesOfDay(log.d['2026-12-20']).size).toBe(0);
    log = addSeconds(log, '2026-12-20', '12', 1);
    expect([...pagesOfDay(log.d['2026-12-20'])]).toEqual(['12']);
    expect(PAGE_MIN_SECONDS).toBe(30);
  });

  test('time on one page adds up over the day (15 s then 20 s counts)', () => {
    const log = addSeconds(addSeconds(EMPTY_LOG, '2026-12-20', '7', 15), '2026-12-20', '7', 20);
    expect(log.d['2026-12-20'].s['7']).toBe(35);
    expect(pagesOfDay(log.d['2026-12-20']).size).toBe(1);
  });

  test('quick turning through many pages counts none', () => {
    let log = EMPTY_LOG;
    for (let p = 1; p <= 20; p++) log = addSeconds(log, '2026-12-20', String(p), 3);
    expect(pagesOfDay(log.d['2026-12-20']).size).toBe(0);
    expect(minutesOfDay(log.d['2026-12-20'])).toBe(0);
  });

  test('minutes count only the time on pages that counted', () => {
    const log = addSeconds(addSeconds(EMPTY_LOG, '2026-12-20', '1', 600), '2026-12-20', '2', 20);
    expect(minutesOfDay(log.d['2026-12-20'])).toBe(10);
  });

  test('a page left open all night is capped', () => {
    const log = addSeconds(EMPTY_LOG, '2026-12-20', '1', 99_999);
    expect(log.d['2026-12-20'].s['1']).toBe(PAGE_MAX_SECONDS);
  });

  test('the timer stops five minutes after the last touch', () => {
    expect(countedMs(0, 60_000, 0)).toBe(60_000);
    expect(countedMs(0, IDLE_MS + 600_000, 0)).toBe(IDLE_MS);
    expect(countedMs(1000, 500, 0)).toBe(0);
  });

  test('other riwayat are kept apart from Hafs pages', () => {
    expect(pageKey('hafs', 12)).toBe('12');
    expect(pageKey('warsh', 12)).toBe('warsh:12');
    const log = addSeconds(EMPTY_LOG, '2026-12-20', 'warsh:12', 40);
    const v = view(log);
    expect(v.today.pages).toBe(1);
    // Not in the suras or the khatma, which follow the Hafs pages.
    expect(v.suras).toEqual([]);
    expect(v.khatma.progress).toBe(0);
  });
});

describe('the stored log', () => {
  test('anything that does not hold is dropped', () => {
    const log = cleanLog({ d: { '2026-12-20': { s: { '3': 40, bad: 5, '4': 'x', 'warsh:2': 31 }, t: [{ a: 1, f: 0, o: 6, m: 1 }, { a: 2, f: 9, o: 3, m: 0 }] }, nope: { s: {} } } });
    expect(log.d['2026-12-20'].s).toEqual({ '3': 40, 'warsh:2': 31 });
    expect(log.d['2026-12-20'].t).toEqual([{ a: 1, f: 0, o: 6, m: 1 }]);
    expect(Object.keys(log.d)).toEqual(['2026-12-20']);
    expect(cleanLog('junk')).toEqual(EMPTY_LOG);
  });

  test('listening is kept apart, and read back', () => {
    let log = addListen(addSeconds(EMPTY_LOG, '2026-12-20', '9', 200), '2026-12-20', '9', 200);
    log = addListen(addSeconds(log, '2026-12-20', '10', 20), '2026-12-20', '10', 20);
    expect(listenOfDay(log.d['2026-12-20'])).toEqual({ minutes: 4, pages: 1 });
    expect(pagesOfDay(log.d['2026-12-20']).has('9')).toBe(true);
    const back = cleanLog(JSON.parse(JSON.stringify(log)));
    expect(back.d['2026-12-20'].l).toEqual({ '9': 200, '10': 20 });
    expect(cleanLog({ d: { '2026-12-20': { s: { '1': 40 }, l: { x: 4 } } } }).d['2026-12-20'].l).toBeUndefined();
    expect(listenOfDay(undefined)).toEqual({ minutes: 0, pages: 0 });
  });

  test('a tasmee is kept once, in its day', () => {
    const at = new Date(2026, 11, 20, 9).getTime();
    let log = addTasmee(EMPTY_LOG, { at, from: 7, to: 11, memo: 2 });
    log = addTasmee(log, { at, from: 7, to: 11, memo: 2 });
    expect(log.d['2026-12-20'].t).toHaveLength(1);
  });

  test('old days fall away after a year', () => {
    let log = addSeconds(EMPTY_LOG, '2025-01-01', '1', 40);
    for (let i = 0; i < 405; i++) {
      const d = new Date(2025, 10, 10 + i, 12);
      log = addSeconds(log, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, '1', 40);
    }
    expect(log.d['2025-01-01']).toBeUndefined();
    expect(Object.keys(log.d).length).toBeLessThanOrEqual(400);
  });
});

describe('the Quran tab', () => {
  const rec = (at: Date, from: number, to: number, memo = 0, notes?: TasmeeRecord['notes']): TasmeeRecord => ({ at: at.getTime(), from, to, memo, pron: 0, ...(notes ? { notes } : {}) });

  test('today: pages, minutes and the wird target', () => {
    let log = EMPTY_LOG;
    for (const p of [1, 2, 3, 4]) log = addSeconds(log, '2026-12-20', String(p), 90);
    const plan = newPlan({ startDate: '2026-12-01', startAyah: 0, mode: { kind: 'days', days: 30 }, now: 1 });
    const v = view(log, { plan });
    expect(v.today.pages).toBe(4);
    expect(v.today.minutes).toBe(6);
    expect(v.today.target).toBeGreaterThanOrEqual(19);
    expect(v.khatma.fromPlan).toBe(true);
    expect(view(log).today.target).toBeNull();
  });

  test('a tasmee counts its pages and shows today', () => {
    const v = view(EMPTY_LOG, { history: [rec(new Date(2026, 11, 20, 8), 7, 20)] });
    expect(v.today.tasmee).toBe(1);
    expect(v.today.pages).toBe(PAGE_STARTS.findIndex((s) => s > 20) - 1);
  });

  test('a tasmee in both the log and the history counts once', () => {
    const r = rec(new Date(2026, 11, 20, 8), 7, 10);
    const log = addTasmee(EMPTY_LOG, r);
    expect(tasmeeDays(log, [r]).get('2026-12-20')).toHaveLength(1);
  });

  test('the week starts on Saturday and leaves days to come empty', () => {
    let log = addSeconds(EMPTY_LOG, '2026-12-19', '5', 40);
    log = addSeconds(log, '2026-12-20', '6', 40);
    log = addSeconds(log, '2026-12-20', '7', 40);
    expect(view(log).week).toEqual([1, 2, null, null, null, null, null]);
  });

  test('streaks: today still open does not break the run', () => {
    let log = EMPTY_LOG;
    for (const d of ['2026-12-15', '2026-12-17', '2026-12-18', '2026-12-19']) log = addSeconds(log, d, '1', 40);
    expect(view(log).streak).toEqual({ current: 3, best: 3 });
    log = addSeconds(log, '2026-12-20', '1', 40);
    expect(view(log).streak).toEqual({ current: 4, best: 4 });
  });

  test('each sura’s share, from the pages read and the ayahs recited', () => {
    // Page 1 is al-Fatiha whole; page 2 is the first five ayahs of al-Baqarah.
    let log = addSeconds(EMPTY_LOG, '2026-12-20', '1', 40);
    log = addSeconds(log, '2026-12-20', '2', 40);
    const v = view(log, { done: [[SURAS[1].start + 5, SURAS[1].start + 9]] });
    expect(v.suras[0]).toEqual({ sura: 1, share: 1 });
    const baqarah = v.suras.find((s) => s.sura === 2)!;
    expect(baqarah.share).toBeCloseTo(10 / 286, 5);
  });

  test('the khatma without a wird follows the pages read', () => {
    let log = EMPTY_LOG;
    for (let p = 1; p <= 23; p++) log = addSeconds(log, '2026-12-20', String(p), 40);
    const v = view(log);
    expect(v.khatma.fills[0]).toBe(1);
    expect(v.khatma.fills[1]).toBeGreaterThan(0);
    expect(v.khatma.fills[2]).toBe(0);
    expect(v.khatma.juz).toBe(2);
    expect(v.khatma.progress).toBeGreaterThan(0.02);
  });

  test('the khatma with a wird follows what it read', () => {
    const plan = { ...newPlan({ startDate: '2026-12-01', startAyah: 0, mode: { kind: 'days', days: 30 }, now: 1 }), read: Math.round(TOTAL_AYAHS / 2) };
    const v = view(EMPTY_LOG, { plan });
    expect(v.khatma.progress).toBeCloseTo(0.5, 2);
    expect(v.khatma.fills.slice(0, 5)).toEqual([1, 1, 1, 1, 1]);
    expect(v.khatma.fills[29]).toBe(0);
  });

  test('accuracy: the share of ayahs with nothing noted, the last seven oldest first', () => {
    expect(accuracyOf({ from: 0, to: 9, memo: 3, notes: [{ k: 'different', g: 2, w: 0 }, { k: 'notHeard', g: 2, w: 1 }, { k: 'pron', g: 4, w: 0 }] })).toBe(90);
    expect(accuracyOf({ from: 0, to: 3, memo: 9 })).toBe(0);
    const history = Array.from({ length: 9 }, (_, i) => rec(new Date(2026, 11, 10 + i), 0, 9, i % 2));
    const v = view(EMPTY_LOG, { history });
    expect(v.accuracy).toHaveLength(7);
    expect(v.accuracy[6]).toBe(100);
  });

  test('the words the tasmee stopped at most, the most first', () => {
    const v = view(EMPTY_LOG, { weak: { '6:4': 3, '7:0': 2, '9:1': 2, '10:2': 1, 'bad': 5 } });
    expect(v.weak).toEqual([{ g: 6, w: 4, n: 3 }, { g: 7, w: 0, n: 2 }, { g: 9, w: 1, n: 2 }]);
  });

  test('the month map in five levels', () => {
    expect([0, 1, 2, 3, 5, 6, 10, 11, 40].map(levelOf)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
    let log = EMPTY_LOG;
    for (let p = 1; p <= 12; p++) log = addSeconds(log, '2026-12-03', String(p), 40);
    const v = view(log);
    expect(v.month).toHaveLength(31);
    expect(v.month[2]).toBe(4);
    expect(v.month[3]).toBe(0);
  });
});
