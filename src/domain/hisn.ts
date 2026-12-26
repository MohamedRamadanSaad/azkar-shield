/**
 * حصن المسلم: the book's chapters (أبواب), each a list of adhkar with how many
 * times to say them and the book's reference (تخريج). The text is shown as
 * the book has it, in Arabic, whatever the app language.
 */
import { toWesternDigits } from './arabic';

export interface HisnItem {
  readonly text: string;
  readonly count: number;
  /** The book's reference, e.g. «البخاري ومسلم». */
  readonly ref: string;
}

export interface HisnChapter {
  /** 1-based, in the book's order. */
  readonly id: number;
  readonly title: string;
  readonly items: readonly HisnItem[];
}

/** A chapter in another language: its title, and beside each dhikr its meaning and reference (null: none). */
export interface HisnTranslation {
  readonly title: string;
  readonly items: readonly ({ readonly text: string; readonly ref: string } | null)[];
}

const DIACRITICS = /[ً-ْٰـ]/g;

/** For search: no diacritics, one alef, ة as ه, one yaa and one kaf (Urdu's «ی», «ک» and «ہ» too), Arabic-Indic digits as Latin. */
export function searchable(text: string): string {
  return toWesternDigits(text)
    .replace(DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىی]/g, 'ي')
    .replace(/ک/g, 'ك')
    .replace(/ہ/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Chapters that match the query in their title or any of their adhkar
 * (title matches first), in Arabic or in the translated book, keeping the book's order within each group.
 */
export function searchHisn(chapters: readonly HisnChapter[], query: string, book: Readonly<Record<number, HisnTranslation>> | null = null): readonly HisnChapter[] {
  const q = searchable(query);
  if (!q) return chapters;
  const byTitle: HisnChapter[] = [];
  const byText: HisnChapter[] = [];
  for (const c of chapters) {
    const tr = book?.[c.id];
    if (searchable(c.title).includes(q) || (tr && searchable(tr.title).includes(q)) || String(c.id) === q) byTitle.push(c);
    else if (c.items.some((z) => searchable(z.text).includes(q)) || tr?.items.some((z) => z && searchable(z.text).includes(q))) byText.push(c);
  }
  return [...byTitle, ...byText];
}

/** Known chapter ids, each once, in the order given (newest favourite last). */
export function cleanChapterIds(raw: unknown, total: number): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (const v of raw) if (Number.isInteger(v) && v >= 1 && v <= total && !out.includes(v)) out.push(v);
  return out;
}

export function toggleFavorite(favs: readonly number[], id: number): number[] {
  return favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id];
}
