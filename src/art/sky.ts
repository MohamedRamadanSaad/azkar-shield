/** Geometry of the small sky on the next-prayer card (pure; shared by the app and any picture of it). */
import { chooseArcAt, discFits, moonReach, placeDisc, sunGlow, sunReach } from './discPlace';
import { weatherOver, wordsClip, wxFaint, wxRays, type Rect, type WxKind, type WxTone } from './weatherOver';
import { MOON_INK, moonNodes } from './moon';
import { nodesSvg } from './skyIcon';
import type { MoonPhase } from '../domain/sky';
export { moonLitPath } from './moon';

export const SKY_W = 150;
export const SKY_H = 62;
const PAD = 9;
/** Y of the horizon. */
export const BASE = SKY_H - 10;
const RISE = BASE - 8;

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

export const SUN_GOLD = '#F6D27A';
/** The trail the moon has travelled: its own colour, deeper on a light card. */
export const moonTrail = (light: boolean) => (light ? '#C9A850' : MOON_INK.dark.lit);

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

/**
 * A friendly sun: a disc with eight short round-capped rays while it is bright (`rays`); a plain disc
 * when it is not; and faint (`faint`) behind a cloud that covers the sky, so its place still shows.
 */
export function sunIcon(cx: number, cy: number, r: number, color = SUN_GOLD, look: { rays?: boolean; faint?: boolean } = {}): string {
  const glow = sunGlow(r);
  const rays = look.rays ?? true;
  let lines = '';
  if (rays)
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      const x1 = cx + Math.cos(a) * (r + glow * 0.25);
      const y1 = cy + Math.sin(a) * (r + glow * 0.25);
      const x2 = cx + Math.cos(a) * (r + glow * 0.8);
      const y2 = cy + Math.sin(a) * (r + glow * 0.8);
      lines += `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${color}" stroke-width="${Math.max(1.2, Math.min(1.8, 0.24 * r)).toFixed(2)}" stroke-linecap="round"/>`;
    }
  const body = `${rays ? `<circle cx="${cx}" cy="${cy}" r="${r + glow}" fill="${color}" opacity="0.18"/>` : ''}${lines}<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`;
  return look.faint ? `<g opacity="0.35">${body}</g>` : body;
}

/**
 * The moon as it is tonight (art/moon: its phase, the way its bright side faces, the dark part faint,
 * a soft halo), as SVG markup; `id` keeps its clip ids apart in one picture.
 */
