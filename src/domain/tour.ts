/**
 * «جولة في التطبيق» and «اكتشف درع المسلم» (Mohamed, 1 Jan: designs أ and ج together): a walk over the real screen, one lit
 * place after another, shown once; and a list of what the app holds, opened from the icon under the place's name on home,
 * where each thing is ticked once it has been opened from there.
 */
export const HOME_TOUR = ['mail', 'cards', 'azkar', 'quran', 'more'] as const;
export type TourStop = (typeof HOME_TOUR)[number] | 'lamp';

export const DISCOVERIES = ['mail', 'focus', 'tasmee', 'library', 'talib', 'academy', 'clips', 'riyadh', 'kunuz', 'stats'] as const;
export type Discovery = (typeof DISCOVERIES)[number];

/** What was kept of the ticked ones: only those the app still has, each once, in the list's order. */
export const cleanDiscovered = (raw: unknown): Discovery[] => (Array.isArray(raw) ? DISCOVERIES.filter((d) => raw.includes(d)) : []);

export const discover = (found: readonly Discovery[], d: Discovery): Discovery[] => cleanDiscovered([...found, d]);

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Where the words of a stop stand: under a place in the upper part of the screen, over one in the lower part, never off it.
 * `top` is from the screen's top; `under` says which side of the place the card is on.
 */
export function placeTip(hole: Rect, screenHeight: number, cardHeight: number, gap = 14, edge = 24): { top: number; under: boolean } {
  const under = hole.y + hole.h / 2 < screenHeight * 0.5;
  const want = under ? hole.y + hole.h + gap : hole.y - gap - cardHeight;
  return { top: Math.max(edge, Math.min(screenHeight - cardHeight - edge, want)), under };
}

/** The lit place, a little larger than the thing itself, kept on the screen. */
export function holeOf(r: Rect, screenWidth: number, screenHeight: number, pad = 6): Rect {
  const x = Math.max(2, r.x - pad);
  const y = Math.max(2, r.y - pad);
  return { x, y, w: Math.min(screenWidth - 2, r.x + r.w + pad) - x, h: Math.min(screenHeight - 2, r.y + r.h + pad) - y };
}

/** The dark all over the screen with one rounded opening in it, as an SVG path (even-odd). */
export function darkPath(w: number, h: number, o: Rect, r: number): string {
  const q = Math.max(0, Math.min(r, o.w / 2, o.h / 2));
  return `M0 0H${w}V${h}H0Z M${o.x + q} ${o.y}H${o.x + o.w - q}A${q} ${q} 0 0 1 ${o.x + o.w} ${o.y + q}V${o.y + o.h - q}A${q} ${q} 0 0 1 ${o.x + o.w - q} ${o.y + o.h}H${o.x + q}A${q} ${q} 0 0 1 ${o.x} ${o.y + o.h - q}V${o.y + q}A${q} ${q} 0 0 1 ${o.x + q} ${o.y}Z`;
}
