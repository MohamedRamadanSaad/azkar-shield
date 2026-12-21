/**
 * The arc of the prayer widgets (Mohamed, 20 Dec): the sky over a band of ground, with a clear
 * horizon line, the sun or the moon at its place, and room in the middle of the arch for the
 * temperature (drawn over it as text, so Arabic shapes as it should). Seen facing south like the
 * home card: it rises on the left and sets on the right.
 */
import { chooseArcAt, DISC, moonReach, sunReach } from '../art/discPlace';
export { DISC, discFor } from '../art/discPlace';
import { moonSvg, moonTrail, SUN_GOLD, sunIcon } from '../art/sky';
import { weatherOver, wordsClip, wxFaint, wxRays, type Rect, type WxKind, type WxTone } from '../art/weatherOver';
import type { SkyState } from '../domain/sky';

export const NAVY = '#1D3A66';
export const NAVY_GROUND = '#0F2546';
export const HORIZON = '#F4E3B0';
export const PW_GOLD = '#E8C97A';

/** Room under the horizon for the «شروق» and «غروب» labels, as a share of the drawing's height. */
export const GROUND_SHARE = 0.2;
/** …and never less than a 9-dp label needs, its letters whole under the line (21 Dec). */
export const GROUND_MIN = 15;
/**
 * The lowest an arc's drawing may be: its deepest band under the horizon (16, when the temperature
 * goes down there) and over it room for the small whole sun, glow included (21 Dec).
 */
export const ARC_MIN_H = 16 + Math.ceil(2 * sunReach(DISC.small)) + 1;

export interface ArcGeometry {
  readonly width: number;
  readonly height: number;
  /** Y of the horizon. */
  readonly base: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  /** How square the arch is: 2 an ellipse's half, more a flatter top (a superellipse). */
  readonly square?: number;
}

/** `ground`: the band under the horizon, when the words need more than the usual share. */
export function arcGeometry(width: number, height: number, ground?: number, disc = discRadius(height), square = 2, reach?: number): ArcGeometry {
  const base = height - Math.max(ground ?? 0, GROUND_MIN, Math.round(height * GROUND_SHARE));
  // The ends and the top stand a disc's whole reach (glow and rays) inside, so it is never cut (21 Dec 07:23).
  const inset = (reach ?? Math.max(sunReach(disc), moonReach(disc))) + 0.5;
  return { width, height, base, left: inset, right: width - inset, top: inset, square };
}

/** A point on the arch at progress p (0 rise, 1 set). */
export function arcPoint(g: ArcGeometry, p: number): { x: number; y: number } {
  const q = Math.max(0, Math.min(1, p));
  const cx = (g.left + g.right) / 2;
  const rx = (g.right - g.left) / 2;
  const ry = g.base - g.top;
  const a = Math.PI * (1 - q);
  const e = 2 / (g.square ?? 2);
  const co = Math.cos(a);
  return { x: cx + rx * Math.sign(co) * Math.abs(co) ** e, y: g.base - ry * Math.abs(Math.sin(a)) ** e };
}

