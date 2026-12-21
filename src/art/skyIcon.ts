/**
 * The sky as a small picture (Mohamed, 21 Dec, board «weathericons», design أ: soft solid shapes):
 * a bright sun with its rays; a sun that is not bright, a plain disc without rays, partly behind a
 * small white cloud about 1.7 times as wide as the disc; a white-grey overcast; a dark one; fog,
 * drizzle, rain, showers, snow and thunder; and at night the moon, with two small stars in place
 * of the rays.
 *
 * One drawing for the whole app and the widgets: it is described by a few numbers (`SkyParams`),
 * so the app can move between two skies smoothly (the rays drawing back into the disc, the cloud
 * drifting in and growing, then darkening, then the drops), and the widgets, which are still
 * pictures, draw the same numbers as an SVG string. The picture is drawn in a 48-unit box; it fills
 * `VIEW` (5…43), its usual view box.
 */
import type { MoonPhase } from '../domain/sky';
import type { WeatherKind } from '../domain/weather';
import { MOON_INK, moonNodes } from './moon';

/** How much of each part is drawn, 0 … 1 (the cloud up to 1.4, when it covers the whole sky). */
export interface SkyParams {
  /** The sun or the moon (0 hidden behind the cloud). */
  readonly sun: number;
  /** Its rays (the moon's stars): only when it is bright. */
  readonly rays: number;
  /** The front cloud: 0.55 small, 1 beside the sun, 1.4 over the whole picture. */
  readonly cloud: number;
  /** A second cloud behind it. */
  readonly cloud2: number;
  /** How grey the clouds are: 0 white, 1 dark. */
  readonly dark: number;
  readonly fog: number;
  readonly drizzle: number;
  readonly rain: number;
  readonly snow: number;
  readonly bolt: number;
  readonly dust: number;
}

export const NO_SKY: SkyParams = { sun: 0, rays: 0, cloud: 0, cloud2: 0, dark: 0, fog: 0, drizzle: 0, rain: 0, snow: 0, bolt: 0, dust: 0 };
const P = (p: Partial<SkyParams>): SkyParams => ({ ...NO_SKY, ...p });

/** Each kind as numbers (the board's table). */
export const KIND_PARAMS: Record<WeatherKind, SkyParams> = {
  sun: P({ sun: 1, rays: 1 }),
  moon: P({ sun: 1, rays: 1 }),
  mostly: P({ sun: 1, rays: 1, cloud: 0.55 }),
  partly: P({ sun: 1, cloud: 1 }),
  cloud: P({ cloud: 1.4, cloud2: 0.55, dark: 0.2 }),
  dark: P({ cloud: 1.4, cloud2: 1, dark: 0.75 }),
  fog: P({ cloud: 1.15, dark: 0.25, fog: 1 }),
  drizzle: P({ cloud: 1.3, cloud2: 0.4, dark: 0.5, drizzle: 1 }),
  rain: P({ cloud: 1.3, cloud2: 0.9, dark: 0.8, rain: 1 }),
  showers: P({ sun: 1, cloud: 1.1, dark: 0.6, rain: 0.8 }),
  snow: P({ cloud: 1.3, cloud2: 0.4, dark: 0.35, snow: 1 }),
  storm: P({ cloud: 1.35, cloud2: 1, dark: 1, bolt: 1, rain: 0.6 }),
  dust: P({ sun: 1, dust: 1 }),
};

/** The numbers for a kind; `dim`: the sun is up but not bright (a plain disc, no rays). */
export function skyParams(kind: WeatherKind, dim = false): SkyParams {
  const p = KIND_PARAMS[kind];
  return dim ? { ...p, rays: 0 } : p;
}

/** The parts in the order they change on the way to a cloudier sky (reversed on the way back). */
export const PARAM_ORDER: readonly (keyof SkyParams)[] = ['rays', 'sun', 'cloud', 'cloud2', 'dark', 'fog', 'dust', 'drizzle', 'snow', 'rain', 'bolt'];

/** How cloudy a sky is, for the order of a change (clear 0 … thunder). */
export const SEVERITY: Record<WeatherKind, number> = { sun: 0, moon: 0, dust: 1, mostly: 2, partly: 3, showers: 4, cloud: 5, fog: 6, dark: 7, drizzle: 8, snow: 9, rain: 10, storm: 11 };

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeInOut = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));

