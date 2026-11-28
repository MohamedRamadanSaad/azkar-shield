import { DEFAULT_MISBAHA, misbahaReducer as r, newTasbeehId, sanitizeMisbaha, tapFeel, type MisbahaState } from '../../src/domain/misbaha';

const one = (target: number, extra: Partial<MisbahaState> = {}): MisbahaState => ({
  ...DEFAULT_MISBAHA,
  items: [
    { id: 'a', text: 'سبحان الله', target, count: 0, total: 0, cycles: 0, lastAt: null, vibrateEvery: 0 },
    { id: 'b', text: 'الحمد لله', target: 3, count: 0, total: 0, cycles: 0, lastAt: null, vibrateEvery: 0 },
  ],
  ...extra,
});

describe('misbaha', () => {
  it('counts, completes a round at the target and starts again', () => {
    let s = one(3);
    s = r(s, { type: 'tap', now: 5 });
    s = r(s, { type: 'tap', now: 6 });
    expect(s.items[0]).toMatchObject({ count: 2, total: 2, cycles: 0, lastAt: 6 });
    s = r(s, { type: 'tap', now: 7 });
    expect(s.items[0]).toMatchObject({ count: 0, total: 3, cycles: 1 });
    expect(s.active).toBe(0);
  });

  it('moves to the next tasbeeh after a round when auto advance is on', () => {
    let s = one(1, { autoAdvance: true });
    s = r(s, { type: 'tap', now: 1 });
    expect(s.active).toBe(1);
    expect(s.items[0].cycles).toBe(1);
  });

  it('steps, selects and wraps around', () => {
    let s = one(3);
    s = r(s, { type: 'step', delta: -1 });
    expect(s.active).toBe(1);
    s = r(s, { type: 'step', delta: 1 });
    expect(s.active).toBe(0);
    expect(r(s, { type: 'select', index: 5 }).active).toBe(1);
  });

  it('resets only the current round', () => {
    let s = r(r(one(10), { type: 'tap', now: 1 }), { type: 'tap', now: 2 });
    s = r(s, { type: 'reset' });
    expect(s.items[0]).toMatchObject({ count: 0, total: 2 });
  });

  it('adds, edits and removes tasbeehat', () => {
    let s = one(10);
    s = r(s, { type: 'add', id: 'c', text: '  لا حول ولا قوة إلا بالله ', target: 0 });
    expect(s.items[2]).toMatchObject({ id: 'c', text: 'لا حول ولا قوة إلا بالله', target: 1 });
    expect(s.active).toBe(2);
    expect(r(s, { type: 'add', id: 'd', text: '   ', target: 5 }).items).toHaveLength(3);
    s = r(r(s, { type: 'select', index: 0 }), { type: 'tap', now: 1 });
    s = r(s, { type: 'tap', now: 2 });
    s = r(s, { type: 'edit', id: 'a', text: 'سبحان الله وبحمده', target: 2 });
    expect(s.items[0]).toMatchObject({ text: 'سبحان الله وبحمده', target: 2, count: 1, total: 2 });
    s = r(r(s, { type: 'select', index: 2 }), { type: 'remove', id: 'a' });
    expect(s.items.map((t) => t.id)).toEqual(['b', 'c']);
    expect(s.active).toBe(1);
    s = r(s, { type: 'remove', id: 'c' });
    expect(s.active).toBe(0);
  });

  it('reads stored data safely', () => {
    expect(sanitizeMisbaha(null)).toBe(DEFAULT_MISBAHA);
    const s = sanitizeMisbaha({
      items: [{ id: 'a', text: 'x', target: 5, count: 9, total: -3, cycles: 2, lastAt: 'no' }, { id: 'a', text: 'dup' }, { id: '', text: 'y' }, 'junk'],
      active: 7,
      autoAdvance: true,
    });
    expect(s.items).toEqual([{ id: 'a', text: 'x', target: 5, count: 4, total: 0, cycles: 2, lastAt: null, vibrateEvery: 0 }]);
    expect(s.active).toBe(0);
    expect(s.autoAdvance).toBe(true);
    expect(s.tapHaptics).toBe(true);
    expect(newTasbeehId([{ ...s.items[0], id: 'u5' }], 5)).toBe('u5x');
  });

  it('buzzes at the chosen interval within the round, and at the end of the round', () => {
    const t = { id: 'a', text: 'x', target: 100, count: 0, total: 0, cycles: 0, lastAt: null, vibrateEvery: 33 };
    expect(tapFeel({ ...t, count: 31 })).toBe('tap');
    expect(tapFeel({ ...t, count: 32 })).toBe('interval');
    expect(tapFeel({ ...t, count: 65 })).toBe('interval');
    expect(tapFeel({ ...t, count: 98 })).toBe('interval'); // 99
    expect(tapFeel({ ...t, count: 99 })).toBe('round'); // 100, the end of the round
    expect(tapFeel({ ...t, count: 32, vibrateEvery: 0 })).toBe('tap');
    let s = r(one(10), { type: 'edit', id: 'a', text: 'سبحان الله', target: 99, vibrateEvery: 33 });
    expect(s.items[0].vibrateEvery).toBe(33);
    s = r(s, { type: 'edit', id: 'a', text: 'سبحان الله', target: 99, vibrateEvery: 0 });
    expect(s.items[0].vibrateEvery).toBe(0);
    expect(sanitizeMisbaha({ items: [{ id: 'z', text: 'y', target: 9, vibrateEvery: 3 }] }).items[0].vibrateEvery).toBe(3);
  });
});
