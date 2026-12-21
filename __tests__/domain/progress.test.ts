import { AZKAR } from '../../src/data/azkar';
import {
  EMPTY_PROGRESS,
  createProgressReducer,
  nextIncomplete,
  nextIncompleteIn,
  sanitizeProgress,
  subsetProgress,
  summarize,
} from '../../src/domain/progress';
import type { ProgressState, SessionKey } from '../../src/domain/types';

const reduce = createProgressReducer(AZKAR);
const KEY: SessionKey = 'm:2026-11-19';
const tapN = (state: ProgressState, index: number, n: number, key: SessionKey = KEY) => {
  let s = state;
  for (let i = 0; i < n; i++) s = reduce(s, { type: 'tap', key, index });
  return s;
};

describe('progress reducer', () => {
  it('starts empty: nothing lit, 0%', () => {
    const sum = summarize(EMPTY_PROGRESS, KEY, AZKAR);
    expect(sum.doneCount).toBe(0);
    expect(sum.percent).toBe(0);
    // Only the opening line reads as done: it is never counted.
    expect(AZKAR.filter((_z, i) => sum.lit[i]).map((z) => z.id)).toEqual(['z00']);
  });

  it('lights a zikr only when its full count is reached', () => {
    const ikhlas = 3; // index of سورة الإخلاص (repeat 3)
    let s = tapN(EMPTY_PROGRESS, ikhlas, 2);
    expect(summarize(s, KEY, AZKAR).lit[ikhlas]).toBe(false);
    s = tapN(s, ikhlas, 1);
    expect(summarize(s, KEY, AZKAR).lit[ikhlas]).toBe(true);
  });

  it('never counts beyond the required repeats', () => {
    const s = tapN(EMPTY_PROGRESS, 0, 5);
    expect(summarize(s, KEY, AZKAR).counts[0]).toBe(1);
    expect(reduce(s, { type: 'tap', key: KEY, index: 0 })).toBe(s);
  });

  it('ignores out-of-range indexes', () => {
    expect(reduce(EMPTY_PROGRESS, { type: 'tap', key: KEY, index: 99 })).toBe(EMPTY_PROGRESS);
    expect(reduce(EMPTY_PROGRESS, { type: 'tap', key: KEY, index: -1 })).toBe(EMPTY_PROGRESS);
  });

  it('keeps sessions separate', () => {
    const s = tapN(EMPTY_PROGRESS, 0, 1, 'e:2026-11-19');
    expect(summarize(s, KEY, AZKAR).doneCount).toBe(0);
    expect(summarize(s, 'e:2026-11-19', AZKAR).doneCount).toBe(1);
  });

  it('does not mutate the previous state', () => {
    const before = tapN(EMPTY_PROGRESS, 0, 1);
    const snapshot = JSON.stringify(before);
    tapN(before, 1, 1);
    expect(JSON.stringify(before)).toBe(snapshot);
  });

  it('undoes one count and stops at zero', () => {
    let s = tapN(EMPTY_PROGRESS, 3, 3);
    s = reduce(s, { type: 'undo', key: KEY, index: 3 });
    expect(summarize(s, KEY, AZKAR).counts[3]).toBe(2);
    const zero = reduce(EMPTY_PROGRESS, { type: 'undo', key: KEY, index: 3 });
    expect(zero).toBe(EMPTY_PROGRESS);
  });

  it('resets only the given session', () => {
    let s = tapN(EMPTY_PROGRESS, 0, 1);
    s = tapN(s, 0, 1, 'e:2026-11-19');
    s = reduce(s, { type: 'reset', key: KEY });
    expect(summarize(s, KEY, AZKAR).doneCount).toBe(0);
    expect(summarize(s, 'e:2026-11-19', AZKAR).doneCount).toBe(1);
  });

  it('resets one dhikr only, and leaves an empty state alone', () => {
    let s = tapN(EMPTY_PROGRESS, 0, 1);
    s = tapN(s, 2, 2);
    s = reduce(s, { type: 'resetOne', key: KEY, index: 2 });
    expect(summarize(s, KEY, AZKAR).counts[2]).toBe(0);
    expect(summarize(s, KEY, AZKAR).counts[0]).toBe(1);
    expect(reduce(EMPTY_PROGRESS, { type: 'resetOne', key: KEY, index: 2 })).toBe(EMPTY_PROGRESS);
    expect(reduce(s, { type: 'resetOne', key: KEY, index: 2 })).toBe(s); // already zero
  });

  it('prunes old buckets', () => {
    let s = tapN(EMPTY_PROGRESS, 0, 1, 'm:2026-11-01');
    s = tapN(s, 0, 1);
    s = reduce(s, { type: 'prune', keep: new Set<SessionKey>([KEY]) });
    expect(Object.keys(s.buckets)).toEqual([KEY]);
  });

  it('reaches 100% and complete when every zikr is done', () => {
    let s = EMPTY_PROGRESS;
    AZKAR.forEach((z, i) => { s = tapN(s, i, z.repeat); });
    const sum = summarize(s, KEY, AZKAR);
    expect(sum.percent).toBe(100);
    expect(sum.complete).toBe(true);
    expect(sum.doneCount).toBe(32);
    expect(sum.total).toBe(32);
  });

  it('computes rounded percentages', () => {
    let s = EMPTY_PROGRESS;
    for (let i = 0; i < 8; i++) s = tapN(s, i, AZKAR[i].repeat);
    expect(summarize(s, KEY, AZKAR).percent).toBe(25);
    s = tapN(s, 8, 1);
    expect(summarize(s, KEY, AZKAR).percent).toBe(28); // 9/32 = 28.1
  });
});