export function moonSvg(cx: number, cy: number, r: number, phase: Partial<Pick<MoonPhase, 'fraction' | 'limb'>>, light = false, faint = false, id = 'mo'): string {
  return nodesSvg(moonNodes(cx, cy, r, { fraction: phase.fraction ?? 1, limb: phase.limb ?? 0 }, { surface: light ? 'light' : 'dark', faint }), id);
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
  sky: { phase: string; sun: { progress: number } | null; moon: { progress: number; fraction: number; limb?: number } | null; dawn: number; dusk: number },
  ink: string,
  width = SKY_W,
  height = SKY_H,
  wx: WxKind = 'clear',
  tone: WxTone = 'white',
): string {
  const body = sky.sun ?? sky.moon;
  // On a widget the sun or the moon is drawn whole, never cut (21 Dec 07:23): the arch stands its glow's
  // reach inside the drawing and above the horizon, and the disc travels the stretch where it fits.
  // The moon as big as the sun (board «azkartimesarc»).
  const r = 5.2;
  const reach = sky.sun ? sunReach(r) : moonReach(r);
  const ix = reach + 0.5;
  const point = (p: number) => ({ x: ix + p * (SKY_W - 2 * ix), y: BASE - (BASE - ix) * Math.sin(Math.PI * Math.max(0, Math.min(1, p))) });
  const path = (from: number, to: number, steps = 32) => {
    let d = '';
    for (let i = 0; i <= steps; i += 1) {
      const q = point(from + ((to - from) * i) / steps);
      d += `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
    }
    return d;
  };
  const placed = body ? placeDisc(point, body.progress, reach, SKY_W, BASE, []) : null;
  const at = placed ? { x: placed.x, y: placed.y } : null;
  // Nothing is written over this small sky: the weather only keeps inside it.
  const fit = { box: { w: SKY_W, h: SKY_H }, tone };
  const glow = (side: 'dawn' | 'dusk', o: number) => {
    const { cx, cy } = glowCenter(side);
    return `<ellipse cx="${cx}" cy="${cy}" rx="${GLOW.rx}" ry="${GLOW.ry}" fill="url(#g)" clip-path="url(#above)" opacity="${o.toFixed(2)}"/>`;
  };
  const stops = GLOW_STOPS.map((g) => `<stop offset="${g.offset}" stop-color="${SUN_GOLD}" stop-opacity="${g.opacity}"/>`).join('');
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${SKY_W} ${SKY_H}">`;
  s += `<defs><radialGradient id="g" cx="50%" cy="50%" r="50%">${stops}</radialGradient><clipPath id="above"><rect x="0" y="0" width="${SKY_W}" height="${BASE}"/></clipPath><linearGradient id="h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${ink}" stop-opacity="0"/><stop offset="0.12" stop-color="${ink}" stop-opacity="0.55"/><stop offset="0.88" stop-color="${ink}" stop-opacity="0.55"/><stop offset="1" stop-color="${ink}" stop-opacity="0"/></linearGradient></defs>`;
  s += `<!--bounds ${SKY_W} ${BASE}-->`;
  if (!sky.sun) {
    const o = 0.55 * (1 - Math.max(sky.dawn, sky.dusk));
    for (const [x, y, rr] of STAR_POINTS) s += `<circle cx="${x}" cy="${y}" r="${rr}" fill="${ink}" opacity="${o.toFixed(2)}"/>`;
  }
  if (sky.dawn > 0) s += glow('dawn', sky.dawn);
  if (sky.dusk > 0) s += glow('dusk', sky.dusk);
  s += `<path d="${path(0, 1)}" stroke="${ink}" stroke-opacity="0.35" stroke-width="1.2" stroke-dasharray="3 4" fill="none"/>`;
  if (body && placed && placed.t > 0) s += `<!--elapsed ${placed.t.toFixed(3)}--><path d="${path(0, placed.t)}" stroke="${sky.sun ? SUN_GOLD : MOON_INK.dark.lit}" stroke-opacity="0.9" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
  // The horizon fades out at both ends too, so no edge of the drawing shows.
  s += `<rect x="0" y="${BASE - 0.6}" width="${SKY_W}" height="1.2" fill="url(#h)"/>`;
  const mark = (q: { x: number; y: number }) => `<!--reach ${[q.x - reach, q.y - reach, 2 * reach, 2 * reach].map((v) => v.toFixed(2)).join(',')}-->`;
  if (sky.sun && at) s += mark(at) + sunIcon(at.x, at.y, r, SUN_GOLD, { rays: wxRays(wx), faint: wxFaint(wx) }) + weatherOver(wx, at.x, at.y, r, fit);
  if (sky.moon && at) s += mark(at) + moonSvg(at.x, at.y, r, sky.moon, false, wxFaint(wx)) + weatherOver(wx, at.x, at.y, r, fit);
  return `${s}</svg>`;
}

/**
 * The medium widget's large arc (design ج): the same sky as `skySvg`, drawn as
 * one tall dome that fills its box edge to edge, so the next prayer and its
 * countdown fit under it. `progress` runs along the arch like the app's sky.
 */
export function arcSvg(
  sky: { sun: { progress: number } | null; moon: { progress: number; fraction: number; limb?: number } | null },
  ink: string,
  width: number,
  height: number,
  /** On a light card: the moon in its deeper gold. */
  light = false,
  wx: WxKind = 'clear',
  avoid: readonly Rect[] = [],
  tone: WxTone = 'white',
  /** The disc's radius (discFor: one size on every widget); the old share of the height without it. */
  discR?: number,
): string {
  const r0 = discR ?? Math.max(4, Math.round(height * 0.09));
  const fit = { box: { w: width, h: height - 2 }, avoid, tone, tuck: true };
  const base = height - 2;
  const body = sky.sun ?? sky.moon;
  // The moon as big as the sun (board «azkartimesarc»).
  const reachOf = sky.moon && !sky.sun ? moonReach : sunReach;
  // The dome keeps the whole disc, glow included, inside the drawing at its ends and at its top
  // (21 Dec 07:23: the sun was cut at the left end): its legs and apex stand a glow's reach inside.
  // A dome: its legs rise straight from the horizon, so the text under it has room. Where the next
  // prayer stands high under it, the dome's top is flatter (a squarer arch) so a small sun passes over
  // the name instead of jumping it (21 Dec 07:23).
  type P = { x: number; y: number };
  const lerp = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const n = (v: number) => v.toFixed(1);
  const dome = (rr: number, square: number) => {
    const inset = reachOf(rr) + 0.5;
    const x0 = inset;
    const x1 = width - inset;
    if (!square) {
      const c = (inset - 0.25 * base) / 0.75; // both control points at this height put the apex at the inset
      const P0: P = { x: x0, y: base };
      const P1: P = { x: x0, y: c };
      const P2: P = { x: x1, y: c };
      const P3: P = { x: x1, y: base };
      return (t: number): P => {
        const a1 = lerp(P0, P1, t);
        const b1 = lerp(P1, P2, t);
        const c1 = lerp(P2, P3, t);
        return lerp(lerp(a1, b1, t), lerp(b1, c1, t), t);
      };
    }
    // A superellipse: as square as `square` (3 … 6), its legs upright, its apex at the inset.
    const cx = (x0 + x1) / 2;
    const rx = (x1 - x0) / 2;
    const ry = base - inset;
    const e = 2 / square;
    return (t: number): P => {
      const a = Math.PI * (1 - Math.max(0, Math.min(1, t)));
      const co = Math.cos(a);
      return { x: cx + rx * Math.sign(co) * Math.abs(co) ** e, y: base - ry * Math.abs(Math.sin(a)) ** e };
    };
  };
  const trace = (point: (t: number) => P, to: number, steps = 64) => {
    let d = '';
    const k = Math.max(2, Math.round(steps * to));
    for (let i = 0; i <= k; i += 1) {
      const q = point((to * i) / k);
      d += `${i ? 'L' : 'M'}${n(q.x)} ${n(q.y)}`;
    }
    return d;
  };
  // The layout stays as it is (Mohamed, 20 Dec: only the colours change). The sun or the moon is drawn
  // whole, never cut: it travels the stretch of the dome where it stands clear of the drawing's edges,
  // of the horizon and of the next prayer and its countdown, so by the horizon it rises from behind
  // them (21 Dec 07:23); on a sky too small for it, the disc is smaller.
  let point = dome(r0, 0);
  let placed: { r: number; at: { t: number; x: number; y: number } } | null = null;
  // The disc keeps its size (board «weathericons»); only where it fits nowhere at all is it smaller.
  const chosen = body ? chooseArcAt(r0, dome, reachOf, body.progress, width, base, avoid, sky.sun ? 2 : 1.5) : null;
  if (chosen) {
    point = chosen.point;
    placed = { r: chosen.r, at: chosen.at };
  }
  const t = placed ? placed.at.t : 0;
  const at = point(t);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  s += `<defs><linearGradient id="h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${ink}" stop-opacity="0"/><stop offset="0.12" stop-color="${ink}" stop-opacity="0.55"/><stop offset="0.88" stop-color="${ink}" stop-opacity="0.55"/><stop offset="1" stop-color="${ink}" stop-opacity="0"/></linearGradient></defs>`;
  s += `<!--bounds ${width} ${base}-->`;
  s += `<path d="${trace(point, 1)}" stroke="${ink}" stroke-opacity="0.35" stroke-width="1.2" stroke-dasharray="3 4" fill="none"/>`;
  if (body && t > 0) s += `<!--elapsed ${t.toFixed(3)}--><path d="${trace(point, t)}" stroke="${sky.sun ? SUN_GOLD : moonTrail(light)}" stroke-opacity="0.9" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
  s += `<rect x="0" y="${base - 0.6}" width="${width}" height="1.2" fill="url(#h)"/>`;
  if (!placed) return `${s}</svg>`;
  const r = placed.r;
  // The weather alone keeps out of the words by being cut (where only its small cloud is left).
  const clip = wordsClip('wd', width, base, avoid);
  const disc = (rr: number, reach: number) =>
    `<!--disc ${[at.x - rr, at.y - rr, 2 * rr, 2 * rr].map((v) => v.toFixed(2)).join(',')}--><!--reach ${[at.x - reach, at.y - reach, 2 * reach, 2 * reach].map((v) => v.toFixed(2)).join(',')}-->`;
  if (sky.sun) s += `${disc(r, sunReach(r))}${sunIcon(at.x, at.y, r, SUN_GOLD, { rays: wxRays(wx), faint: wxFaint(wx) })}<defs>${clip.def}</defs>${clip.open}${weatherOver(wx, at.x, at.y, r, fit)}</g>`;
  else if (sky.moon) s += `${disc(r, moonReach(r))}${moonSvg(at.x, at.y, r, sky.moon, light, wxFaint(wx))}<defs>${clip.def}</defs>${clip.open}${weatherOver(wx, at.x, at.y, r, fit)}</g>`;
  return `${s}</svg>`;
}

/**
 * The dashboard's arc (AzkarTimes; Mohamed, 21 Dec 20:43, board «azkartimesarc», design ج): half an
 * ellipse from the horizon's one end to the other, its top over the next prayer and its countdown,
 * never a squared arch. Where the box under it is too low for the whole disc (13 dp, 10 on a widget
 * 130 dp tall or less) to pass over the words, the dome rises into the empty room above its box, as
 * far as it must and no farther than `room`; only where even that is not enough is the disc smaller.
 */
export interface DomePlan {
  /** How far the dome's drawing rises above its box (dp). */
  readonly rise: number;
  /** The disc's radius (0: none fits). */
  readonly r: number;
  /** The stretch of the path (0 rise … 1 set) where the whole disc fits, clear of every word. */
  readonly from: number;
  readonly to: number;
}

/** A point on the dome: half an ellipse whose ends stand a disc's reach inside the box, on the horizon. */
export function domePoint(width: number, height: number, r: number, rise: number, t: number): { x: number; y: number } {
  const base = height - 2;
  const inset = sunReach(r) + 0.5;
  const rx = width / 2 - inset;
  const ry = base - (inset - rise);
  const a = Math.PI * (1 - Math.max(0, Math.min(1, t)));
  return { x: width / 2 + rx * Math.cos(a), y: base - ry * Math.sin(a) };
}

const DOME_STEPS = 400;

/** The longest unbroken stretch of the dome where the whole disc fits (inside the drawing, raised by `rise`, and off the words). */
function domeStretch(width: number, height: number, r: number, rise: number, words: readonly Rect[]): { from: number; to: number; span: number } | null {
  const reach = sunReach(r);
  const base = height - 2;
  let best: { from: number; to: number; span: number } | null = null;
  let start = -1;
  for (let i = 0; i <= DOME_STEPS; i += 1) {
    const q = domePoint(width, height, r, rise, i / DOME_STEPS);
    // discFits measures from the drawing's top: the raised drawing starts `rise` higher.
    const ok = discFits(q.x, q.y + rise, reach, width, base + rise, words.map((w) => ({ ...w, y: w.y + rise })));
    if (ok && start < 0) start = i;
    if (!ok) {
      start = -1;
      continue;
    }
    const span = q.x - domePoint(width, height, r, rise, start / DOME_STEPS).x;
    if (!best || span > best.span) best = { from: start / DOME_STEPS, to: i / DOME_STEPS, span };
  }
  return best;
}

/** The dome's rise and the disc's size: the disc as asked, the dome as low as lets it travel 60 % of the width. */
/** Whether the whole disc has its way over the words as `planDome` would lay it out, without looking for a smaller one. */
export function domeHolds(width: number, height: number, words: readonly Rect[], disc: number, room: number): boolean {
  for (let rise = 0; rise <= Math.max(0, Math.floor(room)); rise += 1) {
    const st = domeStretch(width, height, disc, rise, words);
    if (st && st.span >= 0.6 * width) return true;
  }
  return false;
}

export function planDome(width: number, height: number, words: readonly Rect[], disc: number, room: number): DomePlan {
  const most = Math.max(0, Math.floor(room));
  for (let r = disc; r >= 3; r -= 0.5)
    for (let rise = 0; rise <= most; rise += 1) {
      const st = domeStretch(width, height, r, rise, words);
      if (st && st.span >= 0.6 * width) return { rise, r, from: st.from, to: st.to };
    }
  // Nowhere wide enough: the smallest disc on the longest stretch.
  let best: (DomePlan & { span: number }) | null = null;
  for (let rise = 0; rise <= most; rise += 1) {
    const st = domeStretch(width, height, 3, rise, words);
    if (st && (!best || st.span > best.span)) best = { rise, r: 3, from: st.from, to: st.to, span: st.span };
  }
  return best ? { rise: best.rise, r: best.r, from: best.from, to: best.to } : { rise: 0, r: 0, from: 0, to: 0 };
}

/** The dome as an SVG `width` × (`height` + plan.rise): the box under it is its lower `height`. */
export function domeSvg(
  sky: { sun: { progress: number } | null; moon: ({ progress: number } & Partial<Pick<MoonPhase, 'fraction' | 'limb'>>) | null },
  ink: string,
  width: number,
  height: number,
  plan: DomePlan,
  light = false,
  wx: WxKind = 'clear',
  words: readonly Rect[] = [],
  tone: WxTone = 'white',
): string {
  const rise = plan.rise;
  const base = height - 2;
  const r = plan.r || 3;
  const n = (v: number) => v.toFixed(1);
  const trace = (to: number, steps = 64) => {
    let d = '';
    const k = Math.max(2, Math.round(steps * to));
    for (let i = 0; i <= k; i += 1) {
      const q = domePoint(width, height, r, rise, (to * i) / k);
      d += `${i ? 'L' : 'M'}${n(q.x)} ${n(q.y)}`;
    }
    return d;
  };
  const body = sky.sun ?? sky.moon;
  const t = body && plan.r ? plan.from + Math.max(0, Math.min(1, body.progress)) * (plan.to - plan.from) : 0;
  const at = domePoint(width, height, r, rise, t);
  // Drawn in the box's own frame, moved down by the rise: the picture's top is `rise` above the box.
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height + rise}" viewBox="0 0 ${width} ${height + rise}">`;
  s += `<defs><linearGradient id="h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${ink}" stop-opacity="0"/><stop offset="0.12" stop-color="${ink}" stop-opacity="0.55"/><stop offset="0.88" stop-color="${ink}" stop-opacity="0.55"/><stop offset="1" stop-color="${ink}" stop-opacity="0"/></linearGradient></defs>`;
  // The notes for the tests are in the picture's own frame: its top is `rise` above the box.
  s += `<!--bounds ${width} ${base + rise}--><!--dome rise=${rise} r=${plan.r} from=${plan.from.toFixed(3)} to=${plan.to.toFixed(3)}-->`;
  s += `<g transform="translate(0 ${rise})">`;
  s += `<path d="${trace(1)}" stroke="${ink}" stroke-opacity="0.35" stroke-width="1.2" stroke-dasharray="3 4" fill="none"/>`;
  if (body && plan.r && t > 0) s += `<!--elapsed ${t.toFixed(3)}--><path d="${trace(t)}" stroke="${sky.sun ? SUN_GOLD : moonTrail(light)}" stroke-opacity="0.9" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
  s += `<rect x="0" y="${base - 0.6}" width="${width}" height="1.2" fill="url(#h)"/>`;
  if (!body || !plan.r) return `${s}</g></svg>`;
  const y = at.y + rise;
  s += `<!--disc ${[at.x - r, y - r, 2 * r, 2 * r].map((v) => v.toFixed(2)).join(',')}--><!--reach ${[at.x - sunReach(r), y - sunReach(r), 2 * sunReach(r), 2 * sunReach(r)].map((v) => v.toFixed(2)).join(',')}-->`;
  if (sky.sun) s += sunIcon(at.x, at.y, r, SUN_GOLD, { rays: wxRays(wx), faint: wxFaint(wx) });
  else if (sky.moon) s += moonSvg(at.x, at.y, r, sky.moon, light, wxFaint(wx));
  // The weather on the disc keeps inside the raised drawing and out of the words, where it is cut.
  const fit = { box: { w: width, h: base + rise }, avoid: words.map((w) => ({ ...w, y: w.y + rise })), tone, tuck: true };
  const clip = wordsClip('wd', width, base + rise, fit.avoid);
  s += `<g transform="translate(0 ${-rise})"><defs>${clip.def}</defs>${clip.open}${weatherOver(wx, at.x, at.y + rise, r, fit)}</g></g>`;
  return `${s}</g></svg>`;
}
