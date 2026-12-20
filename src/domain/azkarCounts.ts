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
const NO_HIDDEN: readonly string[] = [];
/**
 * Off by default for a new install: the azkar of the app that حصن المسلم does not list in its
 * morning and evening chapters (Mohamed, 5 Dec). They stay in the list and can be switched on in
 * «إعدادات الأذكار». On by default since 20 Dec (Mohamed): z03 خواتيم البقرة، z25 من غضبه وعقابه،
 * z26 من كل شيطان وهامة (z16 حسبي الله was never off). Still off: z01 أول البقرة، z12 تمام النعمة
 * (ابن السني)، z13 الهم والحزن، z14 التوكل، z28 يا رب لك الحمد.
 */
export const DEFAULT_HIDDEN: readonly string[] = ['z01', 'z12', 'z13', 'z14', 'z28'];
/**
 * The default before 20 Dec. Settings saved by an earlier version without a `hidden` list keep it,
 * so nothing switches on for someone already using the app.
 */
export const LEGACY_HIDDEN: readonly string[] = ['z01', 'z03', 'z12', 'z13', 'z14', 'z25', 'z26', 'z28'];

const sameIds = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id) => b.includes(id));
/** Whether the switched-off azkar are a default (today's or the one before 20 Dec), not the user's own choice. */
export const isDefaultHidden = (hidden: readonly string[]): boolean => sameIds(hidden, DEFAULT_HIDDEN) || sameIds(hidden, LEGACY_HIDDEN);
const cache = new WeakMap<RepeatCounts, Map<string, readonly Zikr[]>>();

/**
 * The azkar with the user's counts applied and, when chosen, the user's own
 * essentials (the ones «مستعجل؟» shows) instead of the marked ones. The same
 * array comes back when nothing changed. Indices always stay those of AZKAR.
 */
export function azkarFor(counts: RepeatCounts | undefined, essentials: readonly string[] | null = null, hidden: readonly string[] = NO_HIDDEN): readonly Zikr[] {
  const c = counts && Object.keys(counts).length > 0 ? counts : NO_COUNTS;
  if (c === NO_COUNTS && !essentials && hidden.length === 0) return AZKAR;
  const key = `${essentials ? essentials.join(',') : ''}|${hidden.join(',')}`;
  let byEssentials = cache.get(c);
  if (!byEssentials) {
    byEssentials = new Map();
    cache.set(c, byEssentials);
  }
  const hit = byEssentials.get(key);
  if (hit) return hit;
  const chosen = essentials ? new Set(essentials) : null;
  const off = new Set(hidden);
  const list = AZKAR.map((z) => {
    // A hidden zikr keeps its place (progress and records stay aligned) with nothing to count.
    if (off.has(z.id)) return { ...z, repeat: 0, essential: false, hidden: true };
    const repeat = c[z.id] && c[z.id] !== z.repeat ? c[z.id] : z.repeat;
    const essential = chosen ? chosen.has(z.id) : z.essential;
    return repeat === z.repeat && essential === z.essential ? z : { ...z, repeat, essential };
  });
  byEssentials.set(key, list);
  return list;
}

/** The azkar as this user has them: their counts and their essentials. */
export const userAzkar = (s: { readonly counts: RepeatCounts; readonly essentials: readonly string[] | null; readonly hidden?: readonly string[] }): readonly Zikr[] => azkarFor(s.counts, s.essentials, s.hidden ?? NO_HIDDEN);

/** Known ids, each once, in the book's order; never every zikr (at least one stays on). */
export function cleanHidden(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const chosen = new Set(raw.filter((id): id is string => typeof id === 'string' && DEFAULTS.has(id)));
  const out = AZKAR.filter((z) => chosen.has(z.id)).map((z) => z.id);
  return out.length >= AZKAR.length ? out.slice(0, AZKAR.length - 1) : out;
}

/** Switches one zikr off or back on; the last one on stays on. */
export function toggleHidden(hidden: readonly string[], id: string): string[] {
  const next = hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id];
  return cleanHidden(next);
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
