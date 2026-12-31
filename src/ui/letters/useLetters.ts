/** The mail's store for the pages, with the calls that need the app's language. */
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { minutesOf, type Letter } from '../../domain/letters';
import { comma, GREG_MONTHS, WEEKDAYS, type Fmt } from '../../i18n/format';
import { LETTERS_TEXT, type LettersText } from '../../i18n/letters';
import { lettersStore, type LettersState } from '../../services/letters';
import { deferral } from '../deferred';
import { useUi } from '../useUi';

/** «قراءة دقيقتين», «فيديو», or both. */
export const tellOf = (l: Letter, w: LettersText, f: Fmt): string =>
  [l.video ? w.video : '', l.body.length ? w.minutes(minutesOf(l), f.num(minutesOf(l))) : ''].filter(Boolean).join(comma(f.lang));

/** How long after home opens the site is asked: not while the page is being drawn. */
export const ASK_AFTER_MS = 3000;

export function useLetters(ask: 'now' | 'later' | 'no') {
  const s: LettersState = useSyncExternalStore(lettersStore.subscribe, lettersStore.get, lettersStore.get);
  const { lang, f } = useUi();
  const w = LETTERS_TEXT[lang];
  const refresh = useCallback((force = true) => lettersStore.refresh(force, w.title), [w.title]);
  useEffect(() => {
    if (ask === 'no') return;
    if (ask === 'now' || !deferral.on) return void refresh(ask === 'now');
    const t = setTimeout(() => void refresh(false), ASK_AFTER_MS);
    return () => clearTimeout(t);
  }, [ask, refresh]);
  /** «الخميس ٣١ ديسمبر». */
  const day = (iso: string) => {
    const d = new Date(iso);
    return { weekday: WEEKDAYS[lang][d.getDay()], n: f.num(d.getDate()), month: GREG_MONTHS[lang][d.getMonth()] };
  };
  const dated = (iso: string) => {
    const d = day(iso);
    return `${d.weekday} ${d.n} ${d.month}`;
  };
  return { ...s, w, refresh, day, dated };
}
