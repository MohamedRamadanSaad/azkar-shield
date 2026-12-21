/**
 * The weather drawn over the sun or the moon on the widgets' arcs (Mohamed, 20 Dec 23:19; the drawings
 * of «الشمس والقمر حسب الطقس», /home/claude/board-widget-themes/make.py wx_icon): the same condition
 * as the temperature text. A home-screen widget is a still picture, so the rain falls as slanted drops
 * and does not move.
 *
 * In proportion to the disc, and clear of the words (Mohamed, 21 Dec 00:20): every part is sized from
 * the disc's radius (the cloud about 1.7 discs wide, the drops, flakes and bars in step), and sits on
 * the disc like a weather icon, the cloud over its lower part. Where that would touch a word of the
 * widget (the temperature, «شروق» and «غروب», the next prayer and its countdown) or leave the
 * drawing, it shrinks, moves to the disc's free side or under it; and where none of that fits, only
 * a small cloud sits on the disc itself.
 */
import type { WeatherKind } from '../domain/weather';
import { mixColour } from './skyIcon';

/**
 * What the widgets draw on the sun or the moon: the app's own kinds (board «weathericons», 21 Dec),
 * so the arc and the small picture beside the place always agree; `clear` a bright sun with its rays,
 * `dim` a sun that is up but not bright (a plain disc), `mostlyDim` the same with its small cloud.
 */
export type WxKind = 'clear' | 'dim' | 'mostly' | 'mostlyDim' | 'partly' | 'cloud' | 'dark' | 'fog' | 'drizzle' | 'rain' | 'showers' | 'snow' | 'storm' | 'dust';
export const WX_KINDS: readonly WxKind[] = ['clear', 'dim', 'mostly', 'mostlyDim', 'partly', 'cloud', 'dark', 'fog', 'drizzle', 'rain', 'showers', 'snow', 'storm', 'dust'];

/** The app's weather kind (and a sun that is not bright) as the widgets draw it (no reading: clear). */
export function wxOf(kind: WeatherKind | undefined, dim = false): WxKind {
  switch (kind) {
    case undefined:
    case 'sun':
    case 'moon':
      return dim && kind ? 'dim' : 'clear';
    case 'mostly':
      return dim ? 'mostlyDim' : 'mostly';
    default:
      return kind;
  }
}

/** The other way (for the tests and the previews): the app's kind and whether the sun is not bright. */
export function kindOfWx(wx: WxKind): { kind: WeatherKind; dim: boolean } {
  if (wx === 'clear' || wx === 'dim') return { kind: 'sun', dim: wx === 'dim' };
  if (wx === 'mostlyDim') return { kind: 'mostly', dim: true };
  return { kind: wx, dim: false };
}

/** The sun's rays only when it is bright: clear, or a few small clouds (Mohamed: «لما تكون الشمس الساطعة يظهر فيها الشرط»). */
export const wxRays = (kind: WxKind) => kind === 'clear' || kind === 'mostly';
/** Behind a cloud that covers the sky the disc stays, faint, so its place on the arc (the time of day) still shows. */
export const wxFaint = (kind: WxKind) => kind === 'cloud' || kind === 'dark' || kind === 'fog' || kind === 'drizzle' || kind === 'rain' || kind === 'snow' || kind === 'storm';
/** How grey the cloud is, 0 white … 1 dark (the same as the small picture, art/skyIcon). */
const DARKNESS: Partial<Record<WxKind, number>> = { cloud: 0.2, dark: 0.75, drizzle: 0.5, rain: 0.8, showers: 0.6, snow: 0.35, storm: 1 };

/** A box in the drawing's own units. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * The colours, from the widget's look: white clouds on the coloured looks (and on «سماوي»), muted on
 * the dark «الأساسي», and inked ones on the light «الأساسي», where white would not show.
 */
export type WxTone = 'white' | 'muted' | 'light';

/** The tone for a widget look (its id) or, without one, its theme. */
export function wxToneOf(lookId: string | undefined, theme: 'dark' | 'light' | undefined): WxTone {
  if (lookId === 'base-light' || (!lookId && theme === 'light')) return 'light';
  if (lookId === 'base-dark' || !lookId) return 'muted';
  return 'white';
}

