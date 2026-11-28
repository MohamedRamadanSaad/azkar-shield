/** The title of a dhikr in the app language, with the evening wording when it differs. */
import { AZKAR } from '../data/azkar';
import { zikrTranslation } from '../data/azkarI18n';
import type { Lang, SessionKind } from '../domain/types';

export function zikrTitle(index: number, kind: SessionKind, lang: Lang): string {
  const zikr = AZKAR[index];
  const tr = zikrTranslation(zikr.id, lang);
  if (tr) return kind === 'e' && tr.title.e ? tr.title.e : tr.title.m;
  return kind === 'e' && zikr.title.e ? zikr.title.e : zikr.title.m;
}
