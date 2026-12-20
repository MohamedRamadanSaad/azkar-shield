/**
 * The weather drawn over the sun or the moon on the widgets' arc (Mohamed, 20 Dec 23:19; the drawings
 * of «الشمس والقمر حسب الطقس», /home/claude/board-widget-themes/make.py wx_icon): the same condition
 * as the temperature text. A home-screen widget is a still picture, so the rain falls as slanted drops
 * and does not move.
 */
import type { WeatherKind } from '../domain/weather';

/** The seven conditions the widgets draw. */
export type WxKind = 'clear' | 'cloud' | 'rain' | 'storm' | 'fog' | 'dust' | 'snow';
export const WX_KINDS: readonly WxKind[] = ['clear', 'cloud', 'rain', 'storm', 'fog', 'dust', 'snow'];

/** The app's weather kinds on these seven (no reading, or one not known: clear). */
export function wxOf(kind: WeatherKind | undefined): WxKind {
  switch (kind) {
    case 'partly':
    case 'cloud':
      return 'cloud';
    case 'rain':
    case 'storm':
    case 'fog':
    case 'dust':
    case 'snow':
      return kind;
    default:
      return 'clear';
  }
}

/**
 * The drawing over a sun or moon of radius `r` centred at (cx, cy). Drawn on the design's 64-unit
 * box, where the body sits at (24, 22) with a radius of 11, and scaled onto the body.
 */
export function weatherOver(kind: WxKind, cx: number, cy: number, r: number): string {
  if (kind === 'clear') return '';
  // A little larger than the body, so the clouds, drops and bars read at the arc's small size.
  const k = (r * 1.4) / 11;
  let o = '';
  const cloud = (dark: boolean) => `<path d="M18 46h30a9 9 0 0 0 0-18 12 12 0 0 0-23-3 8 8 0 0 0-7 21z" fill="${dark ? '#8E9AAD' : '#F4F7FB'}"/>`;
  const drops = (xs: number[], y2: number, w: number) => xs.map((x) => `<line x1="${x}" y1="50" x2="${x - 3}" y2="${y2}" stroke="#7CC4FF" stroke-width="${w}" stroke-linecap="round"/>`).join('');
  if (kind === 'cloud' || kind === 'rain' || kind === 'storm' || kind === 'snow') o += cloud(kind === 'rain' || kind === 'storm');
  if (kind === 'rain') o += drops([24, 34, 44], 58, 2.4);
  if (kind === 'storm') o += '<path d="M33 47l-6 9h5l-3 7 9-11h-5l3-5z" fill="#FFD23F"/>' + drops([22, 46], 57, 2.2);
  if (kind === 'snow') o += [[24, 53], [34, 57], [44, 53]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#FFFFFF"/>`).join('');
  if (kind === 'fog') o += [[10, 40, 40], [16, 47, 40], [10, 54, 36]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="3.2" rx="1.6" fill="#E6EBF2"/>`).join('');
  if (kind === 'dust') o += [0, 1, 2].map((i) => `<path d="M6 ${40 + i * 7}q10 -5 20 0t20 0t18 0" fill="none" stroke="#E8C48A" stroke-width="3" stroke-linecap="round"/>`).join('');
  return `<g transform="translate(${(cx - 24 * k).toFixed(1)} ${(cy - 22 * k).toFixed(1)}) scale(${k.toFixed(3)})">${o}</g>`;
}
