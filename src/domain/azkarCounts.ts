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

const NO_COUNTS: RepeatCounts = {};
const cache = new WeakMap<RepeatCounts, Map<string, readonly Zikr[]>>();

/**
 * The azkar with the user's counts applied and, when chosen, the user's own
 * essentials (the ones «مستعجل؟» shows) instead of the marked ones. The same
 * array comes back when nothing changed. Indices always stay those of AZKAR.
 */
export function azkarFor(counts: RepeatCounts | undefined, essentials: readonly string[] | null = null): readonly Zikr[] {
  const c = counts && Object.keys(counts).length > 0 ? counts : NO_COUNTS;
  if (c === NO_COUNTS && !essentials) return AZKAR;
  const key = essentials ? essentials.join(',') : '';
  let byEssentials = cache.get(c);
  if (!byEssentials) {
    byEssentials = new Map();
    cache.set(c, byEssentials);
  }
  const hit = byEssentials.get(key);
  if (hit) return hit;
  const chosen = essentials ? new Set(essentials) : null;
  const list = AZKAR.map((z) => {
    const repeat = c[z.id] && c[z.id] !== z.repeat ? c[z.id] : z.repeat;
    const essential = chosen ? chosen.has(z.id) : z.essential;
    return repeat === z.repeat && essential === z.essential ? z : { ...z, repeat, essential };
  });
  byEssentials.set(key, list);
  return list;
}

/** The azkar as this user has them: their counts and their essentials. */
export const userAzkar = (s: { readonly counts: RepeatCounts; readonly essentials: readonly string[] | null }): readonly Zikr[] => azkarFor(s.counts, s.essentials);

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
