/** The endless motions as one piece each (Mohamed, 2 Jan: the animation had become slow). */
import { shapeOf } from '../../src/ui/cycle';

it('passes by each stop, slow at it, and ends where it began', () => {
  const s = shapeOf([[0, 0], [0.5, 0], [0.6, -16], [0.8, 14], [1, 0]]);
  const at = (t: number) => s.outputRange[s.inputRange.findIndex((x) => Math.abs(x - t) < 1e-9)];
  expect([0, 0.5, 0.6, 0.8, 1].map(at)).toEqual([0, 0, -16, 14, 0]);
  // Always forward in time, as the phone's own interpolation asks.
  s.inputRange.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(s.inputRange[i]!));
  // Slow near a stop, quick between two.
  expect(Math.abs(at(0.525)! - 0)).toBeLessThan(2.1);
});
