/** Geometry of the small sky on the next-prayer card (pure; shared by the app and any picture of it). */

export const SKY_W = 150;
export const SKY_H = 62;
const PAD = 9;
/** Y of the horizon. */
export const BASE = SKY_H - 10;
const RISE = BASE - 8;
export const SKY_COLORS = { moon: '#E8EDF7' } as const;

/** Point on the arch at progress p (0 rise … 1 set). */
export function archPoint(p: number): { x: number; y: number } {
  return { x: PAD + p * (SKY_W - 2 * PAD), y: BASE - RISE * Math.sin(Math.PI * Math.max(0, Math.min(1, p))) };
}

export function archPath(from = 0, to = 1, steps = 32): string {
  let d = '';
  for (let i = 0; i <= steps; i += 1) {
    const { x, y } = archPoint(from + ((to - from) * i) / steps);
    d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

/**
 * The lit part of the moon: the bright limb as a half circle, closed by the
 * terminator, an ellipse whose width follows the lit fraction. Waxing moons are
 * lit on the right, waning on the left (as seen from the northern hemisphere).
 */
export function moonLitPath(cx: number, cy: number, r: number, fraction: number, waxing: boolean): string {
  const f = Math.max(0, Math.min(1, fraction));
  const rx = r * Math.abs(1 - 2 * f);
  const top = `${cx} ${cy - r}`;
  const bottom = `${cx} ${cy + r}`;
  const limbSweep = waxing ? 1 : 0;
  // Crescent (f < ½): the terminator curves back toward the lit limb; gibbous:
  // it bulges past the centre, so it turns the same way as the limb.
  const termSweep = f < 0.5 ? 1 - limbSweep : limbSweep;
  return `M${top} A${r} ${r} 0 0 ${limbSweep} ${bottom} A${rx} ${r} 0 0 ${termSweep} ${top}Z`;
}

