/**
 * Coloured icons inside the app (Mohamed, 2 Dec: «عاوز الايقونز جوه تكون ملونه وزاهيه»):
 * each section has its own colour everywhere (SECTION_COLORS).
 */
import { StyleSheet, View } from 'react-native';
import { Icon, type IconName } from './Icon';

/** One colour per section, the same in the tab bar, «المزيد», headers and lists. */
export const SECTION_COLORS = {
  home: '#16A34A', quran: '#047857',
  azkar: '#F59E0B',
  misbaha: '#8B5CF6',
  hisn: '#0EA5E9',
  hadith: '#2563EB',
  riyadh: '#65A30D',
  mutun: '#B45309',
  library: '#7C5CD6',
  more: '#64748B',
  calendar: '#EF4444',
  stats: '#6366F1',
  qibla: '#14B8A6',
  settings: '#64748B',
  kunuz: '#0E7FB8',
  academy: '#0E7A53',
  talib: '#9A6B1F',
  share: '#0891B2',
  heart: '#E11D48',
  clips: '#C2410C',
  moon: '#7C3AED',
  sun: '#F59E0B',
} as const;

/** A lighter tint of a #RRGGBB colour (t = 0 … 1 towards white), for the top of the gradient. */
export function lighter(hex: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) + (255 - ((n >> s) & 255)) * t);
  return `#${[16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('')}`;
}

interface Props {
  readonly icon: IconName;
  readonly color: string;
  /** Side of the area it fills (dp); the icon is centred in it. */
  readonly size?: number;
  readonly iconSize?: number;
  /** A plain round-cornered backing (header buttons); none by default. */
  readonly background?: string;
  readonly testID?: string;
}

/**
 * Design أ (Mohamed, 2 Dec 18:00, after trying ب): the line icon itself in its section's
 * colour, nothing behind it.
 */
export function ColorTile({ icon, color, size = 44, iconSize = Math.round(size * 0.55), background, testID }: Props) {
  return (
    <View testID={testID} style={[styles.box, { width: size, height: size, borderRadius: 14, backgroundColor: background }]}>
      <Icon name={icon} size={iconSize} color={color} strokeWidth={2.1} />
    </View>
  );
}

const styles = StyleSheet.create({ box: { alignItems: 'center', justifyContent: 'center' } });

/** Light pill behind a coloured line icon (design A): soft tint of the same colour. */
export function tintOf(hex: string, dark: boolean): string {
  return dark ? `${hex}40` : lighter(hex, 0.84);
}

/** Colour of a section icon, or the fallback for neutral utility icons. */
export function sectionColor(icon: string, fallback: string): string {
  return (SECTION_COLORS as Record<string, string>)[icon] ?? fallback;
}
