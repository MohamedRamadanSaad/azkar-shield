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


export const SUN_GOLD = '#F6D27A';

/** A friendly sun: a disc with eight short round-capped rays. */
export function sunIcon(cx: number, cy: number, r: number, color = SUN_GOLD): string {
  let rays = '';
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    const x1 = cx + Math.cos(a) * (r + 2.2);
    const y1 = cy + Math.sin(a) * (r + 2.2);
    const x2 = cx + Math.cos(a) * (r + 4.6);
    const y2 = cy + Math.sin(a) * (r + 4.6);
    rays += `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/>`;
  }
  return `<circle cx="${cx}" cy="${cy}" r="${r + 6}" fill="${color}" opacity="0.18"/>${rays}<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`;
}

/** The moon with its real phase and a soft halo. */
export function moonIcon(cx: number, cy: number, r: number, fraction: number, waxing: boolean, color = SKY_COLORS.moon): string {
  return (
    `<circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="${color}" opacity="0.16"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" opacity="0.22"/>` +
    `<path d="${moonLitPath(cx, cy, r, fraction, waxing)}" fill="${color}"/>`
  );
}

const STAR_POINTS = [
  [22, 14, 1.1],
  [48, 6, 0.8],
  [70, 18, 1],
  [104, 8, 1.2],
  [126, 20, 0.8],
  [138, 6, 1],
] as const;

/**
 * The whole sky as an SVG string (for the widget, which draws images): the
 * same picture as the app's sky arc.
 */
export function skySvg(
  sky: { phase: string; sun: { progress: number } | null; moon: { progress: number; fraction: number; waxing: boolean } | null; dawn: number; dusk: number },
  ink: string,
  width = SKY_W,
  height = SKY_H,
): string {
  const body = sky.sun ?? sky.moon;
  const at = body ? archPoint(body.progress) : null;
  const glow = (x: number, o: number) =>
    `<ellipse cx="${x}" cy="${BASE}" rx="64" ry="26" fill="url(#g)" opacity="${o.toFixed(2)}"/>`;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${SKY_W} ${SKY_H}">`;
  s += `<defs><radialGradient id="g" cx="50%" cy="100%" r="50%"><stop offset="0" stop-color="${SUN_GOLD}" stop-opacity="0.8"/><stop offset="1" stop-color="${SUN_GOLD}" stop-opacity="0"/></radialGradient></defs>`;
  if (!sky.sun) {
    const o = 0.55 * (1 - Math.max(sky.dawn, sky.dusk));
    for (const [x, y, r] of STAR_POINTS) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}" opacity="${o.toFixed(2)}"/>`;
  }
  if (sky.dawn > 0) s += glow(archPoint(0).x, sky.dawn);
  if (sky.dusk > 0) s += glow(archPoint(1).x, sky.dusk);
  s += `<path d="${archPath()}" stroke="${ink}" stroke-opacity="0.35" stroke-width="1.2" stroke-dasharray="3 4" fill="none"/>`;
  if (body) s += `<path d="${archPath(0, body.progress)}" stroke="${sky.sun ? SUN_GOLD : SKY_COLORS.moon}" stroke-opacity="0.9" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
  s += `<line x1="0" y1="${BASE}" x2="${SKY_W}" y2="${BASE}" stroke="${ink}" stroke-opacity="0.55" stroke-width="1.2"/>`;
  if (sky.sun && at) s += sunIcon(at.x, at.y, 5.2);
  if (sky.moon && at) s += moonIcon(at.x, at.y, 6.5, sky.moon.fraction, sky.moon.waxing);
  return `${s}</svg>`;
}
