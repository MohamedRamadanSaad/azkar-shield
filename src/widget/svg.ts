/**
 * SVG strings for the home-screen widgets. Android widgets cannot run React
 * Native views, so the shield and the medallion board are drawn as SVG markup.
 * Geometry matches the in-app components (src/ui/components).
 */
import { GEM_FACETS, GEM_OUTLINE, SAPPHIRE, STAR_PATH, iconPath } from '../data/icons';
import type { IconKey, SessionKind } from '../domain/types';
import { toArabicDigits } from '../domain/arabic';

export const SHIELD_PATH =
  'M60 6 L108 22 V58 C108 92 86 116 60 128 C34 116 12 92 12 58 V22 Z';
const SHIELD_TOP = 6;
const SHIELD_BOTTOM = 128;

export const GOLD = { light: '#F6DC8C', base: '#E9C35A', deep: '#C8941E', ink: '#2E2106' } as const;

/** Y of the gold liquid surface inside the shield for a 0–100 percentage. */
export function fillLevel(percent: number): number {
  const p = Math.max(0, Math.min(100, percent));
  return SHIELD_BOTTOM - (SHIELD_BOTTOM - SHIELD_TOP) * (p / 100);
}

/** Ink for the unlit parts: white on the dark widget, near-black on the light one. */
export type SvgTone = 'dark' | 'light';
const PLAIN = { dark: '#FFFFFF', light: '#1B1F27' } as const;

/** Transparent golden shield, filled to `percent`, with the percentage inside. */
export function shieldSvg(percent: number, size = 120, tone: SvgTone = 'dark'): string {
  const p = Math.round(Math.max(0, Math.min(100, percent)));
  const y = fillLevel(p).toFixed(1);
  const ink = p >= 50 ? GOLD.ink : PLAIN[tone];
  const rim = tone === 'light' ? GOLD.deep : GOLD.base;
  const h = Math.round((size * 134) / 120);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${h}" viewBox="0 0 120 134">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="${GOLD.light}"/><stop offset="1" stop-color="${GOLD.deep}"/></linearGradient>` +
    `<clipPath id="c"><path d="${SHIELD_PATH}"/></clipPath></defs>` +
    `<path d="${SHIELD_PATH}" fill="#F6DC8C" fill-opacity="${tone === 'light' ? 0.3 : 0.12}"/>` +
    `<g clip-path="url(#c)"><rect x="0" y="${y}" width="120" height="134" fill="url(#g)" fill-opacity="0.92"/>` +
    `<rect x="0" y="${y}" width="120" height="3" fill="#FFF8DC" fill-opacity="0.85"/></g>` +
    `<path d="${SHIELD_PATH}" fill="none" stroke="${rim}" stroke-width="3.5"/>` +
    `<text x="60" y="76" text-anchor="middle" font-size="27" font-weight="700" fill="${ink}">` +
    `${toArabicDigits(p)}٪</text></svg>`
  );
}

export interface BoardCell {
  readonly icon: IconKey;
  readonly lit: boolean;
  readonly essential?: boolean;
}

/** Small sapphire drawn at the top of an essential medallion (cell units). */
function gemSvg(lit: boolean): string {
  const opacity = lit ? 1 : 0.7;
  return (
    `<g transform="translate(13 -6) scale(0.58)" opacity="${opacity}">` +
    (lit ? `<circle cx="12" cy="11" r="11" fill="${SAPPHIRE.glow}" fill-opacity="0.35"/>` : '') +
    `<path d="${GEM_OUTLINE}" fill="${SAPPHIRE.base}" stroke="${SAPPHIRE.light}" stroke-width="1"/>` +
    `<path d="${GEM_FACETS}" fill="none" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="0.8"/>` +
    `</g>`
  );
}

/** Grid of star medallions; lit ones glow gold. */
export function boardSvg(
  cells: readonly BoardCell[],
  kind: SessionKind,
  columns = 8,
  cell = 40,
  gap = 4,
  tone: SvgTone = 'dark',
): string {
  const plain = PLAIN[tone];
  const rows = Math.ceil(cells.length / columns);
  const top = 6; // room for the sapphires above the first row
  const w = columns * cell + (columns - 1) * gap;
  const h = top + rows * cell + (rows - 1) * gap;
  const parts = cells.map((c, i) => {
    const x = (i % columns) * (cell + gap);
    const y = top + Math.floor(i / columns) * (cell + gap);
    const s = cell / 40;
    const fill = c.lit ? GOLD.base : plain;
    const fillOpacity = c.lit ? 1 : tone === 'light' ? 0.05 : 0.07;
    const stroke = c.lit ? (tone === 'light' ? GOLD.deep : GOLD.light) : plain;
    const strokeOpacity = c.lit ? 1 : tone === 'light' ? 0.3 : 0.26;
    const ink = c.lit ? GOLD.ink : plain;
    const inkOpacity = c.lit ? 1 : tone === 'light' ? 0.55 : 0.5;
    return (
      `<g transform="translate(${x} ${y}) scale(${s})">` +
      `<path d="${STAR_PATH}" fill="${fill}" fill-opacity="${fillOpacity}" stroke="${stroke}" stroke-opacity="${strokeOpacity}" stroke-width="1.2"/>` +
      `<g transform="translate(10 10) scale(0.8333)"><path d="${iconPath(c.icon, kind)}" fill="none" stroke="${ink}" stroke-opacity="${inkOpacity}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>` +
      (c.essential ? gemSvg(c.lit) : '') +
      `</g>`
    );
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${parts.join('')}</svg>`;
}
