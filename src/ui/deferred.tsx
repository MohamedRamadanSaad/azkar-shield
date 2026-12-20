/**
 * A page opens at once, and its heavy parts come in right after (Mohamed, 20 Dec: «ننقل على
 * الصفحة وبعدين يظهر إن الكمبوننت بيتحمل زي فيسبوك»). The light part of a page draws with the
 * tap; the heavy parts start once that first draw is on screen and the phone is idle (at most the
 * page's opening motion later; the motion itself runs natively, so it keeps moving meanwhile), then
 * come in one per frame so the phone keeps answering touches. A part still waiting after a
 * short moment shows <Loading> in its place; one ready sooner shows no placeholder at all.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SCREEN_MS } from './motion';
import { Loading } from './components/Loading';

/** Off in tests (jest.setup.js sets __NO_DEFER__), where a page should be complete at once; its own test turns it on. */
let forced: boolean | null = null;
export const deferral = {
  /** Read when a page first draws, so a gallery or test can set __NO_DEFER__ before it renders. */
  get on(): boolean {
    return forced ?? !(globalThis as { __NO_DEFER__?: boolean }).__NO_DEFER__;
  },
  set on(v: boolean) {
    forced = v;
  },
};

/** How long a part may be missing before its placeholder shows (no flash for a quick part). */
export const LOADING_AFTER_MS = 120;

/**
 * The page's stage: 0 on the first draw, then one more each frame after the page's opening motion,
 * up to `count`. With deferral off, `count` at once.
 */
export function useStaged(count: number): number {
  const [stage, setStage] = useState(() => (deferral.on ? 0 : count));
  const target = useRef(count);
  target.current = count;
  useEffect(() => {
    if (!deferral.on) return;
    let alive = true;
    let frame: number | null = null;
    const step = () => {
      if (!alive) return;
      setStage((s) => {
        const next = Math.min(target.current, s + 1);
        if (next < target.current) frame = requestAnimationFrame(step);
        return next;
      });
    };
    const begin = () => {
      if (alive) frame = requestAnimationFrame(step);
    };
    const idle = (globalThis as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const cancelIdle = (globalThis as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
    // After the first draw has reached the screen (one frame), when the phone is idle.
    let idleId: number | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const first = requestAnimationFrame(() => {
      if (idle) idleId = idle(begin, { timeout: SCREEN_MS });
      else timer = setTimeout(begin, 16);
    });
    return () => {
      alive = false;
      cancelAnimationFrame(first);
      if (idleId !== null) cancelIdle?.(idleId);
      if (timer) clearTimeout(timer);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, []);
  return stage;
}

/** True once `ms` have passed since the first draw (the placeholder's delay). */
export function useLate(ms: number = LOADING_AFTER_MS): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(id);
  }, [ms]);
  return late;
}

/** A heavy part of a page: its children once `ready`, its placeholder meanwhile (after a short moment). */
export function Deferred({ ready, height, radius, testID, children }: { ready: boolean; height: number; radius?: number; testID?: string; children: ReactNode }) {
  const late = useLate();
  if (ready) return <>{children}</>;
  return late ? <Loading height={height} radius={radius} testID={testID} /> : null;
}

/** A placeholder for a real wait (a page read from the database): nothing for a short moment, then <Loading>. */
export function LoadingSoon({ height, radius, testID }: { height: number; radius?: number; testID?: string }) {
  const late = useLate();
  return late ? <Loading height={height} radius={radius} testID={testID} /> : null;
}
