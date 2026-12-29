/**
 * An amount out of a book of the library (Mohamed, 29 Dec 2026: «يحدد مثلا أبيات من كتاب موجود في المكتبة»), beside
 * the Quran's ayahs: a wird, a recitation or a contest's branch. A poem is counted by its verses, a book of pages by
 * its pages, and a book of words by its chapters.
 */
import { JAZARIYYA, TUHFA } from '../data/tajweedMatn';
import type { Ayah } from './academy';
import type { BookChapter, LibraryBook } from './library';

export type PartUnit = 'v' | 'p' | 'c';
export interface BookPart {
  readonly id: number;
  readonly name: string;
  readonly unit: PartUnit;
  readonly from: number;
  readonly to: number;
}
/** What is to be learnt: of the Quran, or of a book, and then the ayahs say nothing. */
export interface Amount {
  readonly from: Ayah;
  readonly to: Ayah;
  readonly book?: BookPart;
}

/** The library's poems whose verses we hold: their numbers on the site, and how many verses. */
export const TUHFA_ID = 283121502;
export const JAZARIYYA_ID = 283121501;
export const WARAQAT_ID = 286768;
const VERSES: Readonly<Record<number, number>> = { [TUHFA_ID]: TUHFA.length, [JAZARIYYA_ID]: JAZARIYYA.length, [WARAQAT_ID]: 211 };

/** How a book is counted, and up to where. */
export function measureOf(b: LibraryBook): { readonly unit: PartUnit; readonly last: number } {
  if (VERSES[b.id]) return { unit: 'v', last: VERSES[b.id] };
  return b.kind === 'pages' ? { unit: 'p', last: b.pages } : { unit: 'c', last: b.toc.length };
}
/** The first of a book: ten verses, three pages, or a chapter. */
export function firstPart(b: LibraryBook): BookPart {
  const { unit, last } = measureOf(b);
  return { id: b.id, name: b.title.slice(0, 120), unit, from: 1, to: Math.min(last, unit === 'v' ? 10 : unit === 'p' ? 3 : 1) };
}
export const validPart = (p: BookPart, last: number) => Number.isInteger(p.from) && Number.isInteger(p.to) && p.from >= 1 && p.to >= p.from && p.to <= last;

export type Verse = readonly [string, string];
/** A poem's verses, of the app itself; null for one that is read from the library's file. */
export const heldVerses = (id: number): readonly Verse[] | null => (id === TUHFA_ID ? TUHFA : id === JAZARIYYA_ID ? JAZARIYYA : null)?.map(([a, b]): Verse => [a, b]) ?? null;
/** The verses of a book of words, without the marks of its footnotes and the numbers some begin with. */
export const versesIn = (chapters: readonly BookChapter[]): Verse[] =>
  chapters.flatMap((c) => c.b.flatMap((x): Verse[] => (x[0] === 'v' ? [[bare(x[1]), bare(x[2])]] : [])));
const bare = (s: string) => s.replace(/⟦\d+⟧/g, '').replace(/^\s*[٠-٩\d]+\s*\.\s*/, '').trim();
