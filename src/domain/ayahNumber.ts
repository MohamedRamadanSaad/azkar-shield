/**
 * «رقم الآية» (Mohamed, 26 Dec): the colours of the sign that ends an ayah in the mushaf. Three ready
 * looks, green, and then each part as the reader likes: the medallion, its fill, the number. Black, as
 * the page always was, until something is chosen. Only the sign: the Quran's words keep their ink.
 */
export type NumberInk = 'ink' | 'green' | 'blue' | 'red' | 'gold' | 'purple';
export const NUMBER_INKS: readonly NumberInk[] = ['ink', 'green', 'blue', 'red', 'gold', 'purple'];

export interface AyahNumberLook {
  readonly ring: NumberInk;
  readonly fill: NumberInk | 'none';
  readonly num: NumberInk;
}

export const DEFAULT_AYAH_NUMBER: AyahNumberLook = { ring: 'ink', fill: 'none', num: 'ink' };

/** «أ» one colour, «ب» the number in black, «ج» filled. */
export type NumberShape = 'one' | 'two' | 'filled';
export const NUMBER_SHAPES: readonly NumberShape[] = ['one', 'two', 'filled'];
export const SHAPE_LOOK: Readonly<Record<NumberShape, AyahNumberLook>> = {
  one: { ring: 'green', fill: 'none', num: 'green' },
  two: { ring: 'green', fill: 'none', num: 'ink' },
  filled: { ring: 'green', fill: 'green', num: 'green' },
};
/** Which of the three a look is, whatever its colours. */
export const shapeOf = (l: AyahNumberLook): NumberShape => (l.fill !== 'none' ? 'filled' : l.ring === l.num ? 'one' : 'two');

export const sameLook = (a: AyahNumberLook, b: AyahNumberLook) => a.ring === b.ring && a.fill === b.fill && a.num === b.num;

/** Stored look, checked part by part. */
export function cleanAyahNumber(raw: unknown): AyahNumberLook {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const ink = (v: unknown): NumberInk => (NUMBER_INKS.includes(v as NumberInk) ? (v as NumberInk) : 'ink');
  return { ring: ink(r.ring), fill: NUMBER_INKS.includes(r.fill as NumberInk) ? (r.fill as NumberInk) : 'none', num: ink(r.num) };
}

/** Each ink by day and by night, dark enough on the papers and light enough on the dark page; «ink» is the page's own. */
const INKS: Readonly<Record<Exclude<NumberInk, 'ink'>, readonly [string, string]>> = {
  green: ['#0B7A5A', '#4CC79A'],
  blue: ['#1F5C9E', '#7DB4EE'],
  red: ['#9C2F2A', '#F0938A'],
  gold: ['#8F6410', '#D9AE55'],
  purple: ['#6B45B8', '#B69BF2'],
};
export const numberInk = (k: NumberInk, night: boolean, ink: string) => (k === 'ink' ? ink : INKS[k][night ? 1 : 0]);

/** The three parts as they are drawn. The fill is a light wash, so the number stays clear on it whatever the two colours. */
export interface NumberColors {
  readonly ring: string;
  readonly fill: string | null;
  readonly num: string;
}
export const numberColors = (l: AyahNumberLook, night: boolean, ink: string): NumberColors => ({
  ring: numberInk(l.ring, night, ink),
  fill: l.fill === 'none' ? null : `${numberInk(l.fill, night, ink)}${night ? '4D' : l.fill === 'ink' ? '29' : '40'}`,
  num: numberInk(l.num, night, ink),
});
