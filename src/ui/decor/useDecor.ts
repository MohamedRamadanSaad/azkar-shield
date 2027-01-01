/** What of «الإعلانات والزينة» shows now, and the celebration's turn. */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { DEFAULT_NOTICES, isShown, type Decor, type MovingWords } from '../../domain/decor';
import { dateKey } from '../../domain/sessions';
import { decor as store } from '../../services/decor';

/** How long home has been up before the day's celebration begins. */
export const PARTY_AFTER_MS = 700;

/** The decoration where it is on and its days are these; null otherwise. */
export function useDecorNow(on: boolean, now: Date): Decor | null {
  const s = useSyncExternalStore(store.subscribe, store.get);
  const d = s.notices.decor;
  if (s.trial) return d.on ? d : DEFAULT_NOTICES.decor;
  return on && s.ready && isShown(d, now) ? d : null;
}

export function useWordsNow(now: Date): MovingWords | null {
  const s = useSyncExternalStore(store.subscribe, store.get);
  return s.ready && isShown(s.notices.words, now) ? s.notices.words : null;
}

/** Asks the site at the opening and whenever the app is in front again. */
export function useDecorFresh(): void {
  useEffect(() => {
    void store.refresh();
    const sub = AppState.addEventListener('change', (x) => {
      if (x === 'active') void store.refresh();
    });
    return () => sub.remove();
  }, []);
}

/**
 * The celebration: by itself once a day when nothing is in its way (`busy`), at each press on the lantern, and at each
 * «تجربة الزينة». `waiting` while the day's own is still to come, so that the tour comes after it.
 */
export function useParty(d: Decor | null, now: Date, busy: boolean) {
  const s = useSyncExternalStore(store.subscribe, store.get);
  const [on, setOn] = useState(false);
  const day = dateKey(now);
  const waiting = !!d && d.party === 'daily' && s.partyDay !== day;
  useEffect(() => {
    if (!waiting || busy || on) return undefined;
    const timer = setTimeout(() => {
      store.partied(day);
      setOn(true);
    }, PARTY_AFTER_MS);
    return () => clearTimeout(timer);
  }, [waiting, busy, on, day]);
  const asked = useRef(s.asked);
  useEffect(() => {
    if (asked.current === s.asked) return;
    asked.current = s.asked;
    store.partied(day);
    setOn(true);
  }, [s.asked, day]);
  const start = useCallback(() => setOn(true), []);
  const end = useCallback(() => setOn(false), []);
  return { on: on && !!d, waiting: waiting && !on, start, end };
}
