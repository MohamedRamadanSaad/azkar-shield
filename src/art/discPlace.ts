/**
 * Where the sun or the moon stands on a widget's arc (Mohamed, 21 Dec 07:23: «الشمس متاكلة»).
 *
 * The disc is always drawn whole, glow and rays included: it never leaves the drawing, never sinks
 * under the horizon and never lies on a word written over the arc. It is kept there by where it
 * goes, not by cutting it: of the arc's whole path (rise 0 … set 1) only the stretch where the whole
 * disc fits is used, and the day's progress runs along that stretch. Where words stand by the
 * horizon (the dashboard's next prayer and countdown), the sun rises from behind them.
 */
import type { Rect } from './weatherOver';

/**
 * The sun's glow beyond its disc, and the moon's halo: never more than ¾ of its radius (board
 * «weathericons», 21 Dec: one size of sun on every widget, its light no longer taking the room a
 * fixed 6 dp took, which made the disc shrink to a speck on the small arcs).
 */
export const sunGlow = (r: number) => 0.6 * r;
export const moonHalo = (r: number) => Math.min(4, 0.6 * r);
/**
 * The sun's radius on every widget's arc (board «weathericons», 21 Dec: «ليه حجم الشمس مختلف»): a disc
 * 13 dp across, 10 on a widget 130 dp tall or less, never smaller where it fits at all.
 */
export const DISC = { r: 6.5, small: 5 } as const;
export const discFor = (widgetHeight: number) => (widgetHeight <= 130 ? DISC.small : DISC.r);

/** How far the drawing of a disc of radius r reaches: the sun's glow, the moon's halo, and a little air. */
export const sunReach = (r: number) => r + sunGlow(r) + 0.5;
export const moonReach = (r: number) => r + moonHalo(r) + 0.5;

export interface DiscPlace {
  /** The point on the arc's path (0 rise … 1 set) where the disc stands. */
  readonly t: number;
  readonly x: number;
  readonly y: number;
}

/** True when a circle of radius `reach` at (x, y) lies inside [0, w] × [0, bottom] and off every word (with a one-dp gap). */
export function discFits(x: number, y: number, reach: number, w: number, bottom: number, words: readonly Rect[]): boolean {
  if (x - reach < -0.01 || y - reach < -0.01 || x + reach > w + 0.01 || y + reach > bottom + 0.01) return false;
  for (const r of words) {
    const dx = Math.max(r.x - 1 - x, 0, x - (r.x + r.w + 1));
    const dy = Math.max(r.y - 1 - y, 0, y - (r.y + r.h + 1));
    if (dx * dx + dy * dy < reach * reach) return false;
  }
  return true;
}

const STEPS = 400;

/**
 * The disc's place at progress `p` along the stretch of the path where it fits whole, or null when
 * it fits nowhere (the caller draws a smaller disc) or, `unbroken`, when a word cuts that stretch. Where words leave a gap in the middle of the
 * stretch, the nearest place that fits is taken.
 */
export function placeDisc(
  point: (t: number) => { x: number; y: number },
  p: number,
  reach: number,
  w: number,
  bottom: number,
  words: readonly Rect[],
  unbroken = false,
): DiscPlace | null {
  const ok: boolean[] = [];
  for (let i = 0; i <= STEPS; i += 1) {
    const q = point(i / STEPS);
    ok.push(discFits(q.x, q.y, reach, w, bottom, words));
  }
  const first = ok.indexOf(true);
  if (first < 0) return null;
  const last = ok.lastIndexOf(true);
  // Asked for an unbroken stretch: the disc must travel it without jumping over a word.
  if (unbroken && ok.slice(first, last + 1).includes(false)) return null;
  const want = Math.round(first + Math.max(0, Math.min(1, p)) * (last - first));
  let best = want;
  for (let d = 0; d <= STEPS; d += 1) {
    if (want - d >= first && ok[want - d]) {
      best = want - d;
      break;
    }
    if (want + d <= last && ok[want + d]) {
      best = want + d;
      break;
    }
  }
  const t = best / STEPS;
  const q = point(t);
  return { t, x: q.x, y: q.y };
}

