/**
 * An eight-pointed star with a number in it, as printed mushaf indexes number the
 * suras (Mohamed's reference picture, 4 Dec). Gold outline, a soft fill of the
 * section colour, and the number in the colour itself.
 */
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { FONTS } from '../theme';

interface Props {
  readonly text: string;
  readonly color: string;
  readonly fill: string;
  readonly gold?: string;
  readonly size?: number;
  readonly testID?: string;
}

/** Path of an eight-pointed star (two squares) inside a `size` box. */
export function starPath(size: number): string {
  const c = size / 2;
  const r = size / 2;
  const ri = r * 0.78;
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI / 8) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : ri;
    pts.push(`${(c + rr * Math.cos(a)).toFixed(2)} ${(c + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}

export function StarNumber({ text, color, fill, gold = '#C2A04E', size = 46, testID }: Props) {
  const d = starPath(size - 2);
  return (
    <View testID={testID} style={[styles.box, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={StyleSheet.absoluteFill}>
        <Path d={d} transform="translate(1 1)" fill={fill} stroke={gold} strokeWidth={1.6} strokeLinejoin="round" />
        <Path d={starPath(size - 12)} transform="translate(6 6)" fill="none" stroke={color} strokeWidth={0.8} opacity={0.55} />
      </Svg>
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.num, { color, fontSize: size * 0.3, lineHeight: size * 0.42 }]}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  num: { fontFamily: FONTS.bold, textAlign: 'center', paddingHorizontal: 8 },
});
