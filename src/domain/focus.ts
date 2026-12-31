/** «وضع التركيز» (Mohamed, 31 Dec): the screen goes dark, all but the dhikr and its counter. How it goes dark is his choice. */
export type FocusMode = 'light' | 'curtain' | 'lantern';
export const FOCUS_MODES: readonly FocusMode[] = ['light', 'curtain', 'lantern'];
export const cleanFocus = (raw: unknown): FocusMode => FOCUS_MODES.find((m) => m === raw) ?? 'light';

/** From a point to the farthest corner of the screen: the light has all of it to withdraw from. */
export const farthest = (x: number, y: number, w: number, h: number): number => Math.hypot(Math.max(x, w - x), Math.max(y, h - y));

/** How large the light under a held finger grows, so that its bright part reaches every corner. */
export const fillScale = (x: number, y: number, w: number, h: number, size: number): number => farthest(x, y, w, h) / (size * 0.27);

/** The dhikr's size in the dark: larger than on its card, by the reader's own size. */
export const focusSize = (fontSize: number): number => Math.max(24, Math.min(38, Math.round(fontSize * 1.4)));
