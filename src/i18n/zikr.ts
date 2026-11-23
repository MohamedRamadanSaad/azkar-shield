/** The title of a dhikr in the app language, with the evening wording when it differs. */
import { AZKAR } from '../data/azkar';
import { AZKAR_EN } from '../data/azkarEn';
import type { Lang, SessionKind } from '../domain/types';

export function zikrTitle(index: number, kind: SessionKind, lang: Lang): string {
  const zikr = AZKAR[index];
  if (lang === 'en') {
    const en = AZKAR_EN[zikr.id];
    if (en) return kind === 'e' && en.title.e ? en.title.e : en.title.m;
  }
  return kind === 'e' && zikr.title.e ? zikr.title.e : zikr.title.m;
}
