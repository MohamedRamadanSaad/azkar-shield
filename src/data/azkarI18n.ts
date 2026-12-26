/** Translations of each dhikr's title, meaning and reward, per non-Arabic language (English when one is missing). */
import type { Lang } from '../domain/types';
import { AZKAR_DE } from './azkarDe';
import { AZKAR_EN, type ZikrEn } from './azkarEn';
import { AZKAR_FR } from './azkarFr';
import { AZKAR_PT } from './azkarPt';
import { AZKAR_UR } from './azkarUr';

export const AZKAR_TR: Readonly<Record<Exclude<Lang, 'ar'>, Readonly<Record<string, ZikrEn>>>> = {
  en: AZKAR_EN,
  fr: AZKAR_FR ?? AZKAR_EN,
  de: AZKAR_DE ?? AZKAR_EN,
  pt: AZKAR_PT ?? AZKAR_EN,
  ur: AZKAR_UR,
};

/** The translation for one dhikr in `lang`, or null in Arabic (the original is shown). */
export function zikrTranslation(id: string, lang: Lang): ZikrEn | null {
  if (lang === 'ar') return null;
  return AZKAR_TR[lang][id] ?? AZKAR_EN[id] ?? null;
}