function arcPath(g: ArcGeometry, from: number, to: number, steps = 40): string {
  let d = '';
  for (let i = 0; i <= steps; i += 1) {
    const { x, y } = arcPoint(g, from + ((to - from) * i) / steps);
    d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

const STARS = [
  [0.14, 0.18, 1.1],
  [0.3, 0.08, 0.8],
  [0.5, 0.22, 1],
  [0.7, 0.1, 1.2],
  [0.86, 0.24, 0.8],
] as const;

/** The arc's colours on the widget's look: its line, the ground under the horizon, the horizon. */
export interface ArcInk {
  readonly line: string;
  readonly ground: string;
  readonly horizon: string;
}
const NAVY_INK: ArcInk = { line: '#FFFFFF', ground: NAVY_GROUND, horizon: HORIZON };

/** The sun's or moon's radius on the arc of this height. */
export function discRadius(height: number): number {
  return Math.max(4.5, Math.min(10, height * 0.075));
}

/** How the arc is drawn around its words: their boxes, its band under the horizon, the weather's colours. */
export interface ArcWords {
  /** The words over and under the arc (the temperature, «شروق» and «غروب»), which neither the sun or moon nor its weather covers. */
  readonly avoid?: readonly Rect[];
  readonly ground?: number;
  readonly tone?: WxTone;
  /** The disc's radius (discFor); the old share of the height without it. */
  readonly disc?: number;
}

export function prayerArcSvg(sky: Pick<SkyState, 'sun' | 'moon'>, width: number, height: number, ink: ArcInk = NAVY_INK, wx: WxKind = 'clear', words: ArcWords = {}): string {
  const r0 = words.disc ?? discRadius(height);
  // The moon as big as the sun (board «azkartimesarc»).
  const reachOf = sky.moon && !sky.sun ? moonReach : sunReach;
  const body0 = sky.sun ?? sky.moon;
  // The sun or the moon is drawn whole, never cut: it travels the stretch of the arch where it stands
  // above the horizon, inside the drawing and clear of every word; on an arc too small for it the disc,
  // and the arch with it, is smaller (21 Dec 07:23).
  let g = arcGeometry(width, height, words.ground, r0);
  let placed: { r: number; at: { t: number; x: number; y: number } } | null = null;
  const chosen = body0
    ? chooseArcAt(r0, (rr, shape) => ((gg) => (t: number) => arcPoint(gg, t))(arcGeometry(width, height, words.ground, rr, shape || 2, reachOf(rr))), reachOf, body0.progress, width, g.base, words.avoid ?? [], sky.sun ? 2 : 1.5)
    : null;
  if (chosen) {
    placed = { r: chosen.r, at: chosen.at };
    g = arcGeometry(width, height, words.ground, chosen.r, chosen.shape || 2, reachOf(chosen.r));
  }
  const avoid = words.avoid ?? [];
  const body = sky.sun ?? sky.moon;
  const lightCard = words.tone === 'light';
  const lit = sky.sun ? SUN_GOLD : moonTrail(lightCard);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  if (!sky.sun) for (const [x, y, r] of STARS) s += `<circle cx="${(x * width).toFixed(1)}" cy="${(y * g.base).toFixed(1)}" r="${r}" fill="${ink.line}" opacity="0.5"/>`;
  // The ground: a soft band under the horizon, and the horizon itself, a clear line.
  s += `<rect x="0" y="${g.base}" width="${width}" height="${height - g.base}" rx="4" fill="${ink.ground}"${ink === NAVY_INK ? ' opacity="0.6"' : ''}/>`;
  s += `<!--bounds ${width} ${g.base}-->`;
  s += `<path d="${arcPath(g, 0, 1)}" stroke="${ink.line}" stroke-opacity="0.3" stroke-width="1.3" stroke-dasharray="3 4" fill="none"/>`;
  if (body && placed && placed.at.t > 0) s += `<!--elapsed ${placed.at.t.toFixed(3)}--><path d="${arcPath(g, 0, placed.at.t)}" stroke="${lit}" stroke-width="2.2" stroke-linecap="round" fill="none"/>`;
  s += `<rect x="1" y="${g.base - 0.8}" width="${width - 2}" height="1.6" fill="${ink.horizon}" opacity="0.85"/>`;
  if (!placed) return `${s}</svg>`;
  const r = placed.r;
  const p = placed.at;
  // The weather alone keeps out of the words by being cut, where only its small cloud is left (21 Dec 00:20).
  const fit = { box: { w: width, h: g.base }, avoid, tone: words.tone ?? 'white', tuck: true };
  const clip = wordsClip('wd', width, g.base, avoid);
  const mark = (rr: number, reach: number) =>
    `<!--disc ${[p.x - rr, p.y - rr, 2 * rr, 2 * rr].map((v) => v.toFixed(2)).join(',')}--><!--reach ${[p.x - reach, p.y - reach, 2 * reach, 2 * reach].map((v) => v.toFixed(2)).join(',')}-->`;
  if (sky.sun) s += `${mark(r, sunReach(r))}${sunIcon(p.x, p.y, r, SUN_GOLD, { rays: wxRays(wx), faint: wxFaint(wx) })}<defs>${clip.def}</defs>${clip.open}${weatherOver(wx, p.x, p.y, r, fit)}</g>`;
  else if (sky.moon) s += `${mark(r, moonReach(r))}${moonSvg(p.x, p.y, r, sky.moon, lightCard, wxFaint(wx))}<defs>${clip.def}</defs>${clip.open}${weatherOver(wx, p.x, p.y, r, fit)}</g>`;
  return `${s}</svg>`;
}
