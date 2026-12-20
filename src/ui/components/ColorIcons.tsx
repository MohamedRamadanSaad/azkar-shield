/**
 * Coloured icons for the Quran entries, so the More grid is not only line
 * icons: «القرآن الكريم» is the two words in a star (tab bar, mushaf header), the More entry a green
 * bound mushaf with a gold frame and rosette, «ورد الختمة» the same mushaf open with a gold ribbon. Original drawings.
 */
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
