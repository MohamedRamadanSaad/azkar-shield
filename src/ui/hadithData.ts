/**
 * The encyclopedia's data is large (thousands of explained hadiths), so it is
 * loaded on first use, when the «الأحاديث» tab opens, not at app start. The
 * translation for the app language is loaded the same way, only that one.
 */
import { buildIndex, type Hadith, type HadithCategory, type HadithIndex, type HadithTranslations } from '../domain/hadith';
import type { Lang } from '../domain/types';

export interface HadithData {
  readonly hadiths: readonly Hadith[];
  readonly categories: readonly HadithCategory[];
  readonly roots: readonly HadithCategory[];
  readonly index: HadithIndex;
  readonly meta: { readonly version: string; readonly updated: string; readonly source: string; readonly url: string };
  /** The encyclopedia's translation in the app language; null in Arabic. */
  readonly tr: HadithTranslations | null;
}

interface Translated {
  readonly TRANSLATION: { readonly lang: string; readonly version: string; readonly updated: string; readonly url: string };
  readonly CATEGORY_TITLES: HadithTranslations['categoryTitles'];
  readonly HADITHS: HadithTranslations['hadiths'];
}

// Metro needs each file named in full, so one require per language.
/* eslint-disable @typescript-eslint/no-require-imports */
const LOADERS: Readonly<Record<Exclude<Lang, 'ar'>, () => Translated>> = {
  en: () => require('../data/hadeethenc.en'),
  fr: () => require('../data/hadeethenc.fr'),
  de: () => require('../data/hadeethenc.de'),
  pt: () => require('../data/hadeethenc.pt'),
  ur: () => require('../data/hadeethenc.ur'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

const cache = new Map<Lang, HadithData>();

export function hadithTranslation(lang: Lang): HadithTranslations | null {
  if (lang === 'ar') return null;
  const m = LOADERS[lang]();
  return { ...m.TRANSLATION, categoryTitles: m.CATEGORY_TITLES, hadiths: m.HADITHS };
}

export function hadithData(lang: Lang = 'ar'): HadithData {
  const hit = cache.get(lang);
  if (hit) return hit;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const m = require('../data/hadeethenc') as typeof import('../data/hadeethenc');
  const tr = hadithTranslation(lang);
  // Topic titles in the app language where the encyclopedia has them, Arabic otherwise.
  const categories = tr ? m.HADITH_CATEGORIES.map((c) => ({ ...c, title: tr.categoryTitles[c.id] || c.title })) : m.HADITH_CATEGORIES;
  const index = buildIndex(m.HADITHS, categories);
  const data: HadithData = {
    hadiths: m.HADITHS,
    categories,
    roots: index.children.get(0) ?? [],
    index,
    meta: m.HADEETHENC,
    tr,
  };
  cache.set(lang, data);
  return data;
}

/** Whether `hadithData` answers at once: read before in this run. */
export const hadithReady = (lang: Lang): boolean => cache.has(lang);

/** The encyclopedia's page for a hadith, in the app language when it has a translation of it. */
export const hadithUrl = (id: number, lang: Lang = 'ar', translated = false) =>
  `https://hadeethenc.com/${translated && lang !== 'ar' ? lang : 'ar'}/browse/hadith/${id}`;
