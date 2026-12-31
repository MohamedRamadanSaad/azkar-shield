/** The title of a dhikr in the app language, with the evening wording when it differs. */
import { AZKAR } from '../data/azkar';
import { zikrTranslation } from '../data/azkarI18n';
import type { Lang, SessionKind, Zikr } from '../domain/types';

/** `own`: the list with the user's own azkar, whose names are his. */
export function zikrTitle(index: number, kind: SessionKind, lang: Lang, own?: readonly Zikr[]): string {
  const zikr = AZKAR[index] ?? own?.[index];
  if (!zikr) return '';
  const tr = zikrTranslation(zikr.id, lang);
  if (tr) return kind === 'e' && tr.title.e ? tr.title.e : tr.title.m;
  return kind === 'e' && zikr.title.e ? zikr.title.e : zikr.title.m;
}
