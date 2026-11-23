/**
 * One shared clock for every gem's spin-and-shine, so dozens of gems cost one
 * native animation. It runs on the UI thread (native driver), pauses whenever
 * the app leaves the foreground, and each gem takes its turn by an offset, so
 * they twinkle one after another instead of all at once.
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, AppState, Easing } from 'react-native';

/** One full cycle: every gem spins once inside it. */
export const SPARKLE_CYCLE_MS = 9000;
/** Fraction of the cycle a single gem's spin takes. */
export const SPARKLE_WINDOW = 0.16;

interface SparkleCtx {
  value: Animated.Value;
  /** Gems register while mounted; the loop runs only when at least one is on screen. */
  register: () => () => void;
}

const SparkleContext = createContext<SparkleCtx | null>(null);

const TESTING = typeof process !== 'undefined' && !!process.env.JEST_WORKER_ID;

export function SparkleProvider({ children, enabled = !TESTING }: { children: ReactNode; enabled?: boolean }) {
  const value = useMemo(() => new Animated.Value(0), []);
  const count = useRef(0);
  const [visible, setVisible] = useState(0);
  const ctx = useMemo<SparkleCtx>(
    () => ({
      value,
      register: () => {
        count.current += 1;
        setVisible(count.current);
        return () => {
          count.current -= 1;
          setVisible(count.current);
        };
      },
    }),
    [value],
  );
  const running = enabled && visible > 0;
  useEffect(() => {
    if (!running) return undefined;
    let loop: Animated.CompositeAnimation | null = null;
    const start = () => {
      value.setValue(0);
      loop = Animated.loop(
        Animated.timing(value, { toValue: 1, duration: SPARKLE_CYCLE_MS, easing: Easing.linear, useNativeDriver: true }),
      );
      loop.start();
    };
    const stop = () => {
      loop?.stop();
      loop = null;
    };
    start();
    const sub = AppState.addEventListener?.('change', (s) => (s === 'active' ? start() : stop()));
    return () => {
      stop();
      sub?.remove();
    };
  }, [running, value]);
  return <SparkleContext.Provider value={enabled ? ctx : null}>{children}</SparkleContext.Provider>;
}

/** Spin (rotateY) and shine (opacity) for a gem at `offset` (0–1) in the cycle; null when animation is off. */
export function useSparkle(offset: number, active = true) {
  const ctx = useContext(SparkleContext);
  const value = active ? (ctx?.value ?? null) : null;
  useEffect(() => (active && ctx ? ctx.register() : undefined), [active, ctx]);
  return useMemo(() => {
    if (!value) return null;
    const o = ((offset % 1) + 1) % 1;
    const end = Math.min(o + SPARKLE_WINDOW, 0.999);
    const mid = (o + end) / 2;
    const input = o === 0 ? [0, mid, end, 1] : [0, o, mid, end, 1];
    const spin = value.interpolate({
      inputRange: input,
      outputRange: o === 0 ? ['0deg', '180deg', '360deg', '360deg'] : ['0deg', '0deg', '180deg', '360deg', '360deg'],
    });
    const shine = value.interpolate({
      inputRange: input,
      outputRange: o === 0 ? [0, 1, 0, 0] : [0, 0, 1, 0, 0],
    });
    return { spin, shine };
  }, [value, offset]);
}
