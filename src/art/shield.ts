/**
 * Shield geometry shared by the app and the widgets, so every shield looks the
 * same, and the same as the app icon: an emerald shield with a thin gold rim
 * line. It lights up from the bottom like water rising, with a soft wave and a
 * gold crest on the surface, and carries the percentage in white bold (with a
 * dark halo so it reads on the lit and the unlit part alike).
 */

/** The icon's shield outline (scripts/build-icons.py), fitted to this 120 x 134 box. */
export const SHIELD_PATH =
  'M60 6 C73.9 14.3 91.3 21.3 108 22 L108 64.4 C108 96.4 88.5 116.6 60 128 C31.5 116.6 12 96.4 12 64.4 L12 22 C28.7 21.3 46.1 14.3 60 6 Z';
/** Its right half: the darker facet. */
export const SHIELD_RIGHT = 'M60 6 C73.9 14.3 91.3 21.3 108 22 L108 64.4 C108 96.4 88.5 116.6 60 128 Z';
/** The gold rim line: the outline at 0.87 about the shield's middle (60, 67). */
export const SHIELD_RIM =
  'M60 13.9 C72.1 21.2 87.2 27.2 101.8 27.9 L101.8 64.7 C101.8 92.6 84.8 110.2 60 120.1 C35.2 110.2 18.2 92.6 18.2 64.7 L18.2 27.9 C32.8 27.2 47.9 21.2 60 13.9 Z';
export const SHIELD_VIEWBOX = { width: 120, height: 134 } as const;
/** Top and bottom of the outline: the water level and the facet gradients run between them. */
export const SHIELD_TOP = 6;
export const SHIELD_BOTTOM = 128;

/** Gold of the medallions and the accents drawn beside the shield. */
export const GOLD = { light: '#F6DC8C', base: '#E9C35A', deep: '#C8941E', ink: '#2E2106' } as const;
/**
 * The icon's emerald: two facets (lighter on the left), each darker towards the
 * bottom. `glass` tints the part not reached yet, `back` is the wave behind the
 * surface, and `ink` is the dark halo of the percentage.
 */
export const EMERALD = {
  leftTop: '#20B586',
  leftBottom: '#0E7C5B',
  rightTop: '#129169',
  rightBottom: '#075640',
  edge: '#129169',
  glass: '#1FA57C',
  back: '#35D3A0',
  ink: '#04382A',
} as const;
/** The rim line and the crest of the surface. */
export const RIM_GOLD = { light: '#FBE9B0', base: '#E8BE5A', deep: '#B8842A' } as const;

export type ShieldTone = 'dark' | 'light';

/** How strongly the unlit part is tinted: a little more on light backgrounds. */
export function glassOpacity(tone: ShieldTone): number {
  return tone === 'light' ? 0.24 : 0.17;
}

/** Y of the water surface inside the shield for a 0–100 percentage. */
export function fillLevel(percent: number): number {
  const p = Math.max(0, Math.min(100, percent));
  return SHIELD_BOTTOM - (SHIELD_BOTTOM - SHIELD_TOP) * (p / 100);
}

/**
 * A closed wave shape whose surface sits at `y`: two full periods over 240
 * units, so shifting it left by 120 loops seamlessly.
 */
