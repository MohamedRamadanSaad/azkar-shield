/**
 * The app's calm motion, in one place (Mohamed, 14 Dec: «انيميشن في كل التطبيق حلوه وهاديه» like
 * the calendar fold). Two pieces:
 * - softLayout(): call just before a state change that moves, shows or hides parts of a screen;
 *   the next layout glides there in 260 ms instead of jumping.
 * - ScreenFade: each page fades and rises 10 pt into place when it opens.
 * Both stay still when the phone asks for reduced motion.
 */
import { createElement, useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, LayoutAnimation, StyleSheet } from 'react-native';
import { useReducedMotion } from './useBreath';

export const SOFT_MS = 260;
export const SCREEN_MS = 280;
export const SCREEN_RISE = 10;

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

/** A page that fades in and rises gently when it opens. Give it a key per page. */
export function ScreenFade({ children, testID }: { children: ReactNode; testID?: string }) {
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
  const translateY = p.interpolate({ inputRange: [0, 1], outputRange: [SCREEN_RISE, 0] });
  return createElement(Animated.View, { testID, style: [styles.fill, { opacity: p, transform: [{ translateY }] }] }, children);
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