/**
 * The sky `x` (0 … 1) of the way from `a` to `b`: each part has its own window, one after another, so
 * the rays draw back first, then the sun slips behind, the cloud comes, darkens, and last the drops
 * fall; going back to a clearer sky the same, the other way round.
 */
export function mixSky(a: SkyParams, b: SkyParams, x: number, worse: boolean): SkyParams {
  const changing = PARAM_ORDER.filter((k) => Math.abs(a[k] - b[k]) > 1e-3);
  const order = worse ? changing : [...changing].reverse();
  const out: Record<string, number> = { ...b };
  order.forEach((k, i) => {
    const s = order.length > 1 ? (i / (order.length - 1)) * 0.45 : 0;
    out[k] = a[k] + (b[k] - a[k]) * easeInOut((x - s) / 0.55);
  });
  return out as unknown as SkyParams;
}

/** A drawing as a small tree, so the app (react-native-svg) and the widgets (an SVG string) draw the same. */
export type SkyNode =
  | { readonly t: 'g'; readonly opacity?: number; readonly mask?: string; /** A path the group is clipped to. */ readonly clip?: string; readonly kids: readonly SkyNode[] }
  | { readonly t: 'circle'; readonly cx: number; readonly cy: number; readonly r: number; readonly fill: string; readonly opacity?: number; readonly stroke?: string; readonly sw?: number }
  | { readonly t: 'rect'; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly rx: number; readonly fill: string; readonly stroke?: string; readonly sw?: number }
  | { readonly t: 'path'; readonly d: string; readonly fill?: string; readonly stroke?: string; readonly sw?: number; readonly opacity?: number; readonly cap?: boolean };

export interface SkyDraw {
  readonly night?: boolean;
  /** The card under it: a light one gives the white clouds a thin grey edge, a dark one a soft shadow. */
  readonly surface?: 'dark' | 'light';
  /**
   * On an arc: the sun or the moon is drawn by the arc itself (with its true phase), always a little
   * (faint behind a full cloud), and the cloud is placed round a disc of radius 9 at (24, 24).
   */
  readonly arc?: boolean;
  /** The cloud on the disc's left instead of its right (towards the open side of an arc). */
  readonly flip?: boolean;
  /** One colour for everything (the faint picture behind a widget's content). */
  readonly mono?: string;
  /** For the cut-out of a one-colour picture. */
  readonly id?: string;
  /** At night: the moon as it is now (its lit share and the way its bright side faces, domain/sky). */
  readonly moon?: Pick<MoonPhase, 'fraction' | 'limb'>;
}

/** The view box the picture fills. */
export const VIEW = { x: 5, y: 5, size: 38 } as const;
export const SUN_GOLD_ICON = '#FDB813';
const EDGE = '#B5BECB';
const BOLT = '#FFC21F';
const CLOUDS = { dark: ['#FFFFFF', '#CFD5DE', '#8C96A6'], light: ['#FFFFFF', '#C3CAD5', '#6F7989'] } as const;

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function mixColour(a: string, b: string, t: number): string {
  const A = hex(a);
  const B = hex(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * clamp(t)).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}
const ramp = (s: readonly string[], t: number) => (clamp(t) < 0.5 ? mixColour(s[0], s[1], clamp(t) * 2) : mixColour(s[1], s[2], (clamp(t) - 0.5) * 2));
const r2 = (v: number) => Math.round(v * 100) / 100;

function cloudShapes(cx: number, by: number, w: number, fill: string, stroke?: string, sw?: number): SkyNode[] {
  const h = 0.28 * w;
  return [
    { t: 'rect', x: r2(cx - w / 2), y: r2(by - h), w: r2(w), h: r2(h), rx: r2(h / 2), fill, stroke, sw },
    { t: 'circle', cx: r2(cx - 0.2 * w), cy: r2(by - h), r: r2(0.2 * w), fill, stroke, sw },
    { t: 'circle', cx: r2(cx + 0.1 * w), cy: r2(by - 0.37 * w), r: r2(0.27 * w), fill, stroke, sw },
  ];
}

