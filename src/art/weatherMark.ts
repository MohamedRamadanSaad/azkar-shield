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
import type { WeatherKind } from '../domain/weather';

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

const CLOUD = (dx: number, dy: number) => `M${n(7 + dx)} ${n(18 + dy)}h10a4 4 0 0 0 0-8 5 5 0 0 0-9.6 1.6A3.3 3.3 0 0 0 ${n(7 + dx)} ${n(18 + dy)}z`;

/** The weather kind as one-colour shapes in a 24 × 24 box (the same drawings as the home card's chip, art/weather). */
export function markGlyph(kind: WeatherKind, ink: string, id: string): { defs: string; body: string } {
  const fill = (d: string) => `<path d="${d}" fill="${ink}"/>`;
  const stroke = (d: string, w = 2) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const rays = (cx: number, cy: number, r0: number, r1: number) =>
    [0, 1, 2, 3, 4, 5, 6, 7]
      .map((i) => {
        const a = (i * Math.PI) / 4;
        return `M${n(cx + r0 * Math.cos(a))} ${n(cy + r0 * Math.sin(a))}L${n(cx + r1 * Math.cos(a))} ${n(cy + r1 * Math.sin(a))}`;
      })
      .join('');
  switch (kind) {
    case 'sun':
      return { defs: '', body: `<circle cx="12" cy="12" r="4.6" fill="${ink}"/>${stroke(rays(12, 12, 7.2, 10.2))}` };
    case 'moon':
      return { defs: '', body: fill('M14.6 2.6a9.6 9.6 0 1 0 6.8 15.9A7.7 7.7 0 1 1 14.6 2.6z') };
    case 'partly': {
      // The sun behind the cloud, cut away a little round it so the two read apart in one colour.
      const cut = `<clipPath id="${id}p"><path clip-rule="evenodd" transform="translate(13 15) scale(1.2) translate(-13 -15)" d="M-40 -40H64V64H-40Z${CLOUD(1, 2)}"/></clipPath>`;
      return { defs: cut, body: `<g clip-path="url(#${id}p)"><circle cx="8.6" cy="8.6" r="3.6" fill="${ink}"/>${stroke(rays(8.6, 8.6, 5.6, 7.8), 1.7)}</g>${fill(CLOUD(1, 2))}` };
    }
    case 'cloud':
      return { defs: '', body: fill(CLOUD(0, 1)) };
    case 'fog':
      return { defs: '', body: fill(CLOUD(0, -2)) + stroke('M4 19.5h16M6.5 22.5h11', 1.8) };
    case 'rain':
      return { defs: '', body: fill(CLOUD(0, -3.5)) + stroke('M9 17.5l-1 3.2M13 17.5l-1 3.2M17 17.5l-1 3.2') };
    case 'snow':
      return { defs: '', body: fill(CLOUD(0, -3.5)) + [[9, 18.6], [13, 21], [17, 18.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.25" fill="${ink}"/>`).join('') };
    case 'storm':
      return { defs: '', body: fill(CLOUD(0, -3.5)) + fill('M13.6 14.2l-3.4 4.7h2.7l-1.7 4.3 4.6-5.6h-2.7l1.7-3.4z') };
    case 'dust':
      return { defs: '', body: stroke('M3 9h12a3 3 0 1 0-3-3M3 14h16a3 3 0 1 1-3 3M3 19h8', 1.8) };
    default:
      return { defs: '', body: '' };
  }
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
export function weatherMarkSvg(kind: WeatherKind, W: number, H: number, r: number, rtl: boolean, ink: MarkInk, style: MarkStyle = MARK_STYLE): string {
  const key = `${kind}${style}${W}x${H}${rtl ? 'r' : 'l'}${ink.ink}`;
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  const id = `wm${hash.toString(36)}`;
  const g = markGlyph(kind, ink.ink, id);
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
