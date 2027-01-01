/**
 * Strings of flags that the wind moves. One clock turns for all of them, on the phone's own thread: each flag lifts and turns
 * by what the wave is at its place, so the wind is seen passing along the string.
 */
import { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { DecorMotion, DecorShape } from '../../domain/decor';
import { useReducedMotion } from '../useBreath';
import { Hanging, Lantern, LanternGlow } from './art';

/** The wave comes round to where it began after this long. */
export const WIND_MS = 16_000;
const STEPS = 64;
const FORCE: Readonly<Record<DecorMotion, number>> = { breeze: 1, strong: 1.75, still: 0 };
const IN = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);
const TURN = 2 * Math.PI;

export interface Rope {
  readonly from: readonly [number, number];
  readonly to: readonly [number, number];
  /** How much its middle hangs. */
  readonly sag: number;
  /** A flag's width and height. */
  readonly w: number;
  readonly h: number;
  /** The first flag of the six. */
  readonly k: number;
  /** Lanterns in place of flags, 0 to 1 along it. */
  readonly lamps?: readonly number[];
}

/** The clock of the wind: 0 to 1, again and again. It stands still under «تقليل الحركة». */
export function useWind(moving: boolean): Animated.Value {
  const clock = useRef(new Animated.Value(0.1, { useNativeDriver: Platform.OS !== 'web' })).current;
  const still = useReducedMotion();
  useEffect(() => {
    if (!moving || still) {
      clock.setValue(0.1);
      return undefined;
    }
    clock.setValue(0);
    const loop = Animated.loop(Animated.timing(clock, { toValue: 1, duration: WIND_MS, easing: Easing.linear, useNativeDriver: true, isInteraction: false }));
    loop.start();
    return () => loop.stop();
  }, [moving, still, clock]);
  return clock;
}

/** What the wave is at a place, at each step of the clock: whole turns only, so the end meets the beginning. */
const gust = (u: number) => 0.68 + 0.32 * Math.sin(TURN * u) * Math.sin(TURN * 2 * u + 1);
const lift = (u: number, at: number) => (Math.sin(TURN * 6 * u - at) * 0.62 + Math.sin(TURN * 9 * u - at * 1.7) * 0.28) * gust(u);
const turnOf = (clock: Animated.Value, f: (u: number) => number) => clock.interpolate({ inputRange: IN, outputRange: IN.map((u) => `${f(u).toFixed(2)}deg`) });

/** Where each flag of a string hangs, and how the string leans there. */
export function placesOn(r: Rope): readonly { x: number; y: number; lean: number; lamp: boolean }[] {
  const len = Math.hypot(r.to[0] - r.from[0], r.to[1] - r.from[1]);
  const n = Math.max(1, Math.round(len / (r.w * 1.08)));
  const at = (u: number) => [r.from[0] + (r.to[0] - r.from[0]) * u, r.from[1] + (r.to[1] - r.from[1]) * u + 4 * r.sag * u * (1 - u)] as const;
  return Array.from({ length: n }, (_, i) => {
    const u = (i + 0.5) / n;
    const half = (0.5 * r.w) / len;
    const a = at(Math.max(0, u - half));
    const b = at(Math.min(1, u + half));
    const [x, y] = at(u);
    return { x, y, lean: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, lamp: (r.lamps ?? []).some((q) => Math.abs(q - u) < 0.5 / n) };
  });
}
const cord = (r: Rope) => {
  const mx = (r.from[0] + r.to[0]) / 2;
  const my = (r.from[1] + r.to[1]) / 2 + 2 * r.sag;
  return `M${r.from[0]} ${r.from[1]}Q${mx} ${my} ${r.to[0]} ${r.to[1]}`;
};

const One = memo(function One({ clock, force, x, y, lean, w, h, k, shape, lamp }: { clock: Animated.Value; force: number; x: number; y: number; lean: number; w: number; h: number; k: number; shape: DecorShape; lamp: boolean }) {
  const at = x * 0.028 + y * 0.01;
  const cloth = shape === 'khayamiya' && !lamp;
  // Cloth lifts towards the eye and twists; what is hard swings on its thread.
  const transform = useMemo(
    () =>
      cloth
        ? [{ perspective: 240 }, { rotateZ: turnOf(clock, (u) => lean + force * (2.5 + 5 * lift(u, at))) }, { rotateX: turnOf(clock, (u) => Math.min(58, force * (14 + 26 * lift(u, at)))) }, { rotateY: turnOf(clock, (u) => force * 13 * lift(u, at + 1.3)) }]
        : [{ rotateZ: turnOf(clock, (u) => force * (1.5 + 8 * Math.sin(TURN * 5 * u - at) * gust(u))) }],
    [clock, force, lean, at, cloth],
  );
  const tall = lamp ? h * 1.7 : h;
  const wide = lamp ? (tall * 26) / 61 : w;
  return (
    <Animated.View renderToHardwareTextureAndroid style={[styles.one, { left: x - wide / 2, top: y - 0.5, width: wide, height: tall, transform }]}>
      {lamp ? <View style={[styles.glow, { left: wide / 2 - tall * 0.6, top: tall * 0.6 - tall * 0.6 }]}><LanternGlow size={tall * 1.2} id={`r${k}`} /></View> : null}
      {lamp ? <Lantern h={tall} k={k} /> : <Hanging shape={shape} k={k} w={w} h={h} />}
    </Animated.View>
  );
});

/** The strings, in the place they are put in: their points are from its left and top, in every language. */
export const Bunting = memo(function Bunting({ ropes, shape, motion, clock, width, height, line, cordWidth = 1.3 }: { ropes: readonly Rope[]; shape: DecorShape; motion: DecorMotion; clock: Animated.Value; width: number; height: number; line: string; cordWidth?: number }) {
  const force = FORCE[motion];
  const sway = useMemo(() => ({
    transform: [
      { translateX: clock.interpolate({ inputRange: IN, outputRange: IN.map((u) => Number((force * 1.6 * Math.sin(TURN * 3 * u) * gust(u)).toFixed(3))) }) },
      { translateY: clock.interpolate({ inputRange: IN, outputRange: IN.map((u) => Number((force * 0.9 * Math.sin(TURN * 4 * u + 1)).toFixed(3))) }) },
    ],
  }), [clock, force]);
  return (
    <Animated.View pointerEvents="none" style={[styles.all, { width, height }, sway]}>
      <Svg width={width} height={height} style={styles.cord}>
        {ropes.map((r, i) => <Path key={i} d={cord(r)} fill="none" stroke={line} strokeWidth={cordWidth} strokeLinecap="round" />)}
      </Svg>
      {ropes.flatMap((r, i) => placesOn(r).map((p, n) => <One key={`${i}-${n}`} clock={clock} force={force} {...p} w={r.w} h={r.h} k={r.k + n} shape={shape} />))}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  all: { position: 'absolute', left: 0, top: 0, direction: 'ltr' },
  cord: { position: 'absolute', left: 0, top: 0 },
  one: { position: 'absolute', transformOrigin: 'top' },
  glow: { position: 'absolute' },
});
