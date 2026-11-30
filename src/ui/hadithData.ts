/**
 * The encyclopedia's data is large (thousands of explained hadiths), so it is
 * loaded on first use, when the «الأحاديث» tab opens, not at app start.
 */
import { buildIndex, type Hadith, type HadithCategory, type HadithIndex } from '../domain/hadith';

export interface HadithData {
  readonly hadiths: readonly Hadith[];
  readonly categories: readonly HadithCategory[];
  readonly roots: readonly HadithCategory[];
  readonly index: HadithIndex;
  readonly meta: { readonly version: string; readonly updated: string; readonly source: string; readonly url: string };
}

let cached: HadithData | null = null;

export function hadithData(): HadithData {
  if (!cached) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const m = require('../data/hadeethenc') as typeof import('../data/hadeethenc');
    const index = buildIndex(m.HADITHS, m.HADITH_CATEGORIES);
    cached = {
      hadiths: m.HADITHS,
      categories: m.HADITH_CATEGORIES,
      roots: index.children.get(0) ?? [],
      index,
      meta: m.HADEETHENC,
    };
  }
  return cached;
}

/** The encyclopedia's page for a hadith. */
export const hadithUrl = (id: number) => `https://hadeethenc.com/ar/browse/hadith/${id}`;