const spark = (x: number, y: number, s: number) =>
  `M${r2(x)} ${r2(y - s)}Q${r2(x)} ${r2(y)} ${r2(x + s)} ${r2(y)}Q${r2(x)} ${r2(y)} ${r2(x)} ${r2(y + s)}Q${r2(x)} ${r2(y)} ${r2(x - s)} ${r2(y)}Q${r2(x)} ${r2(y)} ${r2(x)} ${r2(y - s)}Z`;

/** Where the cloud sits round the sun's centre, in the picture's units (q: 1.2 on an arc, where the disc is 9). */
function cloudPlace(p: SkyParams, q: number) {
  const e = clamp((p.cloud - 1) / 0.4);
  const fall = Math.max(p.rain, p.drizzle, p.snow, p.bolt, p.fog * 0.6);
  return { dx: (8 - 3 * e) * q + (1 - clamp(p.cloud / 0.6)) * 6 * q, dy: (17 + e) * q - 5 * q * fall, w: Math.max(0.01, 25 * p.cloud * q), fall };
}

/** The box the cloud and what falls from it cover, round the disc's centre (arc units: the disc's radius is 9). */
export function cloudBox(p: SkyParams, flip = false): { x0: number; y0: number; x1: number; y1: number } | null {
  if (p.cloud < 0.02) return null;
  const q = 1.2;
  const { dx, dy, w, fall } = cloudPlace(p, q);
  let x0 = dx - w / 2;
  const x1 = dx + w / 2;
  let y0 = dy - 0.64 * w;
  const y1 = dy + (fall > 0 ? 11 * q : 0);
  if (p.cloud2 > 0) {
    const w2 = 20 * q * (0.7 + 0.3 * clamp(p.cloud));
    x0 = Math.min(x0, dx - 9 * q - w2 / 2);
    y0 = Math.min(y0, dy - 6 * q - 0.64 * w2);
  }
  return flip ? { x0: -x1, x1: -x0, y0, y1 } : { x0, x1, y0, y1 };
}

