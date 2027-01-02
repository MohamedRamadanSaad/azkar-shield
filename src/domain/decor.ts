/**
 * «الإعلانات والزينة» (Mohamed, 1 Jan 2027): bunting at the top of every page on an occasion, a celebration with fireworks
 * once a day, and words that move on home. What shows, its shape, its motion and its days are chosen on sabil-elmomneen.org;
 * what the site sends is checked here before it is kept or drawn.
 */
import { toHijri } from './hijri';
import { cleanStage, USUAL_STAGE, type StageParts } from './stage';

export const DECOR_SHAPES = ['khayamiya', 'lanterns', 'stars'] as const;
export type DecorShape = (typeof DECOR_SHAPES)[number];
export const DECOR_MOTIONS = ['breeze', 'strong', 'still'] as const;
export type DecorMotion = (typeof DECOR_MOTIONS)[number];
/** The celebration: at the first opening of each day and at a press on the lantern, at the press alone, or never. */
export const DECOR_PARTIES = ['daily', 'tap', 'off'] as const;
export type DecorParty = (typeof DECOR_PARTIES)[number];
export const DECOR_WHENS = ['ramadan', 'always', 'dates'] as const;
export type DecorWhen = (typeof DECOR_WHENS)[number];
export const WORD_MOTIONS = ['pass', 'glow'] as const;
export type WordMotion = (typeof WORD_MOTIONS)[number];

interface Days {
  readonly when: DecorWhen;
  /** ISO moments, for `dates`. */
  readonly from: string | null;
  readonly to: string | null;
}
export interface Decor extends Days {
  readonly on: boolean;
  readonly shape: DecorShape;
  readonly motion: DecorMotion;
  readonly party: DecorParty;
  readonly sky: boolean;
}
export interface MovingWords extends Days {
  readonly on: boolean;
  readonly text: string;
  readonly motion: WordMotion;
  /** Its ground: 0 to WORD_COLORS - 1. */
  readonly color: number;
}
export interface Notices {
  readonly decor: Decor;
  readonly words: MovingWords;
  readonly stage: StageParts & Days;
}
export const WORD_COLORS = 4;
export const WORDS_MOST = 200;

/** Until the site is heard, and where there is no internet: Ramadan alone is decorated, by the phone's own calendar. */
export const DEFAULT_NOTICES: Notices = {
  decor: { on: true, shape: 'khayamiya', motion: 'breeze', party: 'daily', sky: true, when: 'ramadan', from: null, to: null },
  words: { on: false, text: '', motion: 'pass', color: 0, when: 'always', from: null, to: null },
  stage: { ...USUAL_STAGE, when: 'always', from: null, to: null },
};

const one = <T extends string>(all: readonly T[], x: unknown, usual: T): T => (all.includes(x as T) ? (x as T) : usual);
const moment = (x: unknown): string | null => (typeof x === 'string' && !Number.isNaN(Date.parse(x)) ? x : null);
// A way of showing made after this version is not guessed at: what needs it stays away.
const days = (x: Partial<Days>): Days | null => (DECOR_WHENS.includes(x.when as DecorWhen) ? { when: x.when as DecorWhen, from: moment(x.from), to: moment(x.to) } : null);

/** What came from the site, or null when it is not an answer at all. */
export function cleanNotices(x: unknown): Notices | null {
  const n = x as { decor?: unknown; words?: unknown; stage?: unknown } | null;
  if (!n || typeof n !== 'object' || (!n.decor && !n.words)) return null;
  const d = (n.decor ?? {}) as Partial<Decor>;
  const w = (n.words ?? {}) as Partial<MovingWords>;
  const dd = days(d);
  const wd = days(w);
  const stage = cleanStage(n.stage);
  // Nothing said of him yet: as he usually is, every day.
  const sd = days((n.stage ?? { when: 'always' }) as Partial<Days>);
  const text = typeof w.text === 'string' ? w.text.replace(/\s+/g, ' ').trim().slice(0, WORDS_MOST) : '';
  const off = DEFAULT_NOTICES;
  return {
    decor: {
      ...(dd ?? { when: 'always', from: null, to: null }),
      on: d.on === true && !!dd,
      shape: one(DECOR_SHAPES, d.shape, off.decor.shape),
      motion: one(DECOR_MOTIONS, d.motion, off.decor.motion),
      party: one(DECOR_PARTIES, d.party, 'off'),
      sky: d.sky === true,
    },
    words: {
      ...(wd ?? { when: 'always', from: null, to: null }),
      on: w.on === true && !!wd && !!text,
      text,
      motion: one(WORD_MOTIONS, w.motion, off.words.motion),
      color: typeof w.color === 'number' && Number.isInteger(w.color) && w.color >= 0 && w.color < WORD_COLORS ? w.color : 0,
    },
    stage: { ...stage, ...(sd ?? { when: 'always', from: null, to: null }), on: stage.on && !!sd },
  };
}

/** A night belongs to the day after it: from six in the evening the Hijri day is the next one. */
const EVENING_MS = 6 * 3_600_000;
export const inRamadan = (now: Date): boolean => toHijri(new Date(now.getTime() + EVENING_MS)).month === 9;

export function isShown(x: Days & { readonly on: boolean }, now: Date): boolean {
  if (!x.on) return false;
  if (x.when === 'ramadan') return inRamadan(now);
  if (x.when === 'always') return true;
  const t = now.getTime();
  return (!x.from || t >= Date.parse(x.from)) && (!x.to || t < Date.parse(x.to)) && !!(x.from || x.to);
}
