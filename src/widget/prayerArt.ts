/**
 * The arc of the prayer widgets (Mohamed, 20 Dec): the sky over a band of ground, with a clear
 * horizon line, the sun or the moon at its place, and room in the middle of the arch for the
 * temperature (drawn over it as text, so Arabic shapes as it should). Seen facing south like the
 * home card: it rises on the left and sets on the right.
 */
import { moonIcon, SKY_COLORS, SUN_GOLD, sunIcon } from '../art/sky';
import { weatherOver, wordsClip, type Rect, type WxKind, type WxTone } from '../art/weatherOver';
import type { SkyState } from '../domain/sky';

export const NAVY = '#1D3A66';
export const NAVY_GROUND = '#0F2546';
export const HORIZON = '#F4E3B0';
export const PW_GOLD = '#E8C97A';

/** Room under the horizon for the «شروق» and «غروب» labels, as a share of the drawing's height. */
export const GROUND_SHARE = 0.2;
/** …and never less than a 9-dp label needs, its letters whole under the line (21 Dec). */
export const GROUND_MIN = 15;

export interface ArcGeometry {
  readonly width: number;
  readonly height: number;
  /** Y of the horizon. */
  readonly base: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
}

/** `ground`: the band under the horizon, when the words need more than the usual share. */
export function arcGeometry(width: number, height: number, ground?: number): ArcGeometry {
  const base = height - Math.max(ground ?? 0, GROUND_MIN, Math.round(height * GROUND_SHARE));
  const r = Math.max(6, Math.round(height * 0.12));
  return { width, height, base, left: r + 2, right: width - r - 2, top: r + 2 };
}

/** A point on the arch at progress p (0 rise, 1 set). */
export function arcPoint(g: ArcGeometry, p: number): { x: number; y: number } {
  const q = Math.max(0, Math.min(1, p));
  const cx = (g.left + g.right) / 2;
  const rx = (g.right - g.left) / 2;
  const ry = g.base - g.top;
  const a = Math.PI * (1 - q);
  return { x: cx + rx * Math.cos(a), y: g.base - ry * Math.sin(a) };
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
}

export function prayerArcSvg(sky: Pick<SkyState, 'sun' | 'moon'>, width: number, height: number, ink: ArcInk = NAVY_INK, wx: WxKind = 'clear', words: ArcWords = {}): string {
  const g = arcGeometry(width, height, words.ground);
  const avoid = words.avoid ?? [];
  const body = sky.sun ?? sky.moon;
  const lit = sky.sun ? SUN_GOLD : SKY_COLORS.moon;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  if (!sky.sun) for (const [x, y, r] of STARS) s += `<circle cx="${(x * width).toFixed(1)}" cy="${(y * g.base).toFixed(1)}" r="${r}" fill="${ink.line}" opacity="0.5"/>`;
  // The ground: a soft band under the horizon, and the horizon itself, a clear line.
  s += `<rect x="0" y="${g.base}" width="${width}" height="${height - g.base}" rx="4" fill="${ink.ground}"${ink === NAVY_INK ? ' opacity="0.6"' : ''}/>`;
  s += `<path d="${arcPath(g, 0, 1)}" stroke="${ink.line}" stroke-opacity="0.3" stroke-width="1.3" stroke-dasharray="3 4" fill="none"/>`;
  if (body) s += `<path d="${arcPath(g, 0, body.progress)}" stroke="${lit}" stroke-width="2.2" stroke-linecap="round" fill="none"/>`;
  s += `<rect x="1" y="${g.base - 0.8}" width="${width - 2}" height="1.6" fill="${ink.horizon}" opacity="0.85"/>`;
  const r = discRadius(height);
  // The sun or the moon and its weather sink behind the horizon and pass behind no word: they are
  // drawn clipped to the sky above the line, less the words' boxes (21 Dec 00:20).
  const fit = { box: { w: width, h: g.base }, avoid, tone: words.tone ?? 'white', tuck: true };
  const clip = wordsClip('wd', width, g.base, avoid);
  const at = (p: number, rr: number) => {
    const q = arcPoint(g, p);
    return `<!--disc ${[q.x - rr, q.y - rr, 2 * rr, 2 * rr].map((v) => v.toFixed(2)).join(',')}-->`;
  };
  if (sky.sun) {
    const p = arcPoint(g, sky.sun.progress);
    s += `<defs>${clip.def}</defs>${clip.open}${at(sky.sun.progress, r)}${sunIcon(p.x, p.y, r)}${weatherOver(wx, p.x, p.y, r, fit)}</g>`;
  } else if (sky.moon) {
    const p = arcPoint(g, sky.moon.progress);
    s += `<defs>${clip.def}</defs>${clip.open}${at(sky.moon.progress, r + 1)}${moonIcon(p.x, p.y, r + 1, sky.moon.fraction, sky.moon.waxing)}${weatherOver(wx, p.x, p.y, r + 1, fit)}</g>`;
  }
  return `${s}</svg>`;
}
