/**
 * The azkar the user adds himself (Mohamed, 31 Dec). They stand after the book's azkar in the list the reader and the
 * order screen go through, so nothing kept before (progress, records) changes its place. They are his own words: they
 * carry no reward and no source of ours, and they are never counted in the statistics, the missed azkar or the widgets,
 * which speak of the narrated azkar only.
 *
 * Each keeps its slot for good (u1, u2, …): a removed one leaves an empty slot, so today's counts of the others stay theirs.
 */
import { AZKAR } from '../data/azkar';
import { MAX_REPEAT, MIN_REPEAT, userAzkar } from './azkarCounts';
import { OWN_MAX, ownId, ownSlot } from './ownIds';
export { ownSlot };
import type { OwnDhikr, SessionKind, Zikr } from './types';

export const OWN_TEXT_MAX = 1200;
export const OWN_NAME_MAX = 40;

export type OwnSlots = readonly (OwnDhikr | null)[];

const one = (raw: unknown, slot: number): OwnDhikr | null => {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<OwnDhikr>;
  const text = typeof o.text === 'string' ? o.text.trim().slice(0, OWN_TEXT_MAX) : '';
  if (!text) return null;
  const n = Math.floor(Number(o.count));
  return {
    id: ownId(slot),
    name: (typeof o.name === 'string' && o.name.trim() ? o.name.trim() : shortName(text)).slice(0, OWN_NAME_MAX),
    text,
    count: Number.isFinite(n) ? Math.max(MIN_REPEAT, Math.min(MAX_REPEAT, n)) : 1,
    when: o.when === 'm' || o.when === 'e' ? o.when : 'both',
    essential: o.essential === true,
    off: o.off === true,
    ...(typeof o.source === 'string' && o.source ? { source: o.source.slice(0, 160) } : {}),
    ...(o.ayah === true ? { ayah: true } : {}),
  };
};

/** What was saved, each in its slot; empty slots at the end are dropped. */
export function cleanOwn(raw: unknown): OwnSlots {
  if (!Array.isArray(raw)) return NONE;
  const out = raw.slice(0, OWN_MAX).map(one);
  while (out.length > 0 && out[out.length - 1] === null) out.pop();
  return out.length === 0 ? NONE : out;
}
const NONE: OwnSlots = [];

const marks = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
/** Its first words, without their vowels: the name offered for it. */
export const shortName = (text: string): string => text.replace(marks, '').replace(/[^\p{L}\s]/gu, ' ').trim().split(/\s+/).slice(0, 4).join(' ');
/** A chapter's title as a name: whole words, as many as the name holds. */
export const titleName = (title: string): string => {
  const words = title.replace(marks, '').trim().split(/\s+/);
  while (words.length > 1 && words.join(' ').length > OWN_NAME_MAX) words.pop();
  return words.join(' ').slice(0, OWN_NAME_MAX);
};

/** Puts it in its slot, or in the first empty one; the same list when there is no room. */
export function putOwn(own: OwnSlots, d: Omit<OwnDhikr, 'id'> & { id?: string }): OwnSlots {
  const free = own.findIndex((x) => x === null);
  const slot = d.id ? ownSlot(d.id) : free >= 0 ? free : own.length;
  if (slot < 0 || slot >= OWN_MAX) return own;
  const next: (OwnDhikr | null)[] = [...own];
  next[slot] = { ...d, id: ownId(slot) };
  return cleanOwn(Array.from(next, (x) => x ?? null));
}
export const changeOwn = (own: OwnSlots, id: string, change: Partial<OwnDhikr>): OwnSlots => cleanOwn(own.map((x) => (x && x.id === id ? { ...x, ...change } : x)));
export const dropOwn = (own: OwnSlots, id: string): OwnSlots => cleanOwn(own.map((x) => (x && x.id === id ? null : x)));
export const ownCount = (own: OwnSlots): number => own.filter(Boolean).length;

/** The slots whose words are no longer the same: their counts of today begin again. */
export const changedSlots = (was: OwnSlots, now: OwnSlots): number[] =>
  Array.from({ length: Math.max(was.length, now.length) }, (_, i) => i).filter((i) => (was[i]?.text ?? '') !== (now[i]?.text ?? ''));

const EMPTY: Zikr = { id: '', icon: 'quill', essential: false, kind: 'own', repeat: 0, title: { m: '' }, text: { m: '' }, hidden: true };
const asZikr = (d: OwnDhikr | null, kind?: SessionKind): Zikr => {
  if (!d) return EMPTY;
  const off = d.off || (kind !== undefined && d.when !== 'both' && d.when !== kind);
  return { id: d.id, icon: 'quill', essential: d.essential && !off, kind: 'own', repeat: off ? 0 : d.count, title: { m: d.name }, text: { m: d.text }, ...(d.source ? { notice: d.source } : {}), ...(d.ayah ? { ayah: true } : {}), ...(off ? { hidden: true } : {}) };
};

type Chosen = Parameters<typeof userAzkar>[0] & { readonly own: OwnSlots };
const cache = new WeakMap<readonly Zikr[], WeakMap<OwnSlots, Map<string, readonly Zikr[]>>>();

/** The book's azkar as the user has them, then his own: what the reader goes through in this session (any, without `kind`). */
export function allAzkar(s: Chosen, kind?: SessionKind): readonly Zikr[] {
  const book = userAzkar(s);
  if (s.own.length === 0) return book;
  let byOwn = cache.get(book);
  if (!byOwn) cache.set(book, (byOwn = new WeakMap()));
  let byKind = byOwn.get(s.own);
  if (!byKind) byOwn.set(s.own, (byKind = new Map()));
  const key = kind ?? '';
  let list = byKind.get(key);
  if (!list) byKind.set(key, (list = [...book, ...s.own.map((d) => asZikr(d, kind))]));
  return list;
}

export const ownAt = (slot: number): number => AZKAR.length + slot;