const INKS: Record<WxTone, { clouds: readonly [string, string, string]; edge: string | null; drop: string; bolt: string; fog: string; dust: string; snow: string; shadow: number }> = {
  white: { clouds: ['#F4F7FB', '#CBD2DC', '#8E98A8'], edge: null, drop: '#8FD0FF', bolt: '#FFD23F', fog: '#E6EBF2', dust: '#EBCB93', snow: '#FFFFFF', shadow: 0.16 },
  muted: { clouds: ['#C9CED8', '#A9B1BF', '#7D8797'], edge: null, drop: '#7CC4FF', bolt: '#F6D27A', fog: '#AEB6C4', dust: '#D8B57E', snow: '#E8EDF7', shadow: 0.22 },
  light: { clouds: ['#FFFFFF', '#C3CAD5', '#6F7989'], edge: '#BCC3CF', drop: '#3B8ED8', bolt: '#E0A800', fog: '#9AA3B2', dust: '#C99A52', snow: '#8E98A8', shadow: 0 },
};
/** The cloud's colour for a kind on a tone: white, greyer as it gets heavier. */
const cloudInk = (tone: WxTone, kind: WxKind) => {
  const [a, b, c] = INKS[tone].clouds;
  const t = DARKNESS[kind] ?? 0;
  return t < 0.5 ? mixColour(a, b, t * 2) : mixColour(b, c, (t - 0.5) * 2);
};

/** Where the drawing may go: its box, and the words to keep clear of. */
export interface WxFit {
  readonly box: { readonly w: number; readonly h: number };
  readonly avoid?: readonly Rect[];
  readonly tone?: WxTone;
  /**
   * The caller draws the disc and this drawing clipped out of the words (`wordsClip`), so where no
   * place is clear, a small cloud still goes on the disc's upper part, its covered bits cut away.
   */
  readonly tuck?: boolean;
}

/** Over the disc's lower part towards the right or the left, level with it beside it, or under it. */
export type WxSide = 'right' | 'left' | 'besideRight' | 'besideLeft' | 'under';
export interface WxPlacement {
  /**
   * «full» the whole drawing; «badge» only a small cloud on the disc; «tucked» that small cloud where
   * it touches a word, drawn clipped out of it (`WxFit.tuck`); «none» nothing (clear weather, or no
   * room and no clip: a cloud behind the letters would only hide them).
   */
  readonly mode: 'full' | 'badge' | 'tucked' | 'none';
  readonly side: WxSide;
  /** Size of the drawing as a share of its full size (1 … FLOOR). */
  readonly scale: number;
  /** How far up the disc's side a level cloud sits, in disc radii (0 level). */
  readonly lift?: number;
  /** Everything the drawing covers. */
  readonly rect: Rect;
}

/** The cloud's width at full size, in disc radii (about 1.7 discs). */
export const CLOUD_W = 3.4;
/** The smallest the drawing gets before it gives way to the badge. */
export const FLOOR = 0.65;
const SCALES = [1, 0.9, 0.8, 0.72, FLOOR];
const LIFTS = [0, 0.4, 0.8];
/** Room kept between the drawing and a word. */
const GAP = 1.5;

type Prim = { svg: string; x0: number; y0: number; x1: number; y1: number };
const n = (v: number) => (Math.round(v * 100) / 100).toString();

/** A cloud `w` wide whose box starts at (x, y): a rounded base and two bumps; returns its parts. */
function cloud(x: number, y: number, w: number, fill: string, edge: string | null, shadow: number): Prim[] {
  const parts = (dx: number, dy: number, f: string, extra = '') =>
    `<rect x="${n(x + dx)}" y="${n(y + dy + 0.36 * w)}" width="${n(w)}" height="${n(0.28 * w)}" rx="${n(0.14 * w)}" fill="${f}"${extra}/>` +
    `<circle cx="${n(x + dx + 0.3 * w)}" cy="${n(y + dy + 0.36 * w)}" r="${n(0.2 * w)}" fill="${f}"${extra}/>` +
    `<circle cx="${n(x + dx + 0.6 * w)}" cy="${n(y + dy + 0.27 * w)}" r="${n(0.27 * w)}" fill="${f}"${extra}/>`;
  const out: Prim[] = [];
  // A soft shadow just under it, so it lifts off the disc without a hard line.
  if (shadow > 0) out.push({ svg: `<g opacity="${shadow}">${parts(0, 0.05 * w, '#000000')}</g>`, x0: x, y0: y + 0.05 * w, x1: x + w, y1: y + 0.69 * w });
  // On the light card a thin edge, drawn under the fill, so the white cloud shows on the cream.
  if (edge) {
    const sw = Math.max(0.6, 0.025 * w);
    out.push({ svg: parts(0, 0, edge, ` stroke="${edge}" stroke-width="${n(sw * 2)}"`), x0: x - sw, y0: y - sw, x1: x + w + sw, y1: y + 0.64 * w + sw });
  }
  out.push({ svg: parts(0, 0, fill), x0: x, y0: y, x1: x + w, y1: y + 0.64 * w });
  return out;
}