/** The picture as a tree (see `skySvg` for the string). */
export function skyNodes(p: SkyParams, o: SkyDraw = {}): SkyNode[] {
  const L = o.surface === 'light';
  const M = o.mono;
  const c = clamp(p.cloud);
  let sx: number;
  let sy: number;
  let r: number;
  if (o.arc) {
    sx = 24;
    sy = 24;
    r = 9;
  } else {
    sx = 24 - 5 * c;
    sy = 24 - 5 * c;
    r = 10 - 2.5 * c;
  }
  const q = o.arc ? 1.2 : 1;
  const sg = o.flip ? -1 : 1;
  const pl = cloudPlace(p, q);
  const w = pl.w;
  const cx = sx + sg * pl.dx;
  const by = sy + pl.dy;
  // As the sun goes, it slips a little behind the cloud and gets smaller (not on an arc, where its place is the time).
  if (!o.arc) {
    const hide = (1 - p.sun) * c;
    sx += (cx - sx) * 0.45 * hide;
    sy += (by - 0.3 * w - sy) * 0.45 * hide;
    r *= 1 - 0.25 * hide;
  }
  const shades = L ? CLOUDS.light : CLOUDS.dark;
  const front = M ?? ramp(shades, p.dark);
  const back = M ?? mixColour(ramp(shades, Math.min(1, p.dark + 0.15)), '#5F6878', 0.15);
  const drop = M ?? (L ? '#2F86D6' : '#6CB8FF');
  const snow = M ?? (L ? '#97A3B6' : '#FFFFFF');
  const fog = M ?? (L ? '#9AA4B4' : '#D5DBE4');
  const out: SkyNode[] = [];
  const cloud = (x: number, b: number, ww: number, fill: string, op: number): SkyNode | null => {
    if (op <= 0.003 || ww < 0.2) return null;
    const kids: SkyNode[] = [];
    if (!M) {
      if (L) kids.push(...cloudShapes(x, b, ww, EDGE, EDGE, 2.6 * q));
      else kids.push({ t: 'g', opacity: 0.16, kids: cloudShapes(x, b + 0.05 * ww, ww, '#000000') });
    }
    kids.push(...cloudShapes(x, b, ww, fill));
    return { t: 'g', opacity: r2(op), kids };
  };
  // A one-colour picture: the sun and the back cloud are cut a little round the front cloud, so the shapes read apart.
  const cut = M && p.cloud > 0.02 ? `${o.id ?? 'sky'}c` : undefined;
  // The sun or the moon (on an arc the arc draws it).
  if (!o.arc && p.sun > 0.003) {
    const kids: SkyNode[] = [];
    const lit = clamp(p.rays * 1.6);
    if (!o.night) {
      const gold = M ?? SUN_GOLD_ICON;
      if (p.rays > 0.003) {
        let d = '';
        for (let i = 0; i < 8; i += 1) {
          const a = (i * Math.PI) / 4;
          const a1 = r * 1.28;
          const a2 = a1 + r * 0.47 * p.rays;
          d += `M${r2(sx + a1 * Math.cos(a))} ${r2(sy + a1 * Math.sin(a))}L${r2(sx + a2 * Math.cos(a))} ${r2(sy + a2 * Math.sin(a))}`;
        }
        kids.push({ t: 'path', d, stroke: gold, sw: r2(r * 0.24), cap: true, opacity: r2(lit) });
      }
      kids.push({ t: 'circle', cx: r2(sx), cy: r2(sy), r: r2(r), fill: gold });
    } else {
      // The moon as it is tonight (board «azkartimesarc»), and two small stars on its dark side.
      const star = M ?? MOON_INK[L ? 'light' : 'dark'].lit;
      const away = (((o.moon?.limb ?? 0) + 180) * Math.PI) / 180;
      const at = (da: number, k: number) => ({ x: sx + Math.cos(away + da) * r * k, y: sy + Math.sin(away + da) * r * k });
      const s1 = at(-0.5, 1.55);
      const s2 = at(0.6, 1.6);
      if (p.rays > 0.003) kids.push({ t: 'path', d: spark(s1.x, s1.y, r * 0.3 * p.rays) + spark(s2.x, s2.y, r * 0.2 * p.rays), fill: star, opacity: r2(lit) });
      kids.push(...moonNodes(sx, sy, r, o.moon, { surface: L ? 'light' : 'dark', mono: M }));
    }
    out.push({ t: 'g', opacity: r2(p.sun), mask: cut, kids });
  }
  const back2 = cloud(cx - sg * 9 * q, by - 6 * q, 20 * q * (0.7 + 0.3 * c), back, p.cloud2 * clamp(p.cloud / 0.5));
  if (back2) out.push(cut ? { t: 'g', mask: cut, kids: [back2] } : back2);
  const front1 = cloud(cx, by, w, front, clamp(p.cloud / 0.35));
  if (front1) out.push(front1);
  // What falls from it.
  const xs = [0.3, 0.52, 0.74].map((k) => cx - w / 2 + k * w);
  const y0 = by + 2.2 * q;
  if (p.rain > 0.003)
    xs.forEach((x, i) => {
      const op = p.rain * (i === 1 ? 1 - p.bolt : 1);
      const dy = 0.9 * q;
      if (op > 0.01) out.push({ t: 'path', d: `M${r2(x)} ${r2(y0 + dy)}L${r2(x - 1.6 * q)} ${r2(y0 + dy + 5 * q)}`, stroke: drop, sw: r2(2.3 * q), cap: true, opacity: r2(op) });
    });
  if (p.drizzle > 0.003)
    xs.forEach((x, i) => {
      const yy = y0 + (i % 2 ? 2.5 : 0) * q + 0.9 * q;
      out.push({ t: 'path', d: `M${r2(x)} ${r2(yy)}L${r2(x - 0.7 * q)} ${r2(yy + 2.2 * q)}`, stroke: drop, sw: r2(1.9 * q), cap: true, opacity: r2(p.drizzle) });
    });
  if (p.snow > 0.003)
    xs.forEach((x, i) => {
      out.push({ t: 'circle', cx: r2(x), cy: r2(y0 + (2.7 + (i === 1 ? 2.6 : 0)) * q), r: r2(1.75 * q), fill: snow, stroke: L && !M ? EDGE : undefined, sw: L && !M ? 0.6 : undefined, opacity: r2(p.snow) });
    });
  if (p.fog > 0.003)
    out.push({ t: 'path', d: `M${r2(cx - 0.42 * w)} ${r2(by + 2.8 * q)}H${r2(cx + 0.42 * w)}M${r2(cx - 0.28 * w)} ${r2(by + 6.2 * q)}H${r2(cx + 0.36 * w)}`, stroke: fog, sw: r2(2.4 * q), cap: true, opacity: r2(p.fog) });
  if (p.bolt > 0.003) {
    const bx = cx + 0.02 * w;
    const b0 = by - q;
    const u = 1.1 * q;
    const pts = [[1, 0], [-3, 6], [0, 6], [-2, 11], [4, 4], [1, 4], [3, 0]].map(([a, b], i) => `${i ? 'L' : 'M'}${r2(bx + a * u)} ${r2(b0 + b * u)}`).join('');
    out.push({ t: 'path', d: `${pts}Z`, fill: M ?? BOLT, opacity: r2(p.bolt) });
  }
  if (p.dust > 0.003) {
    const ink = M ?? (L ? '#C99A52' : '#E8C48A');
    // Three wavy bands across the lower half (the sun above them).
    out.push({ t: 'path', d: 'M8 31h18a4.5 4.5 0 1 0-4.5-4.5M8 37h24a4.5 4.5 0 1 1-4.5 4.5M8 42h12', stroke: ink, sw: 2.6, cap: true, opacity: r2(p.dust) });
  }
  if (cut) {
    // The mask itself: white everywhere but the front cloud and a little room round it.
    out.unshift({ t: 'g', mask: `def:${cut}`, kids: cloudShapes(cx, by, w, '#000000', '#000000', 3.2 * q) });
  }
  return out;
}

