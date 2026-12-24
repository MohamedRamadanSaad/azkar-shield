/**
 * A long list on a page that is prepared while hidden (shell/KeptTabs) must be put in its place when
 * the page is shown. The list draws its rows around the place it should open at, but it scrolls there
 * once only; when that happens while the page is hidden there is nothing to scroll, and the page
 * opened empty: the rows were far below (Mohamed, 24 Dec: «أول ما أفتح التطبيق القرآن فاضي»).
 *
 * So the place is ours: each time the page is shown the list is sent there until it says it arrived.
 */
import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/** Waits between tries; one is enough on a phone that is not busy. */
const TRIES = [0, 32, 64, 120, 200, 350];
interface Scrollable {
  scrollToOffset(p: { offset: number; animated?: boolean }): void;
}

export function useKeptScroll(list: RefObject<Scrollable | null>, start: number) {
  const at = useRef(start);
  const shown = useRef(false);
  /** The list is where we think it is; until then what it reports is not the reader's own scroll. */
  const sure = useRef(start <= 0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const place = useCallback(() => {
    clearTimeout(timer.current);
    const next = (n: number) => {
      if (sure.current) return;
      if (n === TRIES.length) {
        sure.current = true;
        return;
      }
      timer.current = setTimeout(() => {
        if (sure.current) return;
        // One point aside every other time, so a list already there answers too.
        list.current?.scrollToOffset({ offset: at.current + (n % 2), animated: false });
        next(n + 1);
      }, TRIES[n]);
    };
    next(0);
  }, [list]);

  useEffect(() => {
    shown.current = true;
    place();
    return () => {
      shown.current = false;
      clearTimeout(timer.current);
      sure.current = at.current <= 0;
    };
  }, [place]);

  return useMemo(
    () => ({
      /** Another place to open at, now or when the page is shown. */
      moveTo: (offset: number) => {
        at.current = offset;
        sure.current = false;
        if (shown.current) place();
      },
      /** The reader moves the list himself. */
      free: () => {
        sure.current = true;
      },
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (!shown.current) return;
        const y = e.nativeEvent.contentOffset.y;
        if (sure.current) at.current = y;
        else if (Math.abs(y - at.current) <= 2) sure.current = true;
      },
    }),
    [place],
  );
}