function line(x1: number, y1: number, x2: number, y2: number, stroke: string, sw: number): Prim {
  return {
    svg: `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${stroke}" stroke-width="${n(sw)}" stroke-linecap="round"/>`,
    x0: Math.min(x1, x2) - sw / 2,
    y0: Math.min(y1, y2) - sw / 2,
    x1: Math.max(x1, x2) + sw / 2,
    y1: Math.max(y1, y2) + sw / 2,
  };
}

/** The drawing's parts for one kind, side and scale, around a disc of radius r at (cx, cy). */
function build(kind: WxKind, cx: number, cy: number, r: number, side: WxSide, s: number, tone: WxTone, badge = false, lift = 0): Prim[] {
  const ink = INKS[tone];
  const out: Prim[] = [];
  if (badge) {
    // Only a small cloud on the disc's lower part (bars for fog and dust), inside the disc's own glow.
    if (kind === 'fog' || kind === 'dust') {
      const sw = Math.max(1, 0.26 * r);
      const c = kind === 'fog' ? ink.fog : ink.dust;
      out.push(line(cx - 0.85 * r, cy + 0.35 * r, cx + 0.85 * r, cy + 0.35 * r, c, sw), line(cx - 0.6 * r, cy + 0.85 * r, cx + 0.95 * r, cy + 0.85 * r, c, sw));
    } else {
      // On the disc's lower part, its lower left, or its upper left: whichever is clear of the words.
      const [bx, by] = side === 'left' ? [cx - 1.15 * r, cy + 0.1 * r] : side === 'besideLeft' ? [cx - 1.0 * r, cy - 0.75 * r] : side === 'besideRight' ? [cx - 0.75 * r, cy - 0.75 * r] : [cx - 0.6 * r, cy + 0.1 * r];
      out.push(...cloud(bx, by, 1.75 * r, cloudInk(tone, kind), ink.edge, 0));
    }
    return out;
  }
  if (kind === 'fog' || kind === 'dust') {
    // Three bars (fog) or waves (dust) across the disc's lower half, as wide as the cloud would be.
    const w = 3.0 * r * s;
    const x0 = side === 'under' ? cx - w / 2 : side === 'right' || side === 'besideRight' ? cx - 0.9 * r : cx + 0.9 * r - w;
    const sw = Math.max(1, 0.28 * r * s);
    const ys = [0.25, 0.75, 1.25].map((k) => cy + (k - lift) * r * Math.max(s, 0.85));
    const widths = [1, 0.78, 0.9];
    ys.forEach((y, i) => {
      const ww = w * widths[i];
      const xa = side === 'left' || side === 'besideLeft' ? x0 + (w - ww) : x0 + (i === 1 ? w * 0.12 : 0);
      if (kind === 'fog') out.push(line(xa, y, xa + ww, y, ink.fog, sw));
      else {
        const a = 0.18 * r * s;
        const q = ww / 4;
        out.push({
          svg: `<path d="M${n(xa)} ${n(y)}q${n(q / 2)} ${n(-2 * a)} ${n(q)} 0t${n(q)} 0t${n(q)} 0t${n(q)} 0" fill="none" stroke="${ink.dust}" stroke-width="${n(sw)}" stroke-linecap="round"/>`,
          x0: xa - sw / 2,
          y0: y - a - sw / 2,
          x1: xa + ww + sw / 2,
          y1: y + a + sw / 2,
        });
      }
    });
    return out;
  }
  // The cloud over the disc's lower part: towards its free side, or under it.
  // A few clouds: a smaller one.
  const w = CLOUD_W * r * s * (kind === 'mostly' || kind === 'mostlyDim' ? 0.62 : 1);
  // Beside: level with the disc, covering its edge (for a low, flat arc where there is no room under it).
  const x =
    side === 'right' ? cx - 0.95 * r : side === 'left' ? cx + 0.95 * r - w : side === 'besideRight' ? cx + 0.35 * r : side === 'besideLeft' ? cx - 0.35 * r - w : cx - w / 2;
  const y = side === 'under' ? cy + 0.05 * r : side === 'besideRight' || side === 'besideLeft' ? cy - 0.32 * w + (0.2 - lift) * r : cy - 0.25 * r;
  out.push(...cloud(x, y, w, cloudInk(tone, kind), ink.edge, ink.shadow));
  const bottom = y + 0.64 * w;
  const sw = Math.max(1, 0.3 * r * s);
  const len = 0.75 * r * s;
  if (kind === 'rain') for (const k of [0.3, 0.52, 0.74]) out.push(line(x + k * w, bottom + 0.2 * r * s, x + k * w - 0.28 * r * s, bottom + 0.2 * r * s + len, ink.drop, sw));
  // Showers: two drops; drizzle: three short fine ones.
  if (kind === 'showers') for (const k of [0.38, 0.66]) out.push(line(x + k * w, bottom + 0.2 * r * s, x + k * w - 0.28 * r * s, bottom + 0.2 * r * s + len, ink.drop, sw));
  if (kind === 'drizzle') for (const [k, d] of [[0.3, 0], [0.52, 0.3], [0.74, 0]]) out.push(line(x + k * w, bottom + (0.2 + d) * r * s, x + k * w - 0.12 * r * s, bottom + (0.2 + d) * r * s + 0.4 * r * s, ink.drop, Math.max(0.8, 0.22 * r * s)));
  if (kind === 'storm') {
    const bx = x + 0.52 * w;
    const by = bottom - 0.05 * r * s;
    const u = r * s;
    const pts = [
      [bx + 0.15 * u, by],
      [bx - 0.35 * u, by + 0.6 * u],
      [bx - 0.02 * u, by + 0.6 * u],
      [bx - 0.22 * u, by + 1.05 * u],
      [bx + 0.38 * u, by + 0.38 * u],
      [bx + 0.06 * u, by + 0.38 * u],
      [bx + 0.3 * u, by],
    ];
    out.push({ svg: `<path d="M${pts.map(([a, b]) => `${n(a)} ${n(b)}`).join('L')}Z" fill="${ink.bolt}"/>`, x0: bx - 0.35 * u, y0: by, x1: bx + 0.38 * u, y1: by + 1.05 * u });
    for (const k of [0.26, 0.8]) out.push(line(x + k * w, bottom + 0.2 * u, x + k * w - 0.25 * u, bottom + 0.2 * u + 0.65 * u, ink.drop, sw));
  }
  if (kind === 'snow') {
    const fr = Math.max(0.8, 0.17 * r * s);
    [
      [0.3, 0.35],
      [0.52, 0.7],
      [0.74, 0.35],
    ].forEach(([k, dy]) => {
      const fx = x + k * w;
      const fy = bottom + dy * r * s + fr;
      out.push({ svg: `<circle cx="${n(fx)}" cy="${n(fy)}" r="${n(fr)}" fill="${ink.snow}"/>`, x0: fx - fr, y0: fy - fr, x1: fx + fr, y1: fy + fr });
    });
  }
  return out;
}

