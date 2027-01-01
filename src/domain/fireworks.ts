/**
 * The fireworks of a celebration (Mohamed, 1 Jan 2027: «فراقيع حقيقية في السما»): what goes up, when, where and in which
 * colours. The sparks themselves are drawn by the phone (modules/sky-fireworks), and by Fireworks.web.tsx, which is its twin,
 * for the pictures of the screens.
 */
export const SHELLS = ['peony', 'willow', 'ring', 'crackle'] as const;
export type Shell = (typeof SHELLS)[number];
export interface Burst {
  /** When it opens, in seconds from the beginning. It rises for RISE_S before. */
  readonly t: number;
  /** Where, from the left and from the top, 0 to 1. */
  readonly x: number;
  readonly y: number;
  readonly kind: Shell;
  /** Its two colours, #rrggbb. */
  readonly a: string;
  readonly b: string;
  /** How far its sparks reach, in points. */
  readonly r: number;
  /** Where its sparks begin their chance: the same number, the same burst. */
  readonly s: number;
}
export const RISE_S = 0.95;
/** The last spark is out by then. */
export const SKY_S = 8.2;

const LOOKS: readonly Omit<Burst, 's' | 't'>[] = [
  { x: 0.3, y: 0.3, kind: 'peony', a: '#ffae3d', b: '#ff4d2e', r: 150 },
  { x: 0.74, y: 0.22, kind: 'ring', a: '#46c2ff', b: '#46c2ff', r: 118 },
  { x: 0.74, y: 0.22, kind: 'peony', a: '#ffffff', b: '#8fd2ff', r: 62 },
  { x: 0.5, y: 0.4, kind: 'willow', a: '#ffc860', b: '#ffc860', r: 172 },
  { x: 0.24, y: 0.2, kind: 'peony', a: '#3fdc7c', b: '#e4ff7a', r: 138 },
  { x: 0.78, y: 0.36, kind: 'crackle', a: '#ff5c9d', b: '#ffc4df', r: 140 },
  { x: 0.46, y: 0.17, kind: 'peony', a: '#a777ff', b: '#ffd766', r: 158 },
  { x: 0.2, y: 0.42, kind: 'crackle', a: '#ffd24d', b: '#fff6d8', r: 124 },
  { x: 0.7, y: 0.27, kind: 'willow', a: '#ffbe52', b: '#ffbe52', r: 182 },
];
const TIMES = [1.0, 1.5, 1.52, 2.15, 2.75, 3.25, 3.8, 4.25, 4.7] as const;

/** One show: the same order of shells, each a little elsewhere and with other sparks every time. */
export function fireworksPlan(chance: () => number = Math.random): readonly Burst[] {
  // The ring and what opens inside it go up as one.
  const shift = TIMES.map(() => [(chance() - 0.5) * 0.1, (chance() - 0.5) * 0.06] as const);
  return LOOKS.map((l, i) => {
    const [dx, dy] = shift[i === 2 ? 1 : i]!;
    return { ...l, x: l.x + dx, y: l.y + dy, t: TIMES[i]!, s: 1 + Math.floor(chance() * 1_000_000) };
  });
}
