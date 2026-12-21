/** Geometry of the small sky on the next-prayer card (pure; shared by the app and any picture of it). */
import { weatherOver, wordsClip, type Rect, type WxKind, type WxTone } from './weatherOver';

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

/**
 * Dawn/dusk light, feathered: an ellipse sitting on the horizon whose radial
 * gradient reaches zero exactly at its own edge, placed so the whole ellipse
 * stays inside the drawing (no edge is ever cut), and clipped at the horizon
 * so nothing glows below the ground. The result has no visible boundary.
 */
export const GLOW = { rx: 44, ry: 30 } as const;
export const GLOW_STOPS = [
  { offset: 0, opacity: 0.7 },
  { offset: 0.45, opacity: 0.3 },
  { offset: 0.8, opacity: 0.06 },
  { offset: 1, opacity: 0 },
] as const;
/** Centre of the glow for dawn (east, left) or dusk (west, right), fully inside the drawing. */
export function glowCenter(side: 'dawn' | 'dusk'): { cx: number; cy: number } {
  return { cx: side === 'dawn' ? GLOW.rx : SKY_W - GLOW.rx, cy: BASE };
}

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
export function moonIcon(cx: number, cy: number, r: number, fraction: number, waxing: boolean, color: string = SKY_COLORS.moon): string {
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
  wx: WxKind = 'clear',
  tone: WxTone = 'white',
): string {
  const body = sky.sun ?? sky.moon;
  const at = body ? archPoint(body.progress) : null;
  // Nothing is written over this small sky: the weather only keeps inside it.
  const fit = { box: { w: SKY_W, h: SKY_H }, tone };
  const glow = (side: 'dawn' | 'dusk', o: number) => {
    const { cx, cy } = glowCenter(side);
    return `<ellipse cx="${cx}" cy="${cy}" rx="${GLOW.rx}" ry="${GLOW.ry}" fill="url(#g)" clip-path="url(#above)" opacity="${o.toFixed(2)}"/>`;
  };
  const stops = GLOW_STOPS.map((g) => `<stop offset="${g.offset}" stop-color="${SUN_GOLD}" stop-opacity="${g.opacity}"/>`).join('');
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${SKY_W} ${SKY_H}">`;
  s += `<defs><radialGradient id="g" cx="50%" cy="50%" r="50%">${stops}</radialGradient><clipPath id="above"><rect x="0" y="0" width="${SKY_W}" height="${BASE}"/></clipPath><linearGradient id="h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${ink}" stop-opacity="0"/><stop offset="0.12" stop-color="${ink}" stop-opacity="0.55"/><stop offset="0.88" stop-color="${ink}" stop-opacity="0.55"/><stop offset="1" stop-color="${ink}" stop-opacity="0"/></linearGradient></defs>`;
  if (!sky.sun) {
    const o = 0.55 * (1 - Math.max(sky.dawn, sky.dusk));
    for (const [x, y, r] of STAR_POINTS) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}" opacity="${o.toFixed(2)}"/>`;
  }
  if (sky.dawn > 0) s += glow('dawn', sky.dawn);
  if (sky.dusk > 0) s += glow('dusk', sky.dusk);
  s += `<path d="${archPath()}" stroke="${ink}" stroke-opacity="0.35" stroke-width="1.2" stroke-dasharray="3 4" fill="none"/>`;
  if (body) s += `<path d="${archPath(0, body.progress)}" stroke="${sky.sun ? SUN_GOLD : SKY_COLORS.moon}" stroke-opacity="0.9" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
  // The horizon fades out at both ends too, so no edge of the drawing shows.
  s += `<rect x="0" y="${BASE - 0.6}" width="${SKY_W}" height="1.2" fill="url(#h)"/>`;
  if (sky.sun && at) s += sunIcon(at.x, at.y, 5.2) + weatherOver(wx, at.x, at.y, 5.2, fit);
  if (sky.moon && at) s += moonIcon(at.x, at.y, 6.5, sky.moon.fraction, sky.moon.waxing) + weatherOver(wx, at.x, at.y, 6.5, fit);
  return `${s}</svg>`;
}

/**
 * The medium widget's large arc (design ج): the same sky as `skySvg`, drawn as
 * one tall dome that fills its box edge to edge, so the next prayer and its
 * countdown fit under it. `progress` runs along the arch like the app's sky.
 */
export function arcSvg(
  sky: { sun: { progress: number } | null; moon: { progress: number; fraction: number; waxing: boolean } | null },
  ink: string,
  width: number,
  height: number,
  moonColor: string = SKY_COLORS.moon,
  wx: WxKind = 'clear',
  avoid: readonly Rect[] = [],
  tone: WxTone = 'white',
): string {
  const r = Math.max(4, Math.round(height * 0.09));
  const fit = { box: { w: width, h: height - 2 }, avoid, tone, tuck: true };
  const x0 = r + 1;
  const x1 = width - r - 1;
  const base = height - 2;
  const top = r + 1;
  // A dome: its legs rise straight from the horizon, so the text under it has room.
  const c = (top - 0.25 * base) / 0.75; // both control points at this height put the apex at `top`
  type P = { x: number; y: number };
  const P0: P = { x: x0, y: base };
  const P1: P = { x: x0, y: c };
  const P2: P = { x: x1, y: c };
  const P3: P = { x: x1, y: base };
  const lerp = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const n = (v: number) => v.toFixed(1);
  const body = sky.sun ?? sky.moon;
  const t = body ? Math.max(0, Math.min(1, body.progress)) : 0;
  // de Casteljau: the curve's first part, up to t, and the point there.
  const a1 = lerp(P0, P1, t);
  const b1 = lerp(P1, P2, t);
  const c1 = lerp(P2, P3, t);
  const a2 = lerp(a1, b1, t);
  const b2 = lerp(b1, c1, t);
  const at = lerp(a2, b2, t);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  s += `<defs><linearGradient id="h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${ink}" stop-opacity="0"/><stop offset="0.12" stop-color="${ink}" stop-opacity="0.55"/><stop offset="0.88" stop-color="${ink}" stop-opacity="0.55"/><stop offset="1" stop-color="${ink}" stop-opacity="0"/></linearGradient></defs>`;
  s += `<path d="M${n(x0)} ${n(base)} C${n(x0)} ${n(c)} ${n(x1)} ${n(c)} ${n(x1)} ${n(base)}" stroke="${ink}" stroke-opacity="0.35" stroke-width="1.2" stroke-dasharray="3 4" fill="none"/>`;
  if (body) s += `<path d="M${n(x0)} ${n(base)} C${n(a1.x)} ${n(a1.y)} ${n(a2.x)} ${n(a2.y)} ${n(at.x)} ${n(at.y)}" stroke="${sky.sun ? SUN_GOLD : moonColor}" stroke-opacity="0.9" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
  s += `<rect x="0" y="${base - 0.6}" width="${width}" height="1.2" fill="url(#h)"/>`;
  // The layout stays as it is (Mohamed, 20 Dec: only the colours change); near the horizon the sun or
  // the moon passes behind the next prayer and its countdown: it is drawn clipped out of their boxes,
  // and below the horizon (21 Dec 00:20).
  const clip = wordsClip('wd', width, base, avoid);
  const disc = (rr: number) => `<!--disc ${[at.x - rr, at.y - rr, 2 * rr, 2 * rr].map((v) => v.toFixed(2)).join(',')}-->`;
  if (sky.sun) s += `<defs>${clip.def}</defs>${clip.open}${disc(r)}${sunIcon(at.x, at.y, r)}${weatherOver(wx, at.x, at.y, r, fit)}</g>`;
  else if (sky.moon) s += `<defs>${clip.def}</defs>${clip.open}${disc(r + 1)}${moonIcon(at.x, at.y, r + 1, sky.moon.fraction, sky.moon.waxing, moonColor)}${weatherOver(wx, at.x, at.y, r + 1, fit)}</g>`;
  return `${s}</svg>`;
}
