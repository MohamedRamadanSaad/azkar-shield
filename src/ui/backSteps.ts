/**
 * Steps inside one page that back must undo before it leaves the page (a tab of the teacher's
 * circle, a card being changed). The phone's back button and the header's arrow both ask here first,
 * so they agree (Mohamed, 23 Dec: «الرجوع يرجعني للصفحة اللي قبل كده»).
 */
import { useEffect, useLayoutEffect, useRef } from 'react';

const steps: { current: () => void }[] = [];

/** While `on`, back calls `undo` instead of leaving the page. */
export function useBackStep(on: boolean, undo: () => void): void {
  const latest = useRef(undo);
  latest.current = undo;
  useEffect(() => {
    if (!on) return;
    steps.push(latest);
    return () => void steps.splice(steps.lastIndexOf(latest), 1);
  }, [on]);
}

/**
 * A sheet while it is open: back closes it, once the steps opened inside it are undone one by one (Mohamed, 27 Dec:
 * «أي رجوع يرجع للصفحة اللي كنت عليها قبل دي مباشرة»). Taken before the page's own effects, so a step opened with
 * the sheet stands above it.
 */
export function useSheetStep(open: boolean, close: () => void): void {
  const latest = useRef(close);
  latest.current = close;
  useLayoutEffect(() => {
    if (!open) return;
    steps.push(latest);
    return () => void steps.splice(steps.lastIndexOf(latest), 1);
  }, [open]);
}

/** Undoes the last step of the page shown; false when there is none. */
export function takeBackStep(): boolean {
  const last = steps[steps.length - 1];
  last?.current();
  return !!last;
}
