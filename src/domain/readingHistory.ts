/**
 * «القراءات السابقة» (Mohamed, 5 Dec): every time the mushaf opens, where the reading
 * started is kept with its date and time, so a place read yesterday is one tap away.
 * Newest first, at most HISTORY_MAX entries. Opening the same page again within
 * HISTORY_MERGE_MS only moves that entry to now instead of adding a twin.
 */
import { pageOf } from './wird';

export interface Reading {
  /** Global ayah the reading started at (the page's first ayah when the page was opened). */
  readonly g: number;
  /** Epoch ms. */
  readonly at: number;
}

export const HISTORY_MAX = 60;
export const HISTORY_MERGE_MS = 10 * 60 * 1000;

export function recordReading(history: readonly Reading[], g: number, at: number): readonly Reading[] {
  const [head, ...rest] = history;
  if (head && pageOf(head.g) === pageOf(g) && at - head.at < HISTORY_MERGE_MS) return [{ g, at }, ...rest];
  return [{ g, at }, ...history].slice(0, HISTORY_MAX);
}

export function cleanHistory(raw: unknown): readonly Reading[] {
  if (!Array.isArray(raw)) return [];
  const out: Reading[] = [];
  for (const r of raw as Partial<Reading>[]) {
    if (typeof r?.g !== 'number' || !Number.isInteger(r.g) || r.g < 1 || r.g > 6236) continue;
    if (typeof r.at !== 'number' || !Number.isFinite(r.at)) continue;
    out.push({ g: r.g, at: r.at });
  }
  return out.slice(0, HISTORY_MAX);
}
