/**
 * A white line icon on a bright, softly graded rounded square, like a phone's app icons
 * (design ب, chosen by Mohamed on 2 Dec: «عاوز الايقونز جوه تكون ملونه وزاهيه»).
 * Each section has its own colour everywhere (SECTION_COLORS).
 */
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from './Icon';

/** One colour per section, the same in the tab bar, «المزيد», headers and lists. */
export const SECTION_COLORS = {
  home: '#16A34A',
  azkar: '#F59E0B',
  misbaha: '#8B5CF6',
  hisn: '#0EA5E9',
  hadith: '#2563EB',
  more: '#64748B',
  calendar: '#EF4444',
  stats: '#6366F1',
  qibla: '#14B8A6',
  settings: '#64748B',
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
  /** Side of the square (dp). */
  readonly size?: number;
  readonly iconSize?: number;
  readonly testID?: string;
}

export function ColorTile({ icon, color, size = 44, iconSize = Math.round(size * 0.5), testID }: Props) {
  const r = Math.round(size * 0.3);
  const id = `g${color.slice(1)}`;
  return (
    <View testID={testID} style={[styles.box, { width: size, height: size, borderRadius: r, shadowColor: color }]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={lighter(color, 0.28)} />
            <Stop offset="1" stopColor={color} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={size} height={size} rx={r} ry={r} fill={`url(#${id})`} />
      </Svg>
      {/* Its own layer above the gradient: a web renderer paints positioned layers over plain ones. */}
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Icon name={icon} size={iconSize} color="#FFFFFF" strokeWidth={2.1} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  box: { alignItems: 'center', justifyContent: 'center', elevation: 3, shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
});
