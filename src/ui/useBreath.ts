/**
 * A slow, calm breathing value (0 → 1 → 0) for things that should draw the eye
 * while the azkar time runs out: the lamp, the countdown, the closing prayer
 * and the shield. It runs on the native driver and stays still under reduced
 * motion or when inactive.
 */
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Easing } from 'react-native';
import { shapeOf, useClock, type Moving } from './cycle';

export const BREATH_MS = 1600;
/** Lowest opacity of flashing text: dim enough to notice, never gone. */
export const FLASH_DIM = 0.4;

export function useReducedMotion(): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    let alive = true;
    (AccessibilityInfo.isReduceMotionEnabled?.() ?? Promise.resolve(false)).then((r) => alive && setStill(r)).catch(() => undefined);
    // The setting can change while a screen is open; follow it.
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (r: boolean) => alive && setStill(r));
    return () => {
      alive = false;
      sub?.remove();
    };
  }, []);
  return still;
}

const BREATH = shapeOf([[0, 0], [0.5, 1], [1, 0]], Easing.inOut(Easing.sin));
export function useBreath(active: boolean): Moving {
  const still = useReducedMotion();
  const clock = useClock(active && !still, 2 * BREATH_MS);
  return useMemo(() => clock.interpolate(BREATH), [clock]);
}

/** Opacity for flashing text: full at rest, dimming at the top of each breath. */
export function flashOpacity(breath: Moving) {
  return breath.interpolate({ inputRange: [0, 1], outputRange: [1, FLASH_DIM] });
}
