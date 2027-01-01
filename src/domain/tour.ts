/**
 * «جولة في التطبيق» and «اكتشف درع المسلم» (Mohamed, 1 Jan: designs أ and ج together): a walk over the real screen, one lit
 * place after another, shown once; and a list of what the app holds, opened from the icon under the place's name on home,
 * where each thing is ticked once it has been opened from there.
 */
/**
 * The stops of the walk (Mohamed, 1 Jan: «تمشي على كل الفيتشرز وكمان تفتح المزيد»): home from its top down, then the tabs; at
 * the last of them «المزيد» opens, and each of its pages has its stop (TOUR_TEXT.tiles), in the menu's own order.
 */
export const HOME_TOUR = ['mail', 'discover', 'cards', 'times', 'teach', 'nawawi', 'azkar', 'quran', 'misbaha', 'hisn', 'more'] as const;
export type TourStop = (typeof HOME_TOUR)[number] | 'lamp';

export const DISCOVERIES = ['mail', 'focus', 'tasmee', 'library', 'talib', 'academy', 'clips', 'riyadh', 'kunuz', 'stats'] as const;
/** The pages of «المزيد» that have words of their own in the walk; the others take those of «اكتشف». */
export const TILES = ['wird', 'hadith', 'ask', 'calendar', 'qibla', 'settings'] as const;
export type Tile = (typeof TILES)[number];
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
  const room = { over: hole.y - gap - edge, under: screenHeight - edge - gap - hole.y - hole.h };
  const upper = hole.y + hole.h / 2 < screenHeight * 0.5;
  // The far side when the near one is too small for the words, as with large text on a short screen.
  const under = (upper ? room.under : room.over) >= cardHeight ? upper : room.under > room.over;
  const want = under ? hole.y + hole.h + gap : hole.y - gap - cardHeight;
  return { top: Math.max(edge, Math.min(screenHeight - cardHeight - edge, want)), under };
}

/** The lit place, a little larger than the thing itself, kept on the screen. */
export function holeOf(r: Rect, screenWidth: number, screenHeight: number, pad = 6): Rect {
  const x = Math.max(2, r.x - pad);
  const y = Math.max(2, r.y - pad);
  return { x, y, w: Math.min(screenWidth - 2, r.x + r.w + pad) - x, h: Math.min(screenHeight - 2, r.y + r.h + pad) - y };
}

/** The lit place without what the words would cover of it; a tall one is then lit in part. */
export function clearOf(hole: Rect, tip: { top: number; under: boolean }, cardHeight: number, gap = 10, least = 48): Rect {
  const end = hole.y + hole.h;
  if (tip.under) return { ...hole, h: Math.max(Math.min(least, hole.h), Math.min(hole.h, tip.top - gap - hole.y)) };
  const y = Math.min(end - Math.min(least, hole.h), Math.max(hole.y, tip.top + cardHeight + gap));
  return { ...hole, y, h: end - y };
}

/** The dark all over the screen with one rounded opening in it, as an SVG path (even-odd). */
export function darkPath(w: number, h: number, o: Rect, r: number): string {
  const q = Math.max(0, Math.min(r, o.w / 2, o.h / 2));
  return `M0 0H${w}V${h}H0Z M${o.x + q} ${o.y}H${o.x + o.w - q}A${q} ${q} 0 0 1 ${o.x + o.w} ${o.y + q}V${o.y + o.h - q}A${q} ${q} 0 0 1 ${o.x + o.w - q} ${o.y + o.h}H${o.x + q}A${q} ${q} 0 0 1 ${o.x} ${o.y + o.h - q}V${o.y + q}A${q} ${q} 0 0 1 ${o.x + q} ${o.y}Z`;
}
