/**
 * The libraries of «المكتبة الصوتية» (Mohamed, 2 Jan 2027): a side menu with «المكتبة القرآنية»، «المكتبة الفقهية» and
 * «الابتهالات», each with its tags under it; beside his own clips stands every audio of دار الإسلام in the app's language
 * («اياك تسيب حاجه»), in the libraries its subjects need. What the app asks for is their index (the site's scripts/audio):
 * names and addresses. The sound is heard from their server, as it is there.
 */
import type { Clip } from './clips';
import type { Lang } from './types';

export const LIBS = [
  { id: 'q', color: '#047857', icon: 'libQuran' },
  { id: 'f', color: '#B45309', icon: 'libFiqh' },
  { id: 'i', color: '#7C3AED', icon: 'moon' },
  { id: 'a', color: '#1D4ED8', icon: 'libCreed' },
  { id: 's', color: '#0F766E', icon: 'libSunnah' },
  { id: 'h', color: '#9F1239', icon: 'libSirah' },
  { id: 'm', color: '#4D7C0F', icon: 'libHeart' },
  { id: 'k', color: '#86198F', icon: 'libKhutba' },
  { id: 'l', color: '#0369A1', icon: 'libLessons' },
  { id: 'g', color: '#475569', icon: 'libVarious' },
] as const;
export type LibId = (typeof LIBS)[number]['id'];

/** Where he is in it: a library, a tag of it, an item of many parts; or «علاماتي». */
export interface ClipsAt {
  readonly lib: LibId | 'marks';
  readonly tag?: string;
  readonly item?: number;
}
export const CLIPS_HOME: ClipsAt = { lib: 'q' };

/** A tag: its name as دار الإسلام has it, or none for the kinds of full recitations, which the app names. */
export interface LibTag { readonly id: string; readonly n: number; readonly t?: string }
export interface LibIndex { readonly id: LibId; readonly n: number; readonly tags: readonly LibTag[] }
/** One of their items: a single sound has its address (`u`); one of many parts says how many (`n`). */
export interface LibItem { readonly id: number; readonly t: string; readonly a: string; readonly g: readonly string[]; readonly s: number; readonly u?: string; readonly n?: number }
export interface LibParts { readonly d: string; readonly p: readonly (readonly [name: string, secs: number, address: string])[] }

const AT = 'https://d1.islamhouse.com/data/';
const typeOf = (u: string) => (/\.mp4$/i.test(u) ? 'audio/mp4' : 'audio/mpeg');
/** An item's own number here: its heart is put on it. */
export const theirId = (item: number): string => `ih${item}`;
/** One of دار الإسلام's: it is not in the list of his clips, so that list has no say on it. */
export const isTheirs = (id: string): boolean => /^ih\d/.test(id);

export const itemClip = (x: LibItem): Clip => ({ id: theirId(x.id), name: x.t, about: x.a, secs: x.s, type: typeOf(x.u ?? ''), ...(x.u ? { url: AT + x.u } : {}) });
export const partClips = (item: number, title: string, parts: LibParts['p']): Clip[] =>
  parts.map(([name, secs, u], i) => ({ id: `${theirId(item)}x${i + 1}`, name, about: title, secs, type: typeOf(u), url: AT + u }));

const isList = (v: unknown): v is readonly Record<string, unknown>[] => Array.isArray(v) && v.every((x) => x !== null && typeof x === 'object');
/** What came, or null when it is not what it should be: a page of a hotel's network, say. */
export const cleanIndex = (v: unknown): LibIndex[] | null => (isList(v) && v.every((x) => typeof x.id === 'string' && isList(x.tags)) ? (v as unknown as LibIndex[]).filter((x) => LIBS.some((l) => l.id === x.id)) : null);
export const cleanItems = (v: unknown): LibItem[] | null => (isList(v) && v.every((x) => typeof x.id === 'number' && typeof x.t === 'string' && Array.isArray(x.g)) ? (v as unknown as LibItem[]) : null);
export const cleanParts = (v: unknown): LibParts | null => {
  const o = (v ?? {}) as { d?: unknown; p?: unknown };
  return Array.isArray(o.p) && o.p.every((x) => Array.isArray(x) && typeof x[0] === 'string' && typeof x[2] === 'string') ? { d: typeof o.d === 'string' ? o.d : '', p: o.p as unknown as LibParts['p'] } : null;
};

/**
 * A sound's own page at سبيل المؤمنين, which he sends to others (Mohamed, 2 Jan 2027): it opens where he found it, with it first.
 * `item`: the whole of an item of many parts. Theirs are looked for in the list of the app's language (`in`).
 */
export function soundLink(id: string, at: ClipsAt, lang: Lang, item?: number): string {
  const [, , part] = /^ih(\d+)(x\d+)?$/.exec(id) ?? [];
  const of = item ?? (part ? Number(/\d+/.exec(id)?.[0]) : undefined);
  const q = [item ? '' : `sound=${id}`, at.lib === 'marks' ? '' : `lib=${at.lib}`, at.tag ? `tag=${at.tag}` : '', of ? `item=${of}` : '', isTheirs(id) ? `in=${lang}` : ''];
  return `https://sabil-elmomneen.org/audio?${q.filter(Boolean).join('&')}`;
}

/** The index's files: the libraries, one library's items, and one item's parts. */
export const indexPath = (lang: Lang, at?: ClipsAt): string => (at?.item ? `${lang}/p/${at.item}` : at ? `${lang}/${at.lib}` : lang);
