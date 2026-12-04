/**
 * Searching the whole Quran by a word (Mohamed, 4 Dec: «البحث في الآيات مش موجود»).
 *
 * The 6236 ayahs are read once from the app's Quran text and kept folded in memory
 * (no marks, no small alifs; see foldArabic), so every keystroke searches a plain
 * array. The first search pays the one read (about a second on a phone).
 */
import type { QuranText } from '../services/quranText';
import { foldArabic } from './ayahPick';
import { refOf } from './wird';

export interface AyahHit {
  /** 0-based over the whole Quran. */
  readonly g: number;
  readonly sura: number;
  readonly aya: number;
  readonly page: number;
  readonly text: string;
}

export interface AyahSearch {
  readonly hits: readonly AyahHit[];
  /** How many matched beyond `hits`. */
  readonly more: number;
}

const TOTAL = 6236;
/** Fewer letters than this is not a word search. */
export const MIN_WORD = 2;
/** At most this many hits are listed; the rest are counted. */
export const MAX_HITS = 40;

const cache = new WeakMap<QuranText, Promise<{ g: number; sura: number; aya: number; page: number; text: string; folded: string }[]>>();

function corpus(quran: QuranText) {
  let p = cache.get(quran);
  if (!p) {
    p = quran.ayahs(Array.from({ length: TOTAL }, (_, i) => i)).then((rows) => rows.map((r) => ({ g: r.g, sura: r.sura, aya: r.aya, page: r.page, text: r.text, folded: foldArabic(r.text) })));
    p.catch(() => cache.delete(quran));
    cache.set(quran, p);
  }
  return p;
}

/** Whether `query` is a word search (letters only, at least MIN_WORD of them). */
export function isWordQuery(query: string): boolean {
  return /[\u0621-\u064A]/.test(query) && foldArabic(query).length >= MIN_WORD;
}

/** The ayahs containing the folded word, in mushaf order. */
export async function searchAyat(quran: QuranText, query: string, limit: number = MAX_HITS): Promise<AyahSearch> {
  if (!isWordQuery(query)) return { hits: [], more: 0 };
  const word = foldArabic(query);
  const all = await corpus(quran);
  const hits: AyahHit[] = [];
  let more = 0;
  for (const a of all) {
    if (!a.folded.includes(word)) continue;
    if (hits.length < limit) hits.push({ g: a.g, sura: a.sura, aya: a.aya, page: a.page, text: a.text });
    else more++;
  }
  return { hits, more };
}

/** Sura and ayah of a global index, for sources that give only `g`. */
export const placeOf = (g: number) => refOf(g);
