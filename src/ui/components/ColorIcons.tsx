/**
 * Coloured icons for the Quran entries, so the More grid is not only line
 * icons: «القرآن الكريم» is a green bound mushaf with a gold frame and rosette,
 * «ورد الختمة» the same mushaf open with a gold ribbon. Original drawings.
 */
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { FONTS } from '../theme';

/**
 * «القرآن الكريم» as Mohamed asked (5 Dec): a closed mushaf with the title written on
 * its cover in the Quran typeface. Arabic inside an SVG falls apart on Android, so the
 * words are a normal Text laid over the drawn cover. `color` tints the cover (the
 * section's green in the tab bar); the title and frame stay gold.
 */
export function MushafCoverIcon({ size = 28, color = '#1E6B45', title = 'القرآن\nالكريم' }: { size?: number; color?: string; title?: string }) {
  // The words fit the framed panel (x 18–46, y 10–54 of 64): a size that leaves «القرآن» inside
  // it, and the text shrinks further if a font draws wider (Mohamed, 15 Dec: the name ran off the cover).
  const fontSize = Math.max(4, size * 0.145);
  return (
    <View style={{ width: size, height: size }} accessible={false}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Path d="M16 9 h33 a4 4 0 0 1 4 4 v40 a4 4 0 0 1 -4 4 h-33 z" fill="#F3ECD6" />
        <Path d="M50 11 v42M52 12 v40" stroke="#D9CDA8" strokeWidth={1} />
        <Rect x={9} y={6} width={41} height={52} rx={4} fill={color} />
        <Rect x={9} y={6} width={6} height={52} rx={3} fill="rgba(0,0,0,0.28)" />
        <Rect x={18} y={10} width={28} height={44} rx={2.5} fill="none" stroke="#E2C66E" strokeWidth={1.8} />
        <Path d="M32 10.5 l3 3 -3 3 -3 -3 zM32 47.5 l3 3 -3 3 -3 -3 z" fill="#E2C66E" />
      </Svg>
      <View style={coverStyles.words} pointerEvents="none">
        <Text allowFontScaling={false} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6} style={[coverStyles.title, { fontSize, lineHeight: fontSize * 1.3 }]}>{title}</Text>
      </View>
    </View>
  );
}

const coverStyles = StyleSheet.create({
  // Exactly over the cover's framed panel, by left and right: the drawing does not mirror in
  // Arabic, so start/end padding put the words over the spine and off the cover there.
  words: { position: 'absolute', left: '29%', width: '42%', top: '17%', height: '66%', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  title: { fontFamily: FONTS.quranBold, color: '#F4DF9A', textAlign: 'center', includeFontPadding: false, writingDirection: 'rtl' },
});

export function QuranColorIcon({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path d="M14 10 h34 a4 4 0 0 1 4 4 v38 a4 4 0 0 1 -4 4 h-34 z" fill="#F3ECD6" />
      <Path d="M48 12 v42" stroke="#D9CDA8" strokeWidth={1} />
      <Path d="M50 13 v40" stroke="#D9CDA8" strokeWidth={1} />
      <Rect x={10} y={8} width={38} height={48} rx={4} fill="#1E6B45" />
      <Rect x={10} y={8} width={7} height={48} rx={3} fill="#134B30" />
      <Rect x={20} y={13} width={23} height={38} rx={2} fill="none" stroke="#D6B45A" strokeWidth={1.6} />
      <Rect x={22.5} y={15.5} width={18} height={33} rx={1.5} fill="none" stroke="#D6B45A" strokeWidth={0.8} strokeDasharray="1.6 1.4" />
      <G transform="translate(31.5 32)">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <Ellipse key={a} cx={0} cy={-6.5} rx={2.6} ry={5.4} transform={`rotate(${a})`} fill="#E9CF7A" stroke="#B8902F" strokeWidth={0.6} />
        ))}
        <Circle r={3.2} fill="#1E6B45" stroke="#E9CF7A" strokeWidth={1} />
      </G>
    </Svg>
  );
}

export function WirdColorIcon({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path d="M6 16 C16 12 26 13 32 18 C38 13 48 12 58 16 V50 C48 46 38 47 32 52 C26 47 16 46 6 50 Z" fill="#1E6B45" />
      <Path d="M9 18 C17 15 25 16 31 20 V48 C25 45 17 44 9 46 Z" fill="#FBF7E9" />
      <Path d="M55 18 C47 15 39 16 33 20 V48 C39 45 47 44 55 46 Z" fill="#FBF7E9" />
      <G stroke="#9DB3A3" strokeWidth={1.3} strokeLinecap="round">
        <Path d="M13 24 h14M13 29 h14M13 34 h14M13 39 h10" />
        <Path d="M37 24 h14M37 29 h14M37 34 h14M41 39 h10" />
      </G>
      <Path d="M42 10 h8 v20 l-4 -3 l-4 3 z" fill="#D6B45A" stroke="#B8902F" strokeWidth={0.8} />
    </Svg>
  );
}
