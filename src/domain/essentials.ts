/**
 * The essential azkar (marked with the sapphire; «مستعجل؟» shows only them)
 * and the user's reading order. Both are kept by zikr id in the settings:
 * - order: the ids in the user's order ([] keeps the book's order);
 * - essentials: the ids the user starred (null keeps the marked ones).
 * Everything stored (progress, records, make-ups) stays indexed like AZKAR;
 * only what is shown, and in what order, follows these choices.
 */
import { AZKAR } from '../data/azkar';
import type { Zikr } from './types';

export const ALL_INDICES: readonly number[] = AZKAR.map((_, i) => i);
export const ESSENTIAL_INDICES: readonly number[] = AZKAR.flatMap((z, i) => (z.essential ? [i] : []));
const INDEX_OF = new Map(AZKAR.map((z, i) => [z.id, i]));
const DEFAULT_ESSENTIAL_IDS = AZKAR.filter((z) => z.essential).map((z) => z.id);

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Known ids, each once, every zikr present; [] when it is the book's order. */
export function cleanOrder(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of raw) if (typeof id === 'string' && INDEX_OF.has(id) && !seen.has(id)) (seen.add(id), out.push(id));
  if (out.length === 0) return [];
  for (const z of AZKAR) if (!seen.has(z.id)) out.push(z.id);
  return sameList(out, AZKAR.map((z) => z.id)) ? [] : out;
}

/** Known ids, each once, in the book's order; null when none or the marked ones. */
export function cleanEssentials(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  const chosen = new Set(raw.filter((id): id is string => typeof id === 'string' && INDEX_OF.has(id)));
  const out = AZKAR.filter((z) => chosen.has(z.id)).map((z) => z.id);
  return out.length === 0 || sameList(out, DEFAULT_ESSENTIAL_IDS) ? null : out;
}

const orderCache = new WeakMap<readonly string[], readonly number[]>();
const shownCache = new WeakMap<readonly Zikr[], WeakMap<readonly number[], readonly number[]>>();

/** AZKAR indices in the user's reading order, the switched-off ones included (the editor's list). */
export function allOrderedIndices(order: readonly string[] = []): readonly number[] {
  if (order.length === 0) return ALL_INDICES;
  const hit = orderCache.get(order);
  if (hit) return hit;
  const list = cleanOrder(order).map((id) => INDEX_OF.get(id)!);
  const out = list.length === 0 ? ALL_INDICES : list;
  orderCache.set(order, out);
  return out;
}

/** AZKAR indices in the user's reading order, without the azkar switched off. */
export function orderedIndices(order: readonly string[] = [], azkar: readonly Zikr[] = AZKAR): readonly number[] {
  const all = allOrderedIndices(order);
  if (azkar === AZKAR) return all;
  let byOrder = shownCache.get(azkar);
  if (!byOrder) {
    byOrder = new WeakMap();
    shownCache.set(azkar, byOrder);
  }
  const hit = byOrder.get(all);
  if (hit) return hit;
  const out = all.filter((i) => !azkar[i].hidden);
  byOrder.set(all, out);
  return out;
}

const essentialCache = new WeakMap<readonly Zikr[], WeakMap<readonly number[], readonly number[]>>();

/** The essentials, in the user's order. */
export function essentialIndices(azkar: readonly Zikr[] = AZKAR, order: readonly string[] = []): readonly number[] {
  const all = orderedIndices(order, azkar);
  let byOrder = essentialCache.get(azkar);
  if (!byOrder) {
    byOrder = new WeakMap();
    essentialCache.set(azkar, byOrder);
  }
  const hit = byOrder.get(all);
  if (hit) return hit;
  const out = all.filter((i) => azkar[i].essential);
  byOrder.set(all, out);
  return out;
}

/** What the reader goes through: everything, or the essentials («مستعجل؟»). */
export function visibleIndices(essentialOnly: boolean, azkar: readonly Zikr[] = AZKAR, order: readonly string[] = []): readonly number[] {
  return essentialOnly ? essentialIndices(azkar, order) : orderedIndices(order, azkar);
}

/** Moves one zikr a place earlier (-1) or later (+1) in the user's order. */
export function moveInOrder(order: readonly string[], id: string, step: -1 | 1): string[] {
  const ids = allOrderedIndices(order).map((i) => AZKAR[i].id);
  const at = ids.indexOf(id);
  const to = at + step;
  if (at < 0 || to < 0 || to >= ids.length) return cleanOrder(ids);
  [ids[at], ids[to]] = [ids[to], ids[at]];
  return cleanOrder(ids);
}

/** Stars or unstars one zikr. The last essential stays: «مستعجل؟» is never empty. */
export function toggleEssential(azkar: readonly Zikr[], id: string): string[] | null {
  const current = azkar.filter((z) => z.essential).map((z) => z.id);
  const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
  if (next.length === 0) return cleanEssentials(current);
  return cleanEssentials(next);
}
