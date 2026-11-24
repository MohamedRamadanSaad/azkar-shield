/**
 * A short, gentle celebration: a few rockets rise and burst into gold and
 * sapphire sparks, then the layer removes itself. It is drawn over its
 * container without catching touches, runs entirely on the native driver,
 * plays once per mount, and is skipped when the system asks for reduced motion.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

export const SPARK_COLORS = ['#F2C94C', '#FFE08A', '#2F7BFF', '#8FBCFF', '#FFFFFF'] as const;

export interface Rocket {
  /** Launch x and burst point, as fractions of the container. */
  readonly x: number;
  readonly burstY: number;
  readonly delay: number;
  readonly radius: number;
  readonly color: string;
}

/** The fixed show: three rockets, left, right, then centre (no randomness, so it looks the same every time). */
export const ROCKETS: readonly Rocket[] = [
  { x: 0.28, burstY: 0.24, delay: 0, radius: 64, color: SPARK_COLORS[0] },
  { x: 0.74, burstY: 0.18, delay: 420, radius: 72, color: SPARK_COLORS[2] },
  { x: 0.5, burstY: 0.32, delay: 860, radius: 58, color: SPARK_COLORS[1] },
];

export const SPARKS_PER_BURST = 14;
const RISE_MS = 650;
const BURST_MS = 1150;
export const SHOW_MS = ROCKETS[ROCKETS.length - 1].delay + RISE_MS + BURST_MS;

/** Where spark i of a burst flies to, relative to the burst point (a little gravity pulls it down). */
export function sparkVector(i: number, radius: number): { dx: number; dy: number } {
  const angle = (i / SPARKS_PER_BURST) * Math.PI * 2 + (i % 2 ? 0.12 : 0);
  const r = radius * (i % 3 === 0 ? 1 : 0.82);
  return { dx: Math.cos(angle) * r, dy: Math.sin(angle) * r + radius * 0.35 };
}

type Props = { onDone?: () => void; testID?: string };

export function Fireworks({ onDone, testID = 'fireworks' }: Props) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [visible, setVisible] = useState(true);
  const rise = useRef(ROCKETS.map(() => new Animated.Value(0))).current;
  const burst = useRef(ROCKETS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    let alive = true;
    let anim: Animated.CompositeAnimation | null = null;
    const finish = () => {
      if (!alive) return;
      setVisible(false);
      onDone?.();
    };
    (AccessibilityInfo.isReduceMotionEnabled?.() ?? Promise.resolve(false))
      .catch(() => false)
      .then((reduce) => {
        if (!alive) return;
        if (reduce) return finish();
        anim = Animated.parallel(
          ROCKETS.map((r, i) =>
            Animated.sequence([
              Animated.delay(r.delay),
              Animated.timing(rise[i], { toValue: 1, duration: RISE_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
              Animated.timing(burst[i], { toValue: 1, duration: BURST_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
            ]),
          ),
        );
        anim.start(({ finished }) => finished && finish());
      });
    return () => {
      alive = false;
      anim?.stop();
    };
    // plays once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sparks = useMemo(() => Array.from({ length: SPARKS_PER_BURST }, (_, i) => i), []);
  if (!visible) return null;

  return (
    <View testID={testID} pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {size
        ? ROCKETS.map((r, ri) => {
            const x = r.x * size.w;
            const top = r.burstY * size.h;
            const travel = size.h - top;
            // the rocket: a small glowing streak that rises and fades as it bursts
            const trailY = rise[ri].interpolate({ inputRange: [0, 1], outputRange: [travel, 0] });
            const trailOpacity = Animated.multiply(
              rise[ri].interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 1] }),
              burst[ri].interpolate({ inputRange: [0, 0.15], outputRange: [1, 0], extrapolate: 'clamp' }),
            );
            const sparkOpacity = burst[ri].interpolate({ inputRange: [0, 0.05, 0.6, 1], outputRange: [0, 1, 0.9, 0] });
            const sparkScale = burst[ri].interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.4, 1.15, 0.5] });
            return (
              <View key={ri} style={[styles.origin, { left: x, top }]}>
                <Animated.View style={[styles.trail, { backgroundColor: r.color, opacity: trailOpacity, transform: [{ translateY: trailY }] }]} />
                {sparks.map((i) => {
                  const v = sparkVector(i, r.radius);
                  const color = i % 4 === 3 ? SPARK_COLORS[4] : i % 2 ? r.color : SPARK_COLORS[(ri + 1) % 4];
                  return (
                    <Animated.View
                      key={i}
                      style={[
                        styles.spark,
                        {
                          backgroundColor: color,
                          opacity: sparkOpacity,
                          transform: [
                            { translateX: burst[ri].interpolate({ inputRange: [0, 1], outputRange: [0, v.dx] }) },
                            { translateY: burst[ri].interpolate({ inputRange: [0, 1], outputRange: [0, v.dy] }) },
                            { scale: sparkScale },
                          ],
                        },
                      ]}
                    />
                  );
                })}
              </View>
            );
          })
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  origin: { position: 'absolute', width: 0, height: 0 },
  trail: { position: 'absolute', left: -1.5, top: -9, width: 3, height: 18, borderRadius: 2 },
  spark: { position: 'absolute', left: -3, top: -3, width: 6, height: 6, borderRadius: 3 },
});
