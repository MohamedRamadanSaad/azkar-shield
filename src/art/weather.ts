/**
 * The sky now as a small picture for the medium widget's temperature (Mohamed, 17 Dec): the same
 * drawing as the home card's chip (ui/components/WeatherChip), as an SVG string. On the light
 * widget the clouds turn grey so they still show on the pale card.
 */
import type { WeatherKind } from '../domain/weather';

const SUN = '#F5B92E';
const DROP = '#60A5FA';

export function weatherSvg(kind: WeatherKind, light: boolean): string {
  const cloudInk = light ? '#94A3B8' : '#FFFFFF';
  const rays = [0, 1, 2, 3, 4, 5, 6, 7]
    .map((i) => {
      const a = (i * Math.PI) / 4;
      const p = (r: number) => `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`;
      return `M${p(8)} L${p(10.5)}`;
    })
    .join(' ');
  const cloud = 'M7 18h10a4 4 0 0 0 0-8 5 5 0 0 0-9.6 1.6A3.3 3.3 0 0 0 7 18z';
  const high = 'M7 14h10a4 4 0 0 0 0-8 5 5 0 0 0-9.6 1.6A3.3 3.3 0 0 0 7 14z';
  const parts: string[] = [];
  if (kind === 'sun') parts.push(`<circle cx="12" cy="12" r="5" fill="${SUN}"/>`, `<path d="${rays}" stroke="${SUN}" stroke-width="2" stroke-linecap="round"/>`);
  if (kind === 'moon') parts.push('<path d="M15 4a8 8 0 1 0 5 13 6.5 6.5 0 1 1-5-13z" fill="#F5D77F"/>');
  if (kind === 'partly') parts.push(`<circle cx="9" cy="10" r="4" fill="${SUN}"/>`, `<path d="${cloud}" fill="${cloudInk}"/>`);
  if (kind === 'cloud' || kind === 'fog') parts.push(`<path d="${cloud}" fill="${cloudInk}"${kind === 'fog' ? ' opacity="0.7"' : ''}/>`);
  if (kind === 'fog') parts.push(`<path d="M4 21h16M6 23h12" stroke="${cloudInk}" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/>`);
  if (kind === 'rain' || kind === 'snow' || kind === 'storm') parts.push(`<path d="${high}" fill="${cloudInk}"/>`);
  if (kind === 'rain') parts.push(`<path d="M9 17l-1 3M13 17l-1 3M17 17l-1 3" stroke="${DROP}" stroke-width="2" stroke-linecap="round"/>`);
  if (kind === 'snow') parts.push(`<path d="M9 18h.01M13 20h.01M17 18h.01" stroke="${cloudInk}" stroke-width="2.6" stroke-linecap="round"/>`);
  if (kind === 'storm') parts.push(`<path d="M13 15l-3 4h3l-2 4" stroke="${SUN}" stroke-width="1.8" fill="none" stroke-linejoin="round"/>`);
  if (kind === 'dust') parts.push('<path d="M3 9h12a3 3 0 1 0-3-3M3 14h16a3 3 0 1 1-3 3M3 19h8" stroke="#D9A864" stroke-width="1.8" fill="none" stroke-linecap="round"/>');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">${parts.join('')}</svg>`;
}