describe('nextIncomplete', () => {
  it('finds the next not-done zikr, wrapping around', () => {
    let s = tapN(EMPTY_PROGRESS, 0, 1);
    s = tapN(s, 1, 1);
    const sum = summarize(s, KEY, AZKAR);
    expect(nextIncomplete(sum, 0)).toBe(2);
    expect(nextIncomplete(sum, 31)).toBe(31);
  });

  it('returns -1 when everything is done', () => {
    let s = EMPTY_PROGRESS;
    AZKAR.forEach((z, i) => { s = tapN(s, i, z.repeat); });
    expect(nextIncomplete(summarize(s, KEY, AZKAR), 5)).toBe(-1);
  });
});

describe('sanitizeProgress / hydrate', () => {
  it('drops malformed keys and clamps counts to the valid range', () => {
    const raw = {
      buckets: {
        'm:2026-11-19': [5, -2, 'x', 2.7],
        'bad-key': [1],
        'e:2026-11-19': 'not-an-array',
      },
    };
    const clean = sanitizeProgress(raw, AZKAR);
    expect(Object.keys(clean.buckets)).toEqual(['m:2026-11-19']);
    const counts = clean.buckets['m:2026-11-19'];
    // Stored counts keep up to the largest allowed count (the user may raise a
    // zikr's target); the summary reads anything above the target as done.
    expect(counts.slice(0, 4)).toEqual([5, 0, 0, 2]);
    expect(counts).toHaveLength(33);
    expect(sanitizeProgress({ buckets: { 'm:2026-11-19': [5000] } }, AZKAR).buckets['m:2026-11-19']![0]).toBe(1000);
    const s = summarize(clean, 'm:2026-11-19', AZKAR);
    expect(s.counts[0]).toBe(AZKAR[0].repeat);
    expect(s.lit[0]).toBe(true);
  });

  it('returns empty progress for garbage input', () => {
    expect(sanitizeProgress(null, AZKAR)).toEqual(EMPTY_PROGRESS);
    expect(sanitizeProgress('oops', AZKAR)).toEqual(EMPTY_PROGRESS);
  });

  it('hydrates through the reducer', () => {
    const state = reduce(EMPTY_PROGRESS, {
      type: 'hydrate',
      state: { buckets: { [KEY]: [1] } } as ProgressState,
    });
    expect(summarize(state, KEY, AZKAR).doneCount).toBe(1);
  });
});

describe('essentials subset', () => {
  const ESS = AZKAR.flatMap((z, i) => (z.essential ? [i] : []));

  it('counts progress over the essentials only', () => {
    let s = tapN(EMPTY_PROGRESS, 0, 1);
    s = tapN(s, 8, 1); // سيد الاستغفار — not essential
    const sub = subsetProgress(summarize(s, KEY, AZKAR), ESS);
    expect(sub).toEqual({ done: 1, total: 13, complete: false, percent: 8 });
  });

  it('is complete when all essentials are done even if others are not', () => {
    let s = EMPTY_PROGRESS;
    for (const i of ESS) s = tapN(s, i, AZKAR[i].repeat);
    const sum = summarize(s, KEY, AZKAR);
    expect(subsetProgress(sum, ESS).complete).toBe(true);
    expect(sum.complete).toBe(false);
  });

  it('finds the next unfinished essential, skipping the others', () => {
    let s = EMPTY_PROGRESS;
    for (const i of ESS.slice(0, 6)) s = tapN(s, i, AZKAR[i].repeat);
    const sum = summarize(s, KEY, AZKAR);
    expect(nextIncompleteIn(sum, ESS)).toBe(15); // حسبي الله
    expect(nextIncompleteIn(sum, ESS, 16)).toBe(18); // بسم الله الذي لا يضر
    expect(nextIncompleteIn(sum, [], 0)).toBe(-1);
  });
});
