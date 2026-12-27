/**
 * The book's pages, loaded the first time they are needed (they are several megabytes,
 * so they are not part of the app's start). Arabic always; English for the other languages.
 */
import type { RiyadhPage } from '../domain/riyadh';

let ar: Map<number, RiyadhPage> | null = null;
let en: Map<number, RiyadhPage> | null = null;
let arList: readonly RiyadhPage[] | null = null;

/* eslint-disable @typescript-eslint/no-require-imports */
export function riyadhArabic(): readonly RiyadhPage[] {
  if (!arList) arList = (require('./riyadh') as { RIYADH_PAGES: RiyadhPage[] }).RIYADH_PAGES;
  return arList;
}

export function riyadhPage(page: number, lang: 'ar' | 'en'): RiyadhPage | undefined {
  if (lang === 'ar') {
    if (!ar) ar = new Map(riyadhArabic().map((p) => [p.p, p]));
    return ar.get(page);
  }
  if (!en) en = new Map((require('./riyadh.en') as { RIYADH_PAGES: RiyadhPage[] }).RIYADH_PAGES.map((p) => [p.p, p]));
  return en.get(page);
}
/** Whether the chapters answer at once: read before in this run. */
export const riyadhReady = (lang: 'ar' | 'en'): boolean => (lang === 'ar' ? !!ar : !!en);
/* eslint-enable @typescript-eslint/no-require-imports */
