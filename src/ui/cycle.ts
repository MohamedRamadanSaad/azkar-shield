/**
 * A motion that never ends, as one piece that the phone repeats by itself: a clock from 0 to 1, and the shape read from it. Made of
 * pieces one after another (Animated.sequence), each piece that ended woke the app and drew that part of the page again; with a
 * bell, an envelope and three tiles moving on home that was several times a second (Mohamed, 2 Jan: «الأنيميشن بقت بطيئة»).
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform } from 'react-native';

export type Moving = Animated.AnimatedInterpolation<number>;
/** A moment of the cycle, 0 to 1, and the value at it. */
export type Stop = readonly [at: number, value: number];

const SAMPLES = 8;

/** The way through the stops, slow at each of them. The first and the last should be the same value, so that it goes round unseen. */
export function shapeOf(stops: readonly Stop[], ease: (t: number) => number = Easing.inOut(Easing.quad)): { inputRange: number[]; outputRange: number[] } {
  const inputRange = [stops[0]![0]];
  const outputRange = [stops[0]![1]];
  stops.slice(1).forEach(([at, value], i) => {
    const [from, was] = stops[i]!;
    const n = value === was ? 1 : SAMPLES;
    for (let k = 1; k <= n; k++) {
      inputRange.push(from + ((at - from) * k) / n);
      outputRange.push(was + (value - was) * (n === 1 ? 1 : ease(k / n)));
    }
  });
  return { inputRange, outputRange };
}

/** The clock: 0 to 1 over `ms`, again and again (or `times`), and 0 while `on` is false. A new `anew` begins it again. */
export function useClock(on: boolean, ms: number, times = -1, anew = 0): Animated.Value {
  const clock = useRef(new Animated.Value(0, { useNativeDriver: Platform.OS !== 'web' })).current;
  useEffect(() => {
    clock.setValue(0);
    if (!on) return undefined;
    const loop = Animated.loop(Animated.timing(clock, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true, isInteraction: false }), { iterations: times });
    loop.start();
    return () => loop.stop();
  }, [clock, on, ms, times, anew]);
  return clock;
}
