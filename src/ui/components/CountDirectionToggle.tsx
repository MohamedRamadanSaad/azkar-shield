/**
 * Button beside the counter that flips how its number reads: counting down
 * to zero (the default) or counting up to the target. The icon morphs between
 * the two: three bars that step down or up, and an arrow that turns to match.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { MIN_TOUCH, type Palette } from '../theme';
import { useReducedMotion } from '../useBreath';

export type CountDirection = 'down' | 'up';

/** Bar heights at t (0 = counting down: tall to short, 1 = counting up: short to tall). */
export function barHeights(t: number): number[] {
  const down = [13, 9, 5];
  return down.map((h, i) => Math.round((h + (down[2 - i] - h) * t) * 100) / 100);
}

/** Arrow at t: points down at 0 and up at 1, through a flat midpoint. */
export function arrowPath(t: number): string {
  const r = (n: number) => Math.round(n * 100) / 100;
  const tipY = r(19 - 14 * t);
  const tailY = r(5 + 14 * t);
  const wingY = r(tipY + (t < 0.5 ? -4 : 4) * Math.abs(1 - 2 * t));
  return `M20 ${tailY} V${tipY} M17 ${wingY} L20 ${tipY} L23 ${wingY}`;
}

interface Props {
  direction: CountDirection;
  onToggle: () => void;
  palette: Palette;
  label: string;
  hint: string;
  size?: number;
  testID?: string;
}

export function CountDirectionToggle({ direction, onToggle, palette, label, hint, size = MIN_TOUCH, testID = 'count-direction' }: Props) {
  const target = direction === 'up' ? 1 : 0;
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
    Animated.spring(morph, { toValue: target, useNativeDriver: false, speed: 14, bounciness: 6 }).start();
  }, [target, still, morph]);

  const up = direction === 'up';
  const ink = up ? palette.onAccent : palette.ink;
  const icon = Math.round(size * 0.58);
  const heights = barHeights(t);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: up }}
      onPress={onToggle}
      hitSlop={6}
      style={({ pressed }) => [styles.btn, { width: size, height: size, borderRadius: size / 2, backgroundColor: up ? palette.accent : palette.card }, pressed && styles.pressed]}
    >
      <Svg width={icon} height={icon} viewBox="0 0 24 24">
        {heights.map((h, i) => (
          <Rect key={i} testID={`${testID}-bar-${i}`} x={2 + i * 5} y={20 - h} width={3.4} height={h} rx={1.2} fill={ink} />
        ))}
        <Path testID={`${testID}-arrow`} d={arrowPath(t)} fill="none" stroke={ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.75, transform: [{ scale: 0.94 }] },
});
