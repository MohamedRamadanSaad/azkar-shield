/**
 * Lock beside the counter. Open: a tap anywhere on the zikr card counts.
 * Closed: only the counter counts. The shackle morphs between the two shapes
 * (same path commands, numbers interpolated), lifting free on the left as it
 * opens and dropping back into the body as it closes.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { MIN_TOUCH, type Palette } from '../theme';
import { useReducedMotion } from '../useBreath';

/** Shackle numbers, closed (both legs in the body) and open (lifted, left leg free). */
const CLOSED = [8, 11, 7.5, 8, 5.29, 9.79, 3.5, 12, 3.5, 14.21, 3.5, 16, 5.29, 16, 7.5, 11];
const OPEN = [8, 8, 5, 8, 2.79, 9.79, 1, 12, 1, 14.21, 1, 16, 2.79, 16, 5, 11];
export const MORPH_MS = 260;

const r = (n: number) => Math.round(n * 100) / 100;

/** Shackle path at t (0 closed → 1 open); values past 1 overshoot a little. */
export function shacklePath(t: number): string {
  const v = CLOSED.map((c, i) => r(c + (OPEN[i] - c) * t));
  return `M${v[0]} ${v[1]} V${v[2]} C${v[3]} ${v[4]} ${v[5]} ${v[6]} ${v[7]} ${v[8]} C${v[9]} ${v[10]} ${v[11]} ${v[12]} ${v[13]} ${v[14]} V${v[15]}`;
}

interface Props {
  open: boolean;
  onToggle: () => void;
  palette: Palette;
  label: string;
  hint: string;
  size?: number;
  testID?: string;
}

export function LockToggle({ open, onToggle, palette, label, hint, size = MIN_TOUCH, testID = 'tap-lock' }: Props) {
  const target = open ? 1 : 0;
  const morph = useRef(new Animated.Value(target)).current;
  const [t, setT] = useState(target);
  const still = useReducedMotion();
  useEffect(() => {
    const id = morph.addListener(({ value }) => setT(value));
    return () => morph.removeListener(id);
  }, [morph]);
  useEffect(() => {
    if (still) {
      morph.setValue(target);
      return;
    }
    Animated.spring(morph, { toValue: target, useNativeDriver: false, speed: 16, bounciness: 9 }).start();
  }, [target, still, morph]);

  const ink = open ? palette.onAccent : palette.ink;
  const icon = Math.round(size * 0.55);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: open }}
      onPress={onToggle}
      hitSlop={6}
      style={({ pressed }) => [styles.btn, { width: size, height: size, borderRadius: size / 2, backgroundColor: open ? palette.accent : palette.card }, pressed && styles.pressed]}
    >
      <Svg width={icon} height={icon} viewBox="0 0 24 24">
        <Path testID={`${testID}-shackle`} d={shacklePath(t)} fill="none" stroke={ink} strokeWidth={2.2} strokeLinecap="round" />
        <Rect x={5} y={11} width={14} height={10} rx={2.6} fill={ink} />
        <Circle cx={12} cy={16} r={1.5} fill={open ? palette.accent : palette.card} />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.75, transform: [{ scale: 0.94 }] },
});
