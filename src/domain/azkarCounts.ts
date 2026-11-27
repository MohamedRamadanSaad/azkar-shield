/**
 * The user's own repeat counts. Settings keep only the azkar whose count was
 * changed (by id); everything that counts (the counter, progress, the shield,
 * widgets and statistics) reads the list from azkarFor(), never AZKAR.repeat.
 */
import { AZKAR } from '../data/azkar';
import type { Zikr } from './types';

export const MIN_REPEAT = 1;
export const MAX_REPEAT = 1000;

export type RepeatCounts = Readonly<Record<string, number>>;

const DEFAULTS = new Map(AZKAR.map((z) => [z.id, z.repeat]));
export const defaultRepeat = (id: string): number => DEFAULTS.get(id) ?? 1;

const cache = new WeakMap<RepeatCounts, readonly Zikr[]>();

/** The azkar with the user's counts applied (the same array when nothing changed). */
export function azkarFor(counts: RepeatCounts | undefined): readonly Zikr[] {
  if (!counts || Object.keys(counts).length === 0) return AZKAR;
  const hit = cache.get(counts);
  if (hit) return hit;
  const list = AZKAR.map((z) => (counts[z.id] && counts[z.id] !== z.repeat ? { ...z, repeat: counts[z.id] } : z));
  cache.set(counts, list);
  return list;
}

/** Keeps known ids with whole counts in range that differ from the default. */
export function cleanCounts(raw: unknown): RepeatCounts {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!DEFAULTS.has(id) || typeof v !== 'number' || !Number.isInteger(v)) continue;
    if (v < MIN_REPEAT || v > MAX_REPEAT || v === DEFAULTS.get(id)) continue;
    out[id] = v;
  }
  return out;
}

/** Sets one zikr's count; the default count removes the override. */
export function withCount(counts: RepeatCounts, id: string, n: number): RepeatCounts {
  const next = { ...counts };
  if (n === defaultRepeat(id)) delete next[id];
  else next[id] = n;
  return cleanCounts(next);
}

/** Reads typed digits (Western or Arabic-Indic); null when empty or out of range. */
export function parseCount(text: string): number | null {
  const digits = text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).trim();
  if (!/^\d{1,4}$/.test(digits)) return null;
  const n = Number(digits);
  return n >= MIN_REPEAT && n <= MAX_REPEAT ? n : null;
}
