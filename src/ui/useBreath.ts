/**
 * A slow, calm breathing value (0 → 1 → 0) for things that should draw the eye
 * while the azkar time runs out: the lamp, the countdown, the closing prayer
 * and the shield. It runs on the native driver and stays still under reduced
 * motion or when inactive.
 */
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';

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

export function useBreath(active: boolean): Animated.Value {
  const breath = useRef(new Animated.Value(0)).current;
  const still = useReducedMotion();
  useEffect(() => {
    if (!active || still) {
      breath.setValue(0);
      return;
    }
    breath.setValue(0);
    const half = (toValue: number) => Animated.timing(breath, { toValue, duration: BREATH_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([half(1), half(0)]));
    loop.start();
    return () => loop.stop();
  }, [active, still, breath]);
  return breath;
}

/** Opacity for flashing text: full at rest, dimming at the top of each breath. */
export function flashOpacity(breath: Animated.Value) {
  return breath.interpolate({ inputRange: [0, 1], outputRange: [1, FLASH_DIM] });
}
