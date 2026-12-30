/**
 * «أذكار النوم» (chapter 29 of Hisn al-Muslim) read one at a time with a counter (Mohamed, 30 Dec: a user asked for
 * them like the morning and evening ones). The words, counts and references are the book's own. What was said is kept
 * for the night: it begins again the next one.
 */
import { HISN } from '../data/hisn';
import { SLEEP_CHAPTER } from './quick';
import { dateKey } from './sessions';

export const SLEEP_AZKAR = HISN[SLEEP_CHAPTER - 1].items;

export interface SleepProgress {
  readonly night: string;
  readonly counts: readonly number[];
}

/** The night a moment belongs to: from noon to noon, so what was said before midnight and after it is one night's. */
export const nightOf = (now: Date): string => dateKey(new Date(now.getTime() - 12 * 3600_000));
export const freshSleep = (now: Date): SleepProgress => ({ night: nightOf(now), counts: SLEEP_AZKAR.map(() => 0) });

/** What was kept, when it is this night's. */
export function sleepOf(raw: unknown, now: Date): SleepProgress {
  const o = (raw ?? {}) as { night?: unknown; counts?: unknown };
  const fresh = freshSleep(now);
  if (o.night !== fresh.night || !Array.isArray(o.counts)) return fresh;
  const kept = o.counts as unknown[];
  return { night: fresh.night, counts: SLEEP_AZKAR.map((z, i) => (typeof kept[i] === 'number' && Number.isFinite(kept[i]) ? Math.max(0, Math.min(z.count, Math.floor(kept[i]))) : 0)) };
}

/** The first one not finished; the last when all are. */
export const nextSleep = (counts: readonly number[]): number => {
  const i = SLEEP_AZKAR.findIndex((z, k) => counts[k] < z.count);
  return i < 0 ? SLEEP_AZKAR.length - 1 : i;
};