const attr = (k: string, v: string | number | undefined) => (v === undefined ? '' : ` ${k}="${v}"`);

/** The tree as SVG markup (no <svg> around it). */
export function nodesSvg(nodes: readonly SkyNode[], idBase = 'sk'): string {
  let defs = '';
  let clips = 0;
  const one = (n: SkyNode): string => {
    switch (n.t) {
      case 'g':
        if (n.mask?.startsWith('def:')) {
          const id = n.mask.slice(4);
          defs += `<mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="90" height="90"><rect x="-20" y="-20" width="90" height="90" fill="#FFFFFF"/>${n.kids.map(one).join('')}</mask>`;
          return '';
        }
        if (n.clip) {
          const id = `${idBase}k${clips}`;
          clips += 1;
          defs += `<clipPath id="${id}"><path d="${n.clip}"/></clipPath>`;
          return `<g${attr('opacity', n.opacity)} clip-path="url(#${id})">${n.kids.map(one).join('')}</g>`;
        }
        return `<g${attr('opacity', n.opacity)}${n.mask ? ` mask="url(#${n.mask})"` : ''}>${n.kids.map(one).join('')}</g>`;
      case 'circle':
        return `<circle cx="${n.cx}" cy="${n.cy}" r="${n.r}" fill="${n.fill}"${attr('stroke', n.stroke)}${attr('stroke-width', n.sw)}${attr('opacity', n.opacity)}/>`;
      case 'rect':
        return `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${n.rx}" fill="${n.fill}"${attr('stroke', n.stroke)}${attr('stroke-width', n.sw)}/>`;
      case 'path':
        return `<path d="${n.d}" fill="${n.fill ?? 'none'}"${attr('stroke', n.stroke)}${attr('stroke-width', n.sw)}${n.cap ? ' stroke-linecap="round" stroke-linejoin="round"' : ''}${attr('opacity', n.opacity)}/>`;
    }
  };
  const body = nodes.map(one).join('');
  return (defs ? `<defs>${defs}</defs>` : '') + body;
}

/** A whole picture as an SVG document, `size` dp square. */
export function skyIconSvg(p: SkyParams, o: SkyDraw, size: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${VIEW.x} ${VIEW.y} ${VIEW.size} ${VIEW.size}">${nodesSvg(skyNodes(p, o))}</svg>`;
}
