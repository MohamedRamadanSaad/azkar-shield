/**
 * A chapter number of حصن المسلم inside an eight-pointed star, like the
 * medallions elsewhere in the app. `solid` fills it (the open chapter).
 */
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { FONTS } from '../theme';

interface Props {
  label: string;
  size?: number;
  fill: string;
  stroke: string;
  ink: string;
}

export function HisnBadge({ label, size = 44, fill, stroke, ink }: Props) {
  return (
    <View style={[styles.box, { width: size, height: size }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 40 40" style={StyleSheet.absoluteFill}>
        <Rect x={9} y={9} width={22} height={22} rx={2} fill={fill} stroke={stroke} strokeWidth={1.5} />
        <Rect x={9} y={9} width={22} height={22} rx={2} fill={fill} stroke={stroke} strokeWidth={1.5} transform="rotate(45 20 20)" />
      </Svg>
      {/* The star's own colour behind the number, so it reads (and measures) against it. */}
      <View style={[styles.core, { backgroundColor: fill }]}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.num, { color: ink, fontSize: Math.round(size * 0.3) }]}>
          {label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  core: { maxWidth: '62%', borderRadius: 999, paddingHorizontal: 1 },
  num: { fontFamily: FONTS.bold, textAlign: 'center' },
});
