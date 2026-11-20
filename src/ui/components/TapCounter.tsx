/** Big round counter button with a progress ring. */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { toArabicDigits } from '../../domain/arabic';
import { FONTS, type Palette } from '../theme';

interface Props {
  remaining: number;
  total: number;
  palette: Palette;
  onPress: () => void;
  size?: number;
}

const R = 50;
const CIRC = 2 * Math.PI * R;

export function TapCounter({ remaining, total, palette, onPress, size = 112 }: Props) {
  const done = remaining === 0;
  const offset = CIRC * (total === 0 ? 0 : remaining / total);
  return (
    <Pressable
      testID="tap-counter"
      accessibilityRole="button"
      accessibilityLabel={done ? 'تم، انتقل للذكر التالي' : `عدّ مرة، المتبقي ${toArabicDigits(remaining)}`}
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
        <Text testID="remaining" style={[styles.count, { color: palette.onAccent, fontSize: Math.round(size * 0.3), lineHeight: Math.round(size * 0.36) }]}>
          {done ? '✓' : toArabicDigits(remaining)}
        </Text>
        <Text style={[styles.hint, { color: palette.onAccent, fontSize: size < 100 ? 11 : 12 }]}>{done ? 'تم' : 'اضغط للعد'}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.96 }] },
  center: { alignItems: 'center' },
  count: { fontFamily: FONTS.bold, fontSize: 34, lineHeight: 40 },
  hint: { fontFamily: FONTS.regular, fontSize: 12 },
});
