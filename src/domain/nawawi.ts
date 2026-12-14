/**
 * «الأربعون النووية» (Mohamed, 14 Dec): the encyclopedia's own entries of
 * al-Nawawi's forty, in their order, with Ibn Rajab's additions after them,
 * and how far the reader has memorised each one.
 *
 * The numbers come from the encyclopedia's «المصدر» line on its site
 * ("الأربعون النووية - N"); its API does not return that line, so
 * scripts/hadeethenc/nawawi.py reads it and writes data/nawawi.ts. Fourteen
 * numbers have no entry from al-Nawawi's book there: the same hadith is shown
 * from the encyclopedia's other source, and the reader says so.
 */
import { NAWAWI, type NawawiEntry } from '../data/nawawi';

/** al-Nawawi's own: 1 to 42. Ibn Rajab added 43 to 50 (جامع العلوم والحكم). */
export const NAWAWI_CORE = 42;

/** Not listed = not started. */
export type MemoState = 'review' | 'done';
/** Memorisation by hadith id (as a string, the way settings are stored). */
export type NawawiMemo = Readonly<Record<string, MemoState>>;
export type MemoFilter = 'all' | 'none' | 'review' | 'done';

export const NAWAWI_IDS: ReadonlySet<number> = new Set(NAWAWI.map((e) => e.id));
const ENTRY_OF = new Map(NAWAWI.map((e) => [e.id, e]));

/** The number in the forty (or in Ibn Rajab's additions), if the hadith is one of them. */
export const nawawiNumber = (id: number): number | undefined => ENTRY_OF.get(id)?.n;

/** The entry, with `other` when the encyclopedia's wording is from another source. */
export const nawawiEntry = (id: number): NawawiEntry | undefined => ENTRY_OF.get(id);

export const isCore = (e: NawawiEntry) => e.n <= NAWAWI_CORE;

/** Not started → reviewing → memorised → not started. */
export function nextMemo(state: MemoState | undefined): MemoState | undefined {
  if (!state) return 'review';
  return state === 'review' ? 'done' : undefined;
}

export function setMemo(memo: NawawiMemo, id: number, state: MemoState | undefined): NawawiMemo {
  const next: Record<string, MemoState> = { ...memo };
  if (state) next[String(id)] = state;
  else delete next[String(id)];
  return next;
}

export function memoOf(memo: NawawiMemo, id: number): MemoState | undefined {
  return memo[String(id)];
}

export function matchesFilter(memo: NawawiMemo, id: number, filter: MemoFilter): boolean {
  if (filter === 'all') return true;
  const s = memoOf(memo, id);
  return filter === 'none' ? !s : s === filter;
}

export function memoCounts(memo: NawawiMemo, entries: readonly NawawiEntry[] = NAWAWI) {
  let done = 0;
  let review = 0;
  for (const e of entries) {
    const s = memoOf(memo, e.id);
    if (s === 'done') done++;
    else if (s === 'review') review++;
  }
  return { done, review, none: entries.length - done - review, total: entries.length };
}

/** Stored settings: only known hadiths and known states survive. */
export function cleanNawawiMemo(x: unknown): NawawiMemo {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return {};
  const out: Record<string, MemoState> = {};
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
    if ((v === 'review' || v === 'done') && NAWAWI_IDS.has(Number(k))) out[k] = v;
  }
  return out;
}
