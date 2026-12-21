/**
 * «إيحاء الطقس في الخلفية» (Mohamed, 21 Dec): the weather now as a faint picture behind every widget's
 * content, like a watermark (Settings → الودجتات, «ما يظهر»). One colour, at a low opacity, drawn
 * under the words, never over them:
 *   - on the dark and coloured looks a shade darker than the card, so the white and gold words only
 *     stand out more;
 *   - on the light «الأساسي» the text's own ink, so faint that every word keeps 4.5:1 or more
 *     (__tests__/widget/weatherMark).
 * The picture is clipped to the card's rounded corners.
 */
import type { MoonPhase } from '../domain/sky';
import type { WeatherKind } from '../domain/weather';
import { nodesSvg, skyNodes, skyParams, VIEW } from './skyIcon';

/** أ: a large picture in the bottom corner where reading ends, partly off the card; ب: one picture in the middle; ج: small pictures over the whole card. */
export type MarkStyle = 'corner' | 'center' | 'tile';
export const MARK_STYLES: readonly MarkStyle[] = ['corner', 'center', 'tile'];
/** The style the widgets draw (board «bgweather», 21 Dec). */
export const MARK_STYLE: MarkStyle = 'corner';

/** The ink and its opacity for a look: a shade on the dark ones, the text's ink on the light one. */
export interface MarkInk {
  readonly ink: string;
  readonly alpha: number;
}

const ALPHA: Record<MarkStyle, { shade: number; light: number }> = {
  corner: { shade: 0.2, light: 0.055 },
  center: { shade: 0.16, light: 0.05 },
  tile: { shade: 0.13, light: 0.045 },
};

/** The light look (dark text on a pale card) takes its text's ink; every other look a black shade. */
export function markInk(light: boolean, text: string, style: MarkStyle = MARK_STYLE): MarkInk {
  return light ? { ink: text, alpha: ALPHA[style].light } : { ink: '#000000', alpha: ALPHA[style].shade };
}

const n = (v: number) => (Math.round(v * 100) / 100).toString();

/**
 * The weather kind as one-colour shapes in a 24 × 24 box: the same drawing as the home card's chip and
 * the widgets' small picture (art/skyIcon, board «weathericons»), the sun and the back cloud cut a
 * little round the front cloud so the shapes read apart in one colour.
 */
export function markGlyph(kind: WeatherKind, ink: string, id: string, night = kind === 'moon', dim = false, moon?: Pick<MoonPhase, 'fraction' | 'limb'>): { defs: string; body: string } {
  const svg = nodesSvg(skyNodes(skyParams(kind, dim), { night: night || kind === 'moon', mono: ink, id, moon }), id);
  const m = /^<defs>(.*?)<\/defs>/.exec(svg);
  const body = m ? svg.slice(m[0].length) : svg;
  return { defs: m ? m[1] : '', body: `<g transform="scale(${n(24 / VIEW.size)}) translate(${-VIEW.x} ${-VIEW.y})">${body}</g>` };
}

/** Where the pictures go on a card W × H: each a box (x, y, size) in dp. */
export function markBoxes(style: MarkStyle, W: number, H: number, rtl: boolean): { x: number; y: number; s: number }[] {
  if (style === 'center') {
    const s = Math.round(Math.min(W, H) * 0.8);
    return [{ x: (W - s) / 2, y: (H - s) / 2, s }];
  }
  if (style === 'tile') {
    const s = Math.max(18, Math.min(30, Math.round(Math.min(W, H) * 0.17)));
    const step = s * 2.3;
    const out: { x: number; y: number; s: number }[] = [];
    for (let j = 0, y = s * 0.35; y < H; j += 1, y += step * 0.75)
      for (let x = (j % 2 ? step / 2 : 0) + s * 0.35 - step / 2; x < W; x += step) out.push({ x, y, s });
    return out;
  }
  // أ: as tall as the card (never wider than 0.62 of it), its fifth off the card at the bottom corner where reading ends.
  const s = Math.round(Math.min(H * 1.0, W * 0.62));
  return [{ x: rtl ? -0.2 * s : W - 0.8 * s, y: H - 0.8 * s, s }];
}

/** The whole picture, W × H, clipped to the card's corners (radius `r`). */
export function weatherMarkSvg(kind: WeatherKind, W: number, H: number, r: number, rtl: boolean, ink: MarkInk, style: MarkStyle = MARK_STYLE, night = kind === 'moon', dim = false, moon?: Pick<MoonPhase, 'fraction' | 'limb'>): string {
  const key = `${kind}${night ? 'n' : 'd'}${dim ? 'm' : ''}${style}${W}x${H}${rtl ? 'r' : 'l'}${ink.ink}${moon ? `${moon.fraction.toFixed(2)}${moon.limb}` : ''}`;
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  const id = `wm${hash.toString(36)}`;
  const g = markGlyph(kind, ink.ink, id, night, dim, moon);
  const uses = markBoxes(style, W, H, rtl)
    .map((b) => `<g transform="translate(${n(b.x)} ${n(b.y)}) scale(${n(b.s / 24)})">${g.body}</g>`)
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<!--mark ${kind} ${style} ${ink.ink} ${ink.alpha}-->` +
    `<defs><clipPath id="${id}"><rect width="${W}" height="${H}" rx="${r}" ry="${r}"/></clipPath>${g.defs}</defs>` +
    `<g clip-path="url(#${id})"><g opacity="${ink.alpha}">${uses}</g></g></svg>`
  );
}
