/**
 * Big round counter button with a progress ring. When the count is done, a
 * drawn check (rounded strokes, not a font glyph) pops in on a soft disc.
 */
import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { FONTS, type Palette } from '../theme';

interface Props {
  remaining: number;
  total: number;
  palette: Palette;
  onPress: () => void;
  size?: number;
  /** Localized texts. */
  labels: { tap: string; done: string; tapA11y: (left: number) => string; doneA11y: string; num: (n: number) => string };
  /** Counts up without a target (extra dhikr). */
  open?: boolean;
  /** Show how many are done (counting up to the target) instead of how many are left. */
  countUp?: boolean;
  /** "of 7", under the number while counting up. */
  ofLabel?: (total: string) => string;
  testID?: string;
}

const R = 50;
const CIRC = 2 * Math.PI * R;

export function TapCounter({ remaining, total, palette, onPress, size = 112, labels, open = false, countUp = false, ofLabel, testID = 'tap-counter' }: Props) {
  const done = !open && remaining === 0;
  const up = countUp && !open;
  const offset = open ? CIRC : CIRC * (total === 0 ? 0 : remaining / total);
  const pop = useRef(new Animated.Value(done ? 1 : 0)).current;
  useEffect(() => {
    if (done) {
      pop.setValue(0.4);
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 12 }).start();
    }
  }, [done, pop]);
  const mark = Math.round(size * 0.34);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={done ? labels.doneA11y : labels.tapA11y(remaining)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: palette.accent },
        pressed && styles.pressed,
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 112 112" style={StyleSheet.absoluteFill}>
        <Circle cx={56} cy={56} r={R} fill="none" stroke={palette.onAccent} strokeOpacity={0.25} strokeWidth={5} />
        <Circle
          cx={56}
          cy={56}
          r={R}
          fill="none"
          stroke={palette.onAccent}
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={`${CIRC} ${CIRC}`}
          strokeDashoffset={offset}
          transform="rotate(-90 56 56)"
        />
      </Svg>
      <View style={styles.center}>
        {done ? (
          <Animated.View testID="done-check" style={{ transform: [{ scale: pop }] }}>
            <Svg width={mark} height={mark} viewBox="0 0 24 24">
              <Circle cx={12} cy={12} r={11} fill={palette.onAccent} fillOpacity={0.16} />
              <Path d="M7.2 12.4l3.2 3.2 6.4-6.8" fill="none" stroke={palette.onAccent} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Animated.View>
        ) : (
          <Text testID="remaining" allowFontScaling={false} style={[styles.count, { color: palette.onAccent, fontSize: Math.round(size * 0.3), lineHeight: Math.round(size * 0.42) }]}>
            {labels.num(up ? total - remaining : remaining)}
          </Text>
        )}
        <Text maxFontSizeMultiplier={1.1} numberOfLines={1} adjustsFontSizeToFit style={[styles.hint, { color: palette.onAccent, fontSize: size < 100 ? 11 : 12 }]}>{done ? labels.done : up && ofLabel ? ofLabel(labels.num(total)) : labels.tap}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.96 }] },
  center: { alignItems: 'center', gap: 2 },
  count: { fontFamily: FONTS.bold, fontSize: 34, lineHeight: 40 },
  hint: { fontFamily: FONTS.regular, fontSize: 12 },
});
