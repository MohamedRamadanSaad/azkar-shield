/** The endless strip's reckoning (31 Dec): every card has one place, the nearest, and moves to the other side only out of sight. */
import { awayFrom, nearest, ringOf, slotAt } from '../../src/domain/ring';

it('starts on the first card, with hundreds of cards each way', () => {
  for (const n of [2, 3, 4, 9, 10]) {
    const r = ringOf(n);
    expect(r.slots).toBeGreaterThanOrEqual(4);
    expect(r.slots % n).toBe(0);
    expect(slotAt(r, r.start) % n).toBe(0);
    expect(r.start).toBeGreaterThan(100);
    expect(r.length - r.start).toBeGreaterThan(100);
  }
  expect(ringOf(1)).toEqual({ n: 1, slots: 1, start: 0, length: 1 });
});

it('has a card on view and one at each side at every place, and those change sides only out of sight', () => {
  for (const n of [2, 3, 5, 10]) {
    const r = ringOf(n);
    let before: number[] | null = null;
    for (let pos = r.start - 25; pos < r.start + 25; pos += 0.25) {
      const away = Array.from({ length: r.slots }, (_, s) => awayFrom(r, s, pos));
      const whole = Math.round(pos);
      const shown = (k: number) => away.findIndex((a) => Math.abs(a - (whole + k - pos)) < 1e-9);
      expect([-1, 0, 1].map((k) => shown(k) % n)).toEqual([-1, 0, 1].map((k) => (((whole + k) % n) + n) % n));
      // Whoever was within a card and a half of the middle moved only with the strip.
      if (before) before.forEach((b, s) => (Math.abs(b) <= 1.5 ? expect(away[s]).toBeCloseTo(b - 0.25) : undefined));
      before = away;
    }
  }
});

it('goes to a card by the shorter way', () => {
  const r = ringOf(10);
  expect(nearest(r, 0, r.start + 9)).toBe(r.start + 10);
  expect(nearest(r, 9, r.start)).toBe(r.start - 1);
  expect(nearest(r, 3, r.start + 1)).toBe(r.start + 3);
  for (let c = 0; c < 10; c++) for (let p = 0; p < 10; p++) expect(slotAt(r, nearest(r, c, r.start + p))).toBe(c);
});