/** The disc's radius and place: the radius asked for, or smaller until the disc fits somewhere. */
export function fitDisc(
  point: (t: number) => { x: number; y: number },
  p: number,
  r: number,
  reachOf: (r: number) => number,
  w: number,
  bottom: number,
  words: readonly Rect[],
): { r: number; at: DiscPlace } {
  for (let rr = r; rr >= 3; rr -= 0.5) {
    const at = placeDisc(point, p, reachOf(rr), w, bottom, words);
    if (at) return { r: rr, at };
  }
  // Nowhere at all (a widget far smaller than any launcher gives): the top of the arc, smallest disc.
  const q = point(0.5);
  return { r: 3, at: { t: 0.5, x: q.x, y: q.y } };
}

/** The arch's shapes, roundest first: 0 the drawing's own curve, then squarer arches (superellipses). */
export const ARCH_SHAPES = [0, 3, 4, 6] as const;

/**
 * The disc's radius, the arch's shape and the disc's place on it. On the roundest arch first, the
 * largest disc (down to `rMin`) that travels it without jumping over a word and across most of the
 * drawing's width; a squarer arch only when no disc on a rounder one does. Failing all that, the
 * arch and disc that travel farthest unbroken; failing that, the largest disc that fits anywhere (it
 * may jump a word). Null when no disc fits anywhere.
 */
export function chooseArc<P extends { x: number; y: number }>(
  r0: number,
  arch: (r: number, shape: number) => (t: number) => P,
  reachOf: (r: number) => number,
  p: number,
  w: number,
  bottom: number,
  words: readonly Rect[],
  rMin = 2,
): { r: number; shape: number; point: (t: number) => P; at: DiscPlace } | null {
  const done = (r: number, shape: number, point: (t: number) => P, unbroken: boolean) => ({ r, shape, point, at: placeDisc(point, p, reachOf(r), w, bottom, words, unbroken)! });
  let best: { r: number; shape: number; span: number; point: (t: number) => P } | null = null;
  for (const shape of ARCH_SHAPES)
    for (let r = r0; r >= rMin; r -= 0.5) {
      const point = arch(r, shape);
      const a = placeDisc(point, 0, reachOf(r), w, bottom, words, true);
      const b = a && placeDisc(point, 1, reachOf(r), w, bottom, words, true);
      if (!a || !b) continue;
      const span = b.x - a.x;
      if (span >= 0.6 * w) return done(r, shape, point, true);
      if (!best || span > best.span + 2) best = { r, shape, span, point };
    }
  if (best) return done(best.r, best.shape, best.point, true);
  for (let r = r0; r >= rMin; r -= 0.5) {
    const point = arch(r, 0);
    if (placeDisc(point, p, reachOf(r), w, bottom, words)) return done(r, 0, point, false);
  }
  return null;
}

/**
 * `chooseArc` keeping the disc at its size `r0` (board «weathericons»: one size of sun on every
 * widget) as long as it still travels at least half the drawing's width; only where it cannot is it
 * smaller (down to `rMin`), as before, so it never stands still.
 */
export function chooseArcAt<P extends { x: number; y: number }>(
  r0: number,
  arch: (r: number, shape: number) => (t: number) => P,
  reachOf: (r: number) => number,
  p: number,
  w: number,
  bottom: number,
  words: readonly Rect[],
  rMin = 2,
): ReturnType<typeof chooseArc<P>> {
  // The largest disc, from r0 down half a dp at a time, that still travels half the width.
  for (let r = r0; r >= rMin; r -= 0.5) {
    const kept = chooseArc(r, arch, reachOf, p, w, bottom, words, r);
    if (!kept) continue;
    const a = placeDisc(kept.point, 0, reachOf(kept.r), w, bottom, words, true);
    const b = placeDisc(kept.point, 1, reachOf(kept.r), w, bottom, words, true);
    if (a && b && b.x - a.x >= 0.52 * w) return kept;
  }
  return chooseArc(r0, arch, reachOf, p, w, bottom, words, rMin);
}
