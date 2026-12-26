/** Riyad as-Salihin's headings and hadiths in the app's language: Arabic as printed, the app's Urdu, or the site's English. */
import type { RiyadhTocEntry } from '../domain/riyadh';
import { bareTitle } from '../domain/riyadh';
import type { Lang } from '../domain/types';
import { RIYADH_BOOKS_EN, RIYADH_TITLES_EN } from './riyadhToc';
import { RIYADH_BOOKS_UR, RIYADH_TITLES_UR } from './riyadhTocUr';

export const riyadhTitle = (e: Pick<RiyadhTocEntry, 'p' | 't'>, lang: Lang): string =>
  lang === 'ur' ? (RIYADH_TITLES_UR[e.p] ?? bareTitle(e.t)) : bareTitle(lang === 'ar' ? e.t : (RIYADH_TITLES_EN[e.p] ?? e.t));

export const riyadhBookName = (book: string, lang: Lang): string => (lang === 'ur' ? RIYADH_BOOKS_UR[book] : lang === 'ar' ? book : RIYADH_BOOKS_EN[book]) ?? book;

/** The Encyclopedia's hadith whose Urdu stands under a hadith of the book, by its number in the book. */
export function riyadhUrdu(n: number): number | undefined {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require('./riyadhUr') as typeof import('./riyadhUr')).RIYADH_UR[n];
}
