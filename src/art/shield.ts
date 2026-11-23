/**
 * Shield geometry shared by the app and the widgets, so every shield looks the
 * same: a golden shield that fills like water, with a soft wave on the surface
 * and the percentage in white bold (with a dark halo so it reads on gold).
 */

export const SHIELD_PATH = 'M60 6 L108 22 V58 C108 92 86 116 60 128 C34 116 12 92 12 58 V22 Z';
export const SHIELD_VIEWBOX = { width: 120, height: 134 } as const;
const SHIELD_TOP = 6;
const SHIELD_BOTTOM = 128;

export const GOLD = { light: '#F6DC8C', base: '#E9C35A', deep: '#C8941E', ink: '#2E2106' } as const;
/** Water colours: a lighter back wave and a deeper front wave. */
export const WATER = { back: '#F3D27A', front: '#E2B43F', deep: '#B98118', crest: '#FFF4CC' } as const;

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

export type ShieldTone = 'dark' | 'light';

/**
 * The percentage label: heavy (black weight) white digits over a thick dark
 * outline, so the number reads as one chunky shape on gold or on empty shield.
 * The app and the widget draw it from this one spec.
 */
export const SHIELD_LABEL = {
  x: 60,
  y: 79,
  size: 32,
  weight: '900',
  family: 'sans-serif-black',
  halo: { color: GOLD.ink, opacity: 0.85, width: 5 },
  fill: '#FFFFFF',
} as const;

/** Static SVG markup (widgets and anywhere a string is needed). */
export function shieldSvg(percent: number, size = 120, tone: ShieldTone = 'dark', label?: string): string {
  const p = Math.round(Math.max(0, Math.min(100, percent)));
  const y = fillLevel(p);
  const amp = waveAmplitude(p);
  const h = Math.round((size * SHIELD_VIEWBOX.height) / SHIELD_VIEWBOX.width);
  const rim = tone === 'light' ? GOLD.deep : GOLD.base;
  const empty = tone === 'light' ? 0.3 : 0.12;
  const text = label ?? `${p}%`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${h}" viewBox="0 0 120 134">` +
    `<defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="${WATER.front}"/><stop offset="1" stop-color="${WATER.deep}"/></linearGradient>` +
    `<clipPath id="c"><path d="${SHIELD_PATH}"/></clipPath></defs>` +
    `<path d="${SHIELD_PATH}" fill="${GOLD.light}" fill-opacity="${empty}"/>` +
    (p > 0
      ? `<g clip-path="url(#c)">` +
        `<path d="${wavePath(y - 1.5, amp, Math.PI)}" fill="${WATER.back}" fill-opacity="0.7"/>` +
        `<path d="${wavePath(y, amp)}" fill="url(#w)"/>` +
        (amp > 0 ? `<path d="${wavePath(y, amp).split('L240')[0]}" fill="none" stroke="${WATER.crest}" stroke-opacity="0.8" stroke-width="1.4"/>` : '') +
        `</g>`
      : '') +
    `<path d="${SHIELD_PATH}" fill="none" stroke="${rim}" stroke-width="3.5"/>` +
    `<path d="M60 15 L99 28 V58 C99 86 81 106 60 117" fill="none" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="1.5"/>` +
    `<text x="${SHIELD_LABEL.x}" y="${SHIELD_LABEL.y}" text-anchor="middle" font-family="${SHIELD_LABEL.family}" font-size="${SHIELD_LABEL.size}" font-weight="${SHIELD_LABEL.weight}" fill="${SHIELD_LABEL.halo.color}" stroke="${SHIELD_LABEL.halo.color}" stroke-opacity="${SHIELD_LABEL.halo.opacity}" stroke-width="${SHIELD_LABEL.halo.width}" stroke-linejoin="round">${text}</text>` +
    `<text x="${SHIELD_LABEL.x}" y="${SHIELD_LABEL.y}" text-anchor="middle" font-family="${SHIELD_LABEL.family}" font-size="${SHIELD_LABEL.size}" font-weight="${SHIELD_LABEL.weight}" fill="${SHIELD_LABEL.fill}">${text}</text>` +
    `</svg>`
  );
}
