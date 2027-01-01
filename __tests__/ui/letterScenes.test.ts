/** The moving covers: every number the site may send is drawn, and a turn ends where it began. */
import { COVERS } from '../../src/domain/letters';
import { momentsOf, poseAt, SCENES, standing } from '../../src/ui/letters/scenes';

it('there is a scene for each number, and the first eight are those already published', () => {
  expect(SCENES).toHaveLength(COVERS);
  expect(SCENES.slice(0, 8).every((s) => s.field && s.sky.length === 1)).toBe(true);
});

it.each(SCENES.map((s, i) => [i, s] as const))('scene %i is well made', (_i, s) => {
  for (const l of s.layers) {
    const [x, y, w, h] = l.box;
    expect(w * h).toBeGreaterThan(0);
    // What the phone keeps of one layer is at most a picture and a half.
    expect(w * h).toBeLessThanOrEqual(360 * 400 * 1.45);
    expect([x, y].every(Number.isFinite)).toBe(true);
    for (const p of l.shapes) {
      expect(p.d).not.toMatch(/NaN|undefined/);
      expect(p.f ?? p.s).toMatch(/^#[0-9a-f]{3,6}$/);
    }
    expect(new Set(l.shapes.map((p) => p.d)).size).toBe(l.shapes.length);
    expect(standing(l).transform).not.toMatch(/NaN/);
    if (!l.move) continue;
    const at = momentsOf(l.move);
    expect(at[0]).toBe(0);
    expect(at[at.length - 1]).toBe(1);
    expect(at.every((t, i) => i === 0 || t > at[i - 1]!)).toBe(true);
    for (const t of at) {
      const q = poseAt(l.move, t);
      expect(Object.values(q).every(Number.isFinite)).toBe(true);
      expect(q.o).toBeGreaterThanOrEqual(-1e-9);
      expect(q.o).toBeLessThanOrEqual(1 + 1e-9);
    }
    // A wave is back where it was; a way from side to side ends out of the picture, or unseen.
    if (!l.move.keys) expect(poseAt(l.move, 0).r).toBeCloseTo(poseAt(l.move, 1).r, 5);
  }
});
