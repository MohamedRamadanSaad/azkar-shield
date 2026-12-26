/**
 * «اختبار حرّ» in «طالب العلم» (Mohamed, 21 Dec, design ب): a test from what the student has
 * memorised, chosen by a one-tap preset or by suras / chapters picked by hand; the questions are
 * spread over the whole of what was chosen (its beginning, middle and end alike) and asked in its
 * order. It gives no certificate; what is missed goes back to review.
 */
import { JUZ_STARTS } from '../data/quranMeta';
import { itemsOfStage, learningStage, plusDays, rng, type TalibState } from './talib';
import { ayahOf, kindOf, riyadhNumber, spreadRounds } from './talibSources';
import { refOf } from './wird';

export type FreeSide = 'quran' | 'hadith';
export type FreePreset = 'all' | 'juz30' | 'forty' | 'stage' | 'missed' | 'custom';
export const FREE_COUNTS = [5, 10, 20] as const;

/** A learned lesson's place in its book: the mushaf's order for verses; the Forty, Riyadh, then the encyclopedia for hadiths. */
export function orderKey(id: number, nawawi: readonly number[]): number {
  const k = kindOf(id);
  if (k === 'quran') return ayahOf(id);
  const n = nawawi.indexOf(id);
  if (n >= 0) return n;
  if (k === 'riyadh') return 1_000 + riyadhNumber(id);
  return 100_000 + id;
}

const sideOf = (id: number): FreeSide => (kindOf(id) === 'quran' ? 'quran' : 'hadith');

/** Every lesson learned in any programme, on one side, in its book's order. */
export function learnedOn(programs: readonly TalibState[], side: FreeSide, nawawi: readonly number[]): number[] {
  const ids = new Set<number>();
  for (const p of programs) for (const it of p.items) if (sideOf(it.id) === side) ids.add(it.id);
  return [...ids].sort((a, b) => orderKey(a, nawawi) - orderKey(b, nawawi));
}

/** The lessons of the open programme's latest stage that has any (the one being worked on, else the last passed). */
export function lastStageIds(s: TalibState): number[] {
  for (let st = learningStage(s); st >= 1; st--) {
    const ids = itemsOfStage(s, st).map((i) => i.id);
    if (ids.length) return ids;
  }
  return [];
}

/** What the student missed: sent back by a test, in any programme. */
export function missedIds(programs: readonly TalibState[]): Set<number> {
  const out = new Set<number>();
  for (const p of programs) {
    for (const it of p.items) if (it.again) out.add(it.id);
    for (const a of p.attempts) for (const id of a.wrong) out.add(id);
  }
  return out;
}

export const suraOfLesson = (id: number) => refOf(ayahOf(id)).sura;
export const juzOfLesson = (id: number) => {
  const g = ayahOf(id);
  let j = 0;
  while (j + 1 < JUZ_STARTS.length && JUZ_STARTS[j + 1] <= g) j++;
  return j + 1;
};

/** The pool of a preset on one side, in order. `custom` keeps the lessons whose group (sura or chapter key) was picked. */
export function freePool(
  learned: readonly number[],
  preset: FreePreset,
  opts: { stage: readonly number[]; missed: ReadonlySet<number>; nawawi: readonly number[]; picked: ReadonlySet<number>; groupOf: (id: number) => number },
): number[] {
  switch (preset) {
    case 'juz30':
      return learned.filter((id) => juzOfLesson(id) === 30);
    case 'forty':
      return learned.filter((id) => opts.nawawi.includes(id));
    case 'stage':
      return learned.filter((id) => opts.stage.includes(id));
    case 'missed':
      return learned.filter((id) => opts.missed.has(id));
    case 'custom':
      return learned.filter((id) => opts.picked.has(opts.groupOf(id)));
    default:
      return [...learned];
  }
}

/**
 * `count` lessons spread evenly over the pool (one from each equal stretch, at random within it),
 * in the pool's order; the whole pool when it is smaller.
 */
export function freePick(pool: readonly number[], count: number, seed: number): number[] {
  if (pool.length <= count) return [...pool];
  return spreadRounds(pool, count, rng(seed)).slice(0, count);
}

/** Where each picked lesson falls in the pool, as a share 0–1: the bar under the choice. */
export const spreadOf = (pool: readonly number[], picked: readonly number[]) =>
  pool.length < 2 ? picked.map(() => 0.5) : picked.map((id) => pool.indexOf(id) / (pool.length - 1));

/** The missed ones of a free test go back to review tomorrow, in whichever programme holds them. */
export function freeMissed(p: TalibState, wrong: readonly number[], today: string): TalibState {
  if (!wrong.length || !p.items.some((i) => wrong.includes(i.id))) return p;
  const again = plusDays(today, 1);
  return { ...p, items: p.items.map((i) => (wrong.includes(i.id) ? { ...i, again } : i)) };
}
