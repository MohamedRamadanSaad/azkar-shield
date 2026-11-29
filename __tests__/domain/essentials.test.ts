import { AZKAR } from '../../src/data/azkar';
import { azkarFor } from '../../src/domain/azkarCounts';
import { ALL_INDICES, ESSENTIAL_INDICES, cleanEssentials, cleanOrder, essentialIndices, moveInOrder, orderedIndices, toggleEssential, visibleIndices } from '../../src/domain/essentials';
import { mergeSettings } from '../../src/domain/settings';
import { monthSummary, type SessionRecord } from '../../src/domain/stats';

const ids = AZKAR.map((z) => z.id);
const idx = (id: string) => ids.indexOf(id);

describe('the user\'s order of the azkar', () => {
  it('keeps known ids once, puts the rest after, and forgets the book\'s own order', () => {
    expect(cleanOrder(['z09', 'zz', 'z09', 3, 'z01'])).toEqual(['z09', 'z01', ...ids.filter((x) => x !== 'z09' && x !== 'z01')]);
    expect(cleanOrder(ids)).toEqual([]);
    expect(cleanOrder('z01')).toEqual([]);
    expect(cleanOrder([])).toEqual([]);
  });

  it('gives AZKAR indices in that order', () => {
    expect(orderedIndices([])).toBe(ALL_INDICES);
    const order = cleanOrder(['z09']);
    expect(orderedIndices(order).slice(0, 2)).toEqual([idx('z09'), idx('z01')]);
    expect(orderedIndices(order)).toBe(orderedIndices(order));
  });

  it('moves one zikr a place, and not past the ends', () => {
    const once = moveInOrder([], 'z01', 1);
    expect(once.slice(0, 2)).toEqual(['z02', 'z01']);
    expect(moveInOrder(once, 'z01', -1)).toEqual([]);
    expect(moveInOrder([], 'z01', -1)).toEqual([]);
    expect(moveInOrder([], ids[ids.length - 1], 1)).toEqual([]);
  });
});

describe('the user\'s essentials («مستعجل؟»)', () => {
  it('null keeps the marked azkar', () => {
    expect(azkarFor({}, null)).toBe(AZKAR);
    expect(cleanEssentials(AZKAR.filter((z) => z.essential).map((z) => z.id))).toBeNull();
    expect(cleanEssentials([])).toBeNull();
    expect(cleanEssentials(['z05', 'nope', 'z02', 'z05'])).toEqual(['z02', 'z05']);
  });

  it('marks the starred azkar, keeping indices and counts', () => {
    const counts = { z02: 3 };
    const list = azkarFor(counts, ['z02', 'z09']);
    expect(list.filter((z) => z.essential).map((z) => z.id)).toEqual(['z02', 'z09']);
    expect(list[idx('z02')].repeat).toBe(3);
    expect(azkarFor(counts, ['z02', 'z09'])).toBe(list);
  });

  it('stars and unstars, but never leaves «مستعجل؟» empty', () => {
    const one = azkarFor({}, ['z09']);
    expect(toggleEssential(one, 'z09')).toEqual(['z09']);
    expect(toggleEssential(one, 'z01')).toEqual(['z01', 'z09']);
    expect(toggleEssential(AZKAR, 'z09')).toEqual(cleanEssentials([...AZKAR.filter((z) => z.essential).map((z) => z.id), 'z09']));
  });

  it('lists what the reader goes through, in the user\'s order', () => {
    const azkar = azkarFor({}, ['z02', 'z05']);
    const order = cleanOrder(['z05']);
    expect(visibleIndices(true, azkar, order)).toEqual([idx('z05'), idx('z02')]);
    expect(visibleIndices(false, azkar, order)[0]).toBe(idx('z05'));
    expect(essentialIndices()).toEqual(ESSENTIAL_INDICES);
  });

  it('settings keep both choices, cleaned', () => {
    const s = mergeSettings({ order: ['z09', 'x'], essentials: ['z09', 'x'] });
    expect(s.order[0]).toBe('z09');
    expect(s.essentials).toEqual(['z09']);
    expect(mergeSettings({}).order).toEqual([]);
    expect(mergeSettings({}).essentials).toBeNull();
  });

  it('an essentials day is judged by the user\'s current essentials', () => {
    const mask = ids.map((id) => (id === 'z09' ? '1' : '0')).join('');
    const rec: SessionRecord = { day: '2026-11-20', kind: 'm', done: 1, total: AZKAR.length, essentialDone: 0, taps: 5, completedAt: null, doneMask: mask };
    const today = new Date(2026, 10, 25);
    expect(monthSummary(2026, 10, today, { sessions: [rec], extras: {} }).essentialDays).toBe(0);
    expect(monthSummary(2026, 10, today, { sessions: [rec], extras: {} }, null, [idx('z09')]).essentialDays).toBe(1);
  });
});