export function wavePath(y: number, amplitude = 3.2, phase = 0): string {
  const period = 120;
  const steps = 24;
  let d = '';
  for (let i = 0; i <= steps * 2; i += 1) {
    const x = (i / steps) * period;
    const yy = y + Math.sin((x / period) * Math.PI * 2 + phase) * amplitude;
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${yy.toFixed(2)} `;
  }
  return `${d}L240 140 L0 140 Z`;
}

/** Amplitude fades to flat when empty or full so the edges look right. */
export function waveAmplitude(percent: number): number {
  if (percent <= 0 || percent >= 100) return 0;
  return Math.min(3.2, percent * 0.4, (100 - percent) * 0.4);
}

/**
 * The percentage label: heavy (black weight) white digits over a thick dark
 * outline, so the number reads as one chunky shape on the lit emerald and on
 * the unlit shield. The app and the widget draw it from this one spec.
 */
export const SHIELD_LABEL = {
  x: 60,
  y: 79,
  size: 32,
  weight: '900',
  family: 'sans-serif-black',
  halo: { color: EMERALD.ink, opacity: 0.85, width: 5 },
  fill: '#FFFFFF',
} as const;

/**
 * Static SVG markup (widgets and anywhere a string is needed). The ids start
 * with "s" so they do not meet the sky's when several drawings share a page.
 */
export function shieldSvg(percent: number, size = 120, tone: ShieldTone = 'dark', label?: string): string {
  const p = Math.round(Math.max(0, Math.min(100, percent)));
  const y = fillLevel(p);
  const amp = waveAmplitude(p);
  const h = Math.round((size * SHIELD_VIEWBOX.height) / SHIELD_VIEWBOX.width);
  const text = label ?? `${p}%`;
  // The percentage in every shield (Mohamed, 21 Dec 07:31): on a small shield the figure grows
  // inside it so it never reads under 9 dp (40 units still fit «١٠٠٪» between the rims).
  const fs = size < 34 ? Math.min(40, Math.max(SHIELD_LABEL.size, Math.ceil((9 * 120) / size))) : SHIELD_LABEL.size;
  const halo = fs > SHIELD_LABEL.size ? Math.round((SHIELD_LABEL.halo.width * fs) / SHIELD_LABEL.size) : SHIELD_LABEL.halo.width;
  const ty = SHIELD_LABEL.y + Math.round((fs - SHIELD_LABEL.size) * 0.35);
  const water = wavePath(y, amp);
  const facet = (id: string, top: string, bottom: string) =>
    `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${SHIELD_TOP}" x2="0" y2="${SHIELD_BOTTOM}">` +
    `<stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${h}" viewBox="0 0 120 134">` +
    `<defs>` +
    facet('sl', EMERALD.leftTop, EMERALD.leftBottom) +
    facet('sr', EMERALD.rightTop, EMERALD.rightBottom) +
    `<linearGradient id="sg" x1="0.1" y1="0" x2="0.9" y2="1">` +
    `<stop offset="0" stop-color="${RIM_GOLD.light}"/><stop offset="0.45" stop-color="${RIM_GOLD.base}"/><stop offset="1" stop-color="${RIM_GOLD.deep}"/></linearGradient>` +
    `<clipPath id="sc"><path d="${SHIELD_PATH}"/></clipPath><clipPath id="sx"><path d="${SHIELD_RIGHT}"/></clipPath></defs>` +
    `<path d="${SHIELD_PATH}" fill="${EMERALD.glass}" fill-opacity="${glassOpacity(tone)}"/>` +
    (p > 0
      ? `<g clip-path="url(#sc)">` +
        `<path d="${wavePath(y - 1.5, amp, Math.PI)}" fill="${EMERALD.back}" fill-opacity="0.55"/>` +
        `<path d="${water}" fill="url(#sl)"/>` +
        `</g>` +
        `<g clip-path="url(#sx)"><path d="${water}" fill="url(#sr)"/></g>` +
        (amp > 0
          ? `<g clip-path="url(#sc)"><path d="${water.split('L240')[0]}" fill="none" stroke="${RIM_GOLD.light}" stroke-opacity="0.9" stroke-width="1.4"/></g>`
          : '')
      : '') +
    `<path d="${SHIELD_PATH}" fill="none" stroke="${EMERALD.edge}" stroke-width="3.5" stroke-linejoin="round"/>` +
    `<path d="${SHIELD_RIM}" fill="none" stroke="url(#sg)" stroke-width="1.8" stroke-linejoin="round"/>` +
    (text
      ? `<text x="${SHIELD_LABEL.x}" y="${ty}" text-anchor="middle" font-family="${SHIELD_LABEL.family}" font-size="${fs}" font-weight="${SHIELD_LABEL.weight}" fill="${SHIELD_LABEL.halo.color}" stroke="${SHIELD_LABEL.halo.color}" stroke-opacity="${SHIELD_LABEL.halo.opacity}" stroke-width="${halo}" stroke-linejoin="round">${text}</text>` +
        `<text x="${SHIELD_LABEL.x}" y="${ty}" text-anchor="middle" font-family="${SHIELD_LABEL.family}" font-size="${fs}" font-weight="${SHIELD_LABEL.weight}" fill="${SHIELD_LABEL.fill}">${text}</text>`
      : '') +
    `</svg>`
  );
}
