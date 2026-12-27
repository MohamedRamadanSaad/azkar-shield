/**
 * Coloured icons for the Quran entries, so the More grid is not only line
 * icons: «القرآن الكريم» is the two words in a star (tab bar, mushaf header), the More entry a green
 * bound mushaf with a gold frame and rosette, «ورد الختمة» the same mushaf open with a gold ribbon. Original drawings.
 */
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { QURAN_ICON_STAR, QURAN_ICON_WORDS } from './quranIconPaths';

/**
 * «القرآن الكريم» as Mohamed picked it (20 Dec, design «أ»): the two words in Naskh inside an
 * eight-pointed star, like the hizb mark of the mushaf. The words are drawn outlines (Amiri Bold,
 * shaped once by scripts/icons/quran-icon.py), not Text, so their joining is the font's own on every
 * phone. One colour: `color` is the section's green in the tab bar, gold on the green pill.
 * Small sizes get a slightly heavier line so the words still read at 22–26 points.
 */
export function QuranStarIcon({ size = 28, color = '#1E6B45', testID }: { size?: number; color?: string; testID?: string }) {
  const small = size <= 30;
  return (
    <Svg testID={testID} width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Path d={QURAN_ICON_STAR} fill="none" stroke={color} strokeWidth={6} strokeLinejoin="round" />
      <Path d={QURAN_ICON_WORDS} fill={color} stroke={color} strokeWidth={small ? 1.5 : 0.8} strokeLinejoin="round" />
    </Svg>
  );
}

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

/** «مرقوم» (Mohamed's pick «ج. القلم», 27 Dec): a white meem in Ruqaa, its tail running off the edge, over a gold pen stroke on navy. */
export function MarqoomIcon({ size = 28 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.24, overflow: 'hidden' }}>
      <Svg width={size} height={size} viewBox="0 0 200 200" accessible={false}>
        <Rect width={200} height={200} fill="#1E3A66" />
        <Path d="M157.8 51.5Q158.9 45.3 155.5 42.7Q152 40.1 144.9 40.1Q144.1 40.1 143.8 40.1Q143.4 40.1 142.6 40.1Q136.8 40.1 133.1 41.2Q129.2 41.6 126.4 44.7Q124.9 46.2 123.4 48.5Q121.9 50.9 120.4 54.1L113.1 70.5Q106.9 72.4 100.4 74.1Q94 75.8 88 78Q79.6 80.8 73.6 84.1Q67.5 87.4 62.8 94.5Q59.2 103.1 56.6 114.1Q54 125.1 54 137.1Q54.2 149.1 55.6 159.9Q57 170.6 59.4 180.7Q61.7 190.6 63.8 201.1Q65.8 211.5 67.3 222.5Q67.5 224.6 69.6 224.6Q71.6 224.6 72.3 222.9Q74.2 216.2 75.1 209.4Q75.9 202.7 75.9 195.4Q75.9 191.7 75.7 187.9Q75.5 184.2 75.1 180.7L66.5 126.3Q66.2 125.7 66.2 125.1Q66.2 124.6 66.2 124.3Q66.2 124 66.2 123.8Q66.2 120.5 68.2 118.6Q73.8 113.7 81.4 110.4Q89 107.2 97.6 105.5Q111.8 102.5 124.4 95.9Q137 89.4 145.2 80.3Q150.1 74.8 153 67.5Q155.9 60.3 157.8 51.5Z" fill="#fff" />
        <Path d="M42 156 C78 146 122 146 160 156" fill="none" stroke="#E9C46A" strokeWidth={7} strokeLinecap="round" />
        {/* A thin lighter edge, so the navy square is seen on the dark panel too. */}
        <Rect x={3} y={3} width={194} height={194} rx={46} fill="none" stroke="#6D8BBF" strokeWidth={6} />
      </Svg>
    </View>
  );
}
