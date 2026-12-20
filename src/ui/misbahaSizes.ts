/** The misbaha's sizes: the tasbeeh text that fits its box and the counter's size per setting. */
import type { CounterSize } from '../domain/misbaha';

/** Largest size whose lines (letters about 0.5 em wide, lines 1.75 em tall) fit the box, with a margin for short last lines. */
export function fitInBox(s: string, w: number, h: number): number {
  const n = Math.max(1, s.replace(/[\u064B-\u0652\u0670\u0640]/g, '').length);
  if (w <= 0 || h <= 0) return 99;
  return Math.max(16, Math.floor(Math.sqrt((w * h * 1.15) / (n * 0.5 * 1.75))));
}

/**
 * Text size that keeps the tasbeeh on screen: by its letters (diacritics take
 * no room) and by the room the phone has (designed on a 412 x 915 dp screen).
 */
export function textSize(s: string, width = 412, height = 915): number {
  const n = s.replace(/[\u064B-\u0652\u0670\u0640\s]/g, '').length;
  const base = n <= 14 ? 46 : n <= 40 ? 38 : n <= 90 ? 32 : n <= 160 ? 26 : 22;
  // A short screen leaves the text box much less room (the counter dock keeps its size).
  const room = Math.min(1, width / 412, (height / 915) * 1.1);
  return Math.max(18, Math.round(base * room));
}

/** The counter's size per setting, from the room the phone has. */
export function counterPx(size: CounterSize, narrow: boolean): number {
  const base = narrow ? 104 : 132;
  return Math.round(base * (size === 'small' ? 0.82 : size === 'large' ? (narrow ? 1.12 : 1.2) : 1));
}
