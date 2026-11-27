import { AZKAR } from '../../src/data/azkar';
import { azkarFor, cleanCounts, defaultRepeat, parseCount, withCount } from '../../src/domain/azkarCounts';
import { createProgressReducer, EMPTY_PROGRESS, summarize } from '../../src/domain/progress';
import { mergeSettings } from '../../src/domain/settings';
import { recordsFromProgress } from '../../src/domain/stats';

describe('custom azkar counts', () => {
  it('applies only the changed counts and keeps the default list otherwise', () => {
    expect(azkarFor({})).toBe(AZKAR);
    const counts = { z31: 33 };
    const list = azkarFor(counts);
    expect(list[30].repeat).toBe(33);
    expect(list[0]).toBe(AZKAR[0]);
    expect(azkarFor(counts)).toBe(list);
  });

  it('cleans stored counts: known ids, whole numbers 1–1000, not equal to the default', () => {
    expect(cleanCounts({ z31: 33, z01: 1, nope: 5, z02: 0, z03: 1001, z04: 2.5, z05: '7' })).toEqual({ z31: 33 });
    expect(mergeSettings({ counts: { z16: 3 } }).counts).toEqual({ z16: 3 });
    expect(mergeSettings({}).counts).toEqual({});
    expect(withCount({ z31: 33 }, 'z31', defaultRepeat('z31'))).toEqual({});
    expect(withCount({}, 'z01', 2)).toEqual({ z01: 2 });
  });

  it('reads typed digits, Western or Arabic-Indic', () => {
    expect(parseCount('33')).toBe(33);
    expect(parseCount('٣٣')).toBe(33);
    expect(parseCount('١0')).toBe(10);
    expect(parseCount('')).toBeNull();
    expect(parseCount('0')).toBeNull();
    expect(parseCount('1001')).toBeNull();
    expect(parseCount('3a')).toBeNull();
  });

  it('counts, completes and records sessions against the user\'s counts', () => {
    const reduce = createProgressReducer(AZKAR);
    const azkar = azkarFor({ z01: 3 });
    let s = EMPTY_PROGRESS;
    for (let i = 0; i < 5; i++) s = reduce(s, { type: 'tap', key: 'm:2026-11-28', index: 0, max: 3 });
    expect(s.buckets['m:2026-11-28']![0]).toBe(3);
    expect(summarize(s, 'm:2026-11-28', azkar).lit[0]).toBe(true);
    expect(summarize(s, 'm:2026-11-28', AZKAR).counts[0]).toBe(1);
    const [rec] = recordsFromProgress(s, 0, [], azkar);
    expect(rec.doneMask!.startsWith('1')).toBe(true);
  });
});