function boundsOf(parts: Prim[]): Rect {
  const x0 = Math.min(...parts.map((p) => p.x0));
  const y0 = Math.min(...parts.map((p) => p.y0));
  return { x: x0, y: y0, w: Math.max(...parts.map((p) => p.x1)) - x0, h: Math.max(...parts.map((p) => p.y1)) - y0 };
}

export function overlaps(a: Rect, b: Rect, gap = 0): boolean {
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
}
const inside = (a: Rect, box: { w: number; h: number }) => a.x >= -0.5 && a.y >= -0.5 && a.x + a.w <= box.w + 0.5 && a.y + a.h <= box.h + 0.5;

/** Where the drawing goes for a disc of radius r at (cx, cy) in `fit`'s box, away from its words. */
export function placeWeather(kind: WxKind, cx: number, cy: number, r: number, fit?: WxFit): WxPlacement {
  const tone = fit?.tone ?? 'white';
  if (kind === 'clear' || kind === 'dim') return { mode: 'none', side: 'under', scale: 0, rect: { x: cx, y: cy, w: 0, h: 0 } };
  const box = fit?.box ?? { w: Infinity, h: Infinity };
  const avoid = fit?.avoid ?? [];
  // Towards the middle of the arc first, where the sky is open; then the other side; then level
  // with the disc (a flat arc has little room under it); then under it.
  const right = cx < box.w / 2;
  const sides: WxSide[] = right ? ['right', 'left', 'besideRight', 'besideLeft', 'under'] : ['left', 'right', 'besideLeft', 'besideRight', 'under'];
  const clear = (rect: Rect) => inside(rect, box) && !avoid.some((a) => overlaps(rect, a, GAP));
  for (const s of SCALES)
    for (const side of sides)
      // Level with the disc, it may also sit a little higher, up its side, when the words are below.
      for (const lift of side === 'besideRight' || side === 'besideLeft' ? LIFTS : [0]) {
        const rect = boundsOf(build(kind, cx, cy, r, side, s, tone, false, lift));
        if (clear(rect)) return { mode: 'full', side, scale: s, lift, rect };
      }
  for (const side of ['under', 'left', 'besideLeft', 'besideRight'] as const) {
    const badge = boundsOf(build(kind, cx, cy, r, side, 1, tone, true));
    if (clear(badge)) return { mode: 'badge', side, scale: 1, rect: badge };
  }
  if (fit?.tuck) return { mode: 'tucked', side: 'besideLeft', scale: 1, rect: boundsOf(build(kind, cx, cy, r, 'besideLeft', 1, tone, true)) };
  return { mode: 'none', side: 'under', scale: 0, rect: { x: cx, y: cy, w: 0, h: 0 } };
}

