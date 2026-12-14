import { NAWAWI } from '../../src/data/nawawi';
import { HADITHS } from '../../src/data/hadeethenc';
import { cleanNawawiMemo, matchesFilter, memoCounts, nawawiNumber, nextMemo, NAWAWI_CORE, setMemo } from '../../src/domain/nawawi';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';

describe('الأربعون النووية', () => {
  it('lists the encyclopedia\'s own entries, in order, one per number, all present in the app\'s data', () => {
    const ids = new Set(HADITHS.map((h) => h.id));
    expect(NAWAWI.length).toBeGreaterThanOrEqual(NAWAWI_CORE);
    expect(NAWAWI.map((e) => e.n)).toEqual([...NAWAWI.map((e) => e.n)].sort((a, b) => a - b));
    expect(new Set(NAWAWI.map((e) => e.n)).size).toBe(NAWAWI.length);
    for (const e of NAWAWI) expect(ids.has(e.id)).toBe(true);
    expect(NAWAWI.map((e) => e.n)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    expect(new Set(NAWAWI.map((e) => e.id)).size).toBe(50);
    expect(NAWAWI.filter((e) => e.other).map((e) => e.n)).toEqual([2, 8, 14, 15, 16, 24, 25, 34, 35, 36, 40, 42, 43, 45]);
  });

  it('starts with «إنما الأعمال بالنيات» and finds a hadith\'s number', () => {
    expect(NAWAWI[0]).toEqual({ n: 1, id: 66511 });
    expect(HADITHS.find((h) => h.id === 66511)?.title).toBe('إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى');
    expect(nawawiNumber(66510)).toBe(30);
    expect(nawawiNumber(1)).toBeUndefined();
  });

  it('moves the mark on: not started → reviewing → memorised → not started', () => {
    expect(nextMemo(undefined)).toBe('review');
    expect(nextMemo('review')).toBe('done');
    expect(nextMemo('done')).toBeUndefined();
    let m = setMemo({}, 66511, 'review');
    m = setMemo(m, 66512, 'done');
    expect(memoCounts(m, NAWAWI.filter((e) => e.n <= NAWAWI_CORE))).toMatchObject({ done: 1, review: 1, none: NAWAWI_CORE - 2, total: NAWAWI_CORE });
    expect(matchesFilter(m, 66511, 'review')).toBe(true);
    expect(matchesFilter(m, 66513, 'none')).toBe(true);
    expect(matchesFilter(m, 66512, 'none')).toBe(false);
    expect(setMemo(m, 66512, undefined)).toEqual({ '66511': 'review' });
  });

  it('keeps only known hadiths and states in stored settings', () => {
    expect(cleanNawawiMemo({ '66511': 'done', '1': 'done', '66512': 'maybe', x: 'review' })).toEqual({ '66511': 'done' });
    expect(cleanNawawiMemo(null)).toEqual({});
    expect(DEFAULT_SETTINGS.nawawiMemo).toEqual({});
    expect(mergeSettings({ ...DEFAULT_SETTINGS, nawawiMemo: { '66511': 'review', '2': 'done' } }).nawawiMemo).toEqual({ '66511': 'review' });
  });
});
