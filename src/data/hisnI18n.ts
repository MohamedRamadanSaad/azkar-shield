/**
 * «حصن المسلم» in the app's language: Urdu has its own edition of the book, with each dhikr's meaning
 * under the Arabic. In the other languages the book is shown in Arabic, as before.
 */
import type { HisnChapter, HisnTranslation } from '../domain/hisn';
import type { Lang } from '../domain/types';

/** The chapters in `lang` by their number, or null where the book has none. Read only when it is asked for: it is a large file. */
export function hisnBook(lang: Lang): Readonly<Record<number, HisnTranslation>> | null {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return lang === 'ur' ? (require('./hisn.ur') as typeof import('./hisn.ur')).HISN_UR : null;
}

export const hisnTitle = (chapter: HisnChapter, lang: Lang): string => hisnBook(lang)?.[chapter.id]?.title ?? chapter.title;
