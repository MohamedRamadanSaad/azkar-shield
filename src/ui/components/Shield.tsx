/** Transparent golden shield that fills with gold up to `percent`. */
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { toArabicDigits } from '../../domain/arabic';
import { GOLD, SHIELD_PATH, fillLevel } from '../../widget/svg';

interface Props {
  percent: number;
  size?: number;
  /** Unique id prefix when several shields share a screen. */
  idPrefix?: string;
}

export function Shield({ percent, size = 120, idPrefix = 'shield' }: Props) {
  const p = Math.round(Math.max(0, Math.min(100, percent)));
  const y = fillLevel(p);
  const grad = `${idPrefix}-gold`;
  const clip = `${idPrefix}-clip`;
  return (
    <Svg
      width={size}
      height={(size * 134) / 120}
      viewBox="0 0 120 134"
      accessible
      accessibilityRole="image"
      accessibilityLabel={`الدرع مكتمل بنسبة ${toArabicDigits(p)} بالمئة`}
      testID="shield"
    >
      <Defs>
        <LinearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={GOLD.light} />
          <Stop offset="1" stopColor={GOLD.deep} />
        </LinearGradient>
        <ClipPath id={clip}>
          <Path d={SHIELD_PATH} />
        </ClipPath>
      </Defs>
      <Path d={SHIELD_PATH} fill={GOLD.light} fillOpacity={0.12} />
      <G clipPath={`url(#${clip})`}>
        <Rect x={0} y={y} width={120} height={134} fill={`url(#${grad})`} fillOpacity={0.92} />
        <Rect x={0} y={y} width={120} height={3} fill="#FFF8DC" fillOpacity={0.85} />
      </G>
      <Path d={SHIELD_PATH} fill="none" stroke={GOLD.base} strokeWidth={3.5} />
      <Path d="M60 15 L99 28 V58 C99 86 81 106 60 117" fill="none" stroke="#FFFFFF" strokeOpacity={0.28} strokeWidth={1.5} />
      <SvgText x={60} y={76} textAnchor="middle" fontSize={27} fontWeight="700" fill={p >= 50 ? GOLD.ink : '#FFFFFF'}>
        {`${toArabicDigits(p)}٪`}
      </SvgText>
    </Svg>
  );
}
