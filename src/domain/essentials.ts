/**
 * The essential azkar (marked with the sapphire; «مستعجل؟» shows only them)
 * and the user's reading order. Both are kept by zikr id in the settings:
 * - order: the ids in the user's order ([] keeps the book's order, BOOK_ORDER);
 * - essentials: the ids the user starred (null keeps the marked ones).
 * Everything stored (progress, records, make-ups) stays indexed like AZKAR;
 * only what is shown, and in what order, follows these choices.
 */
import { AZKAR } from '../data/azkar';
import { ownSlot } from './ownIds';
import type { Zikr } from './types';

const INDEX_OF = new Map(AZKAR.map((z, i) => [z.id, i]));
/**
 * The ids shown first, before the rest in AZKAR's order: the opening line (z00, Mohamed 20 Dec)
 * is read first but stored last, so the indices of everything saved before it stay the same.
 */
const FIRST_IDS: readonly string[] = ['z00'];
/** The book's reading order, by id. */
export const BOOK_ORDER: readonly string[] = [...FIRST_IDS, ...AZKAR.map((z) => z.id).filter((id) => !FIRST_IDS.includes(id))];
/** AZKAR indices in the book's reading order. */
export const ALL_INDICES: readonly number[] = BOOK_ORDER.map((id) => INDEX_OF.get(id)!);
export const ESSENTIAL_INDICES: readonly number[] = ALL_INDICES.filter((i) => AZKAR[i].essential);
const DEFAULT_ESSENTIAL_IDS = AZKAR.filter((z) => z.essential).map((z) => z.id);

/** An id's place in the whole list: the book's azkar, then the user's own (u1, u2, …), which may no longer exist. */
const indexOf = (id: string): number | undefined => INDEX_OF.get(id) ?? (ownSlot(id) >= 0 ? AZKAR.length + ownSlot(id) : undefined);

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Known ids, each once, every zikr present; [] when it is the book's order. */
export function cleanOrder(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of raw) if (typeof id === 'string' && indexOf(id) !== undefined && !seen.has(id)) (seen.add(id), out.push(id));
  if (out.length === 0) return [];
  // An order saved before a zikr existed: the opening goes first, any other new one last.
  const lead = FIRST_IDS.filter((id) => !seen.has(id));
  for (const id of BOOK_ORDER) if (!seen.has(id) && !lead.includes(id)) out.push(id);
  const full = [...lead, ...out];
  return sameList(full, BOOK_ORDER) ? [] : full;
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
  const list = cleanOrder(order).map((id) => indexOf(id)!);
  const out = list.length === 0 ? ALL_INDICES : list;
  orderCache.set(order, out);
  return out;
}

/** The whole list of the order screen: the switched-off ones too, and the user's own azkar where he put them (last, at first). */
export function listIndices(order: readonly string[], azkar: readonly Zikr[]): readonly number[] {
  const all = allOrderedIndices(order);
  const seen = new Set(all);
  return [...all, ...azkar.map((_, i) => i).filter((i) => i >= AZKAR.length && !seen.has(i))].filter((i) => i < azkar.length && azkar[i].id !== '');
}

/** AZKAR indices in the user's reading order, without the azkar switched off. */
export function orderedIndices(order: readonly string[] = [], azkar: readonly Zikr[] = AZKAR): readonly number[] {
  const all = allOrderedIndices(order);
  if (azkar === AZKAR && all === ALL_INDICES) return all;
  let byOrder = shownCache.get(azkar);
  if (!byOrder) {
    byOrder = new WeakMap();
    shownCache.set(azkar, byOrder);
  }
  const hit = byOrder.get(all);
  if (hit) return hit;
  // A list without the user's own azkar (the statistics, the widgets) leaves them out.
  const out = listIndices(order, azkar).filter((i) => !azkar[i].hidden);
  byOrder.set(all, out);
  return out;
}

const boardCache = new WeakMap<readonly number[], readonly number[]>();

/**
 * The medallions of a board (home, widget, the strip, the end of a session): the azkar in reading
 * order without the opening line, which is not a narrated dhikr: no medallion, no count (the
 * widget's board stays 8 by 4).
 */
export function boardIndices(order: readonly string[] = [], azkar: readonly Zikr[] = AZKAR): readonly number[] {
  return counted(orderedIndices(order, azkar));
}

/** The given indices without the opening line: the azkar that are counted, owed and shown as medals. */
export function counted(indices: readonly number[]): readonly number[] {
  const hit = boardCache.get(indices);
  if (hit) return hit;
  const out = indices.filter((i) => AZKAR[i]?.kind !== 'opening');
  boardCache.set(indices, out);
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

const quickCache = new WeakMap<readonly number[], readonly number[]>();
/**
 * What the reader goes through: everything, or the essentials («مستعجل؟»). The opening line leads the short
 * list too (Mohamed, 29 Dec: «ده من الأساسيات»): read, not counted, so nothing is asked of him for it.
 */
export function visibleIndices(essentialOnly: boolean, azkar: readonly Zikr[] = AZKAR, order: readonly string[] = []): readonly number[] {
  if (!essentialOnly) return orderedIndices(order, azkar);
  const short = essentialIndices(azkar, order);
  let out = quickCache.get(short);
  if (!out) quickCache.set(short, (out = orderedIndices(order, azkar).filter((i) => azkar[i].essential || azkar[i].kind === 'opening')));
  return out;
}

/** Moves one zikr a place earlier (-1) or later (+1) in the user's order. */
export function moveInOrder(order: readonly string[], id: string, step: -1 | 1): string[] {
  const ids = allOrderedIndices(order).filter((i) => i < AZKAR.length).map((i) => AZKAR[i].id);
  return moveToSeat(ids, id, ids.indexOf(id) + step);
}

/** Puts one zikr in the given place of the list shown (its ids, in order); the others close up behind it. Out of the list, nothing moves. */
export function moveToSeat(shown: readonly string[], id: string, seat: number): string[] {
  const ids = [...shown];
  const at = ids.indexOf(id);
  if (at < 0 || seat < 0 || seat >= ids.length) return cleanOrder(ids);
  ids.splice(at, 1);
  ids.splice(seat, 0, id);
  return cleanOrder(ids);
}

/** Stars or unstars one zikr. The last essential stays: «مستعجل؟» is never empty. */
export function toggleEssential(azkar: readonly Zikr[], id: string): string[] | null {
  const current = azkar.filter((z) => z.essential).map((z) => z.id);
  const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
  if (next.length === 0) return cleanEssentials(current);
  return cleanEssentials(next);
}
