/**
 * The app's calm motion, in one place (Mohamed, 14 Dec: «انيميشن في كل التطبيق حلوه وهاديه» like
 * the calendar fold). Two pieces:
 * - softLayout(): call just before a state change that moves, shows or hides parts of a screen;
 *   the next layout glides there in 260 ms instead of jumping.
 * - ScreenFade: each page fades in as it opens (Mohamed, 20 Dec, option «أ»): a page opened from
 *   another slides 10 pt in the reading direction, back slides the other way, and a tab or a
 *   finished page only fades. 240 ms, easing out.
 * Both stay still when the phone asks for reduced motion.
 */
import { createElement, useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, LayoutAnimation, StyleSheet } from 'react-native';
import { useReducedMotion } from './useBreath';

export const SOFT_MS = 260;
export const SCREEN_MS = 240;
/** How far a page slides in, in points. */
export const SCREEN_SHIFT = 10;

/** How a page comes in: from a page before it, back to it, or in place (a tab, a finished page). */
export type PageMove = 'forward' | 'back' | 'fade';

/**
 * The move between two navigation states. `hint` names a tab switch or a finished page, which
 * only fade; otherwise a longer trail is a page opened, a shorter one a step back.
 */
export function pageMoveOf(prev: { history: readonly unknown[] }, next: { history: readonly unknown[] }, hint?: 'tab' | 'replace' | null): PageMove {
  if (hint) return 'fade';
  if (next.history.length > prev.history.length) return 'forward';
  if (next.history.length < prev.history.length) return 'back';
  return 'fade';
}

/**
 * Where the page starts, in points along x. Forward, it comes from the side a line of text runs
 * towards (the left in Arabic, the right otherwise); back, from the other side.
 */
export function pageShift(move: PageMove, rtl: boolean): number {
  if (move === 'fade') return 0;
  const towardsText = rtl ? -SCREEN_SHIFT : SCREEN_SHIFT;
  return move === 'forward' ? towardsText : -towardsText;
}

let reduced = false;
try {
  AccessibilityInfo.isReduceMotionEnabled?.()
    ?.then((r) => {
      reduced = r;
    })
    .catch(() => undefined);
  AccessibilityInfo.addEventListener?.('reduceMotionChanged', (r: boolean) => {
    reduced = r;
  });
} catch {
  // Not available here (tests, web): motion stays on.
}

/** Glide the next layout change (move, show, hide) instead of jumping to it. */
export function softLayout(): void {
  if (reduced) return;
  LayoutAnimation.configureNext(LayoutAnimation.create(SOFT_MS, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
}

/** A page that fades in, and slides a little when it is opened or left for, as it opens. Give it a key per page. */
export function ScreenFade({ children, testID, move = 'fade', rtl = false }: { children: ReactNode; testID?: string; move?: PageMove; rtl?: boolean }) {
  const still = useReducedMotion();
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {
      p.setValue(1);
      return;
    }
    const run = Animated.timing(p, { toValue: 1, duration: SCREEN_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [p, still]);
  // Fixed for the page's life: a later change of language does not replay it.
  const from = useRef(pageShift(move, rtl)).current;
  const translateX = p.interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
  // One layer while it fades: faded part by part, each white card showed its shadow through as a grey box.
  return createElement(Animated.View, { testID, needsOffscreenAlphaCompositing: true, style: [styles.fill, { opacity: p, transform: [{ translateX }] }] }, children);
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