/**
 * The drawing over a sun or moon of radius `r` centred at (cx, cy), placed by `placeWeather`. A
 * comment at its start records the placement and the words it kept clear of (for the tests).
 */
export function weatherOver(kind: WxKind, cx: number, cy: number, r: number, fit?: WxFit): string {
  if (kind === 'clear' || kind === 'dim') return '';
  const tone = fit?.tone ?? 'white';
  const p = placeWeather(kind, cx, cy, r, fit);
  const parts = p.mode === 'none' ? [] : build(kind, cx, cy, r, p.side, p.scale, tone, p.mode === 'badge' || p.mode === 'tucked', p.lift ?? 0);
  const rect = (a: Rect) => [a.x, a.y, a.w, a.h].map(n).join(',');
  const note = `<!--wx ${p.mode} ${p.side} ${n(p.scale)} disc=${[cx - r, cy - r, 2 * r, 2 * r].map(n).join(',')} rect=${rect(p.rect)} avoid=${(fit?.avoid ?? []).map(rect).join(';')}-->`;
  return note + parts.map((q) => q.svg).join('');
}

/**
 * A clip for the sun or the moon and its weather: the drawing above `bottom` (the horizon), less the
 * words' boxes (and a little room round them), so neither is ever drawn over a letter. Boxes that
 * overlap are cut apart first: with the even-odd rule two overlapping holes would fill each other back.
 * Returns the <clipPath> (for <defs>) and the group's opening tag; `rects` is recorded for the tests.
 */
export function wordsClip(id: string, width: number, bottom: number, words: readonly Rect[], gap = 1): { def: string; open: string; rects: Rect[] } {
  const padded = words.map((r) => ({ x: r.x - gap, y: r.y - gap, w: r.w + 2 * gap, h: r.h + 2 * gap }));
  // Each box less the ones before it (up to four pieces each), so no two holes overlap.
  const minus = (b: Rect, a: Rect): Rect[] => {
    if (!overlaps(b, a)) return [b];
    const out: Rect[] = [];
    const top = Math.max(b.y, a.y);
    const bottom = Math.min(b.y + b.h, a.y + a.h);
    if (a.y > b.y) out.push({ x: b.x, y: b.y, w: b.w, h: a.y - b.y });
    if (a.y + a.h < b.y + b.h) out.push({ x: b.x, y: a.y + a.h, w: b.w, h: b.y + b.h - a.y - a.h });
    if (a.x > b.x) out.push({ x: b.x, y: top, w: a.x - b.x, h: bottom - top });
    if (a.x + a.w < b.x + b.w) out.push({ x: a.x + a.w, y: top, w: b.x + b.w - a.x - a.w, h: bottom - top });
    return out.filter((r) => r.w > 0.01 && r.h > 0.01);
  };
  const holes: Rect[] = [];
  for (const r of padded) holes.push(...holes.reduce<Rect[]>((pieces, h) => pieces.flatMap((p) => minus(p, h)), [r]));
  const d = `M0 0H${n(width)}V${n(bottom)}H0Z` + holes.map((h) => `M${n(h.x)} ${n(h.y)}h${n(h.w)}v${n(h.h)}h${n(-h.w)}Z`).join('');
  // The id carries the clip's shape, so pictures side by side on one page (the sheets) never borrow another's.
  let hash = 0;
  for (let i = 0; i < d.length; i += 1) hash = (hash * 31 + d.charCodeAt(i)) >>> 0;
  id = `${id}${hash.toString(36)}`;
  return { def: `<clipPath id="${id}"><path clip-rule="evenodd" d="${d}"/></clipPath>`, open: `<g clip-path="url(#${id})"><!--clip bottom=${n(bottom)} holes=${holes.map((h) => [h.x, h.y, h.w, h.h].map(n).join(',')).join(';')}-->`, rects: holes };
}
