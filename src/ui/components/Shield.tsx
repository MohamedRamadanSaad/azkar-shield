/**
 * The golden shield, filled like water. The surface sloshes gently for a
 * couple of seconds when it appears or when the level changes, then rests
 * (no endless animation, to save battery). The percentage is white bold with a
 * dark halo so it reads over gold.
 */
import { useEffect, useRef, useState } from 'react';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { GOLD, SHIELD_LABEL, SHIELD_PATH, WATER, fillLevel, waveAmplitude, wavePath } from '../../art/shield';
import { FONTS } from '../theme';

interface Props {
  percent: number;
  size?: number;
  /** Unique id prefix when several shields share a screen. */
  idPrefix?: string;
  /** Formatted percentage, e.g. «٢٥٪». */
  label: string;
  a11yLabel?: string;
  /** Lighter rim for light backgrounds. */
  tone?: 'dark' | 'light';
  testID?: string;
}

const SLOSH_MS = 2400;
const TESTING = typeof process !== 'undefined' && !!process.env.JEST_WORKER_ID;

/** Phase and strength of a short, decaying slosh after `trigger` changes. */
function useSlosh(trigger: number): { phase: number; strength: number } {
  const [state, setState] = useState({ phase: 0, strength: TESTING ? 0 : 1 });
  const raf = useRef<number | null>(null);
  useEffect(() => {
    if (TESTING) return undefined;
    const start = Date.now();
    const step = () => {
      const t = (Date.now() - start) / SLOSH_MS;
      if (t >= 1) {
        setState({ phase: 0, strength: 0 });
        raf.current = null;
        return;
      }
      setState({ phase: t * Math.PI * 4, strength: 1 - t });
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => {
      if (raf.current != null) cancelAnimationFrame(raf.current);
    };
  }, [trigger]);
  return state;
}

export function Shield({ percent, size = 120, idPrefix = 'shield', label, a11yLabel, tone = 'dark', testID = 'shield' }: Props) {
  const p = Math.round(Math.max(0, Math.min(100, percent)));
  const y = fillLevel(p);
  const { phase, strength } = useSlosh(p);
  // Resting surface keeps a soft, still wave; the slosh adds movement on top.
  const amp = waveAmplitude(p) * (0.55 + 0.6 * strength);
  const grad = `${idPrefix}-water`;
  const clip = `${idPrefix}-clip`;
  return (
    <Svg
      width={size}
      height={(size * 134) / 120}
      viewBox="0 0 120 134"
      accessible
      accessibilityRole="image"
      accessibilityLabel={a11yLabel ?? label}
      testID={testID}
    >
      <Defs>
        <LinearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={WATER.front} />
          <Stop offset="1" stopColor={WATER.deep} />
        </LinearGradient>
        <ClipPath id={clip}>
          <Path d={SHIELD_PATH} />
        </ClipPath>
      </Defs>
      <Path d={SHIELD_PATH} fill={GOLD.light} fillOpacity={tone === 'light' ? 0.3 : 0.12} />
      {p > 0 ? (
        <G clipPath={`url(#${clip})`}>
          <Path d={wavePath(y - 1.5, amp, Math.PI - phase * 0.8)} fill={WATER.back} fillOpacity={0.7} />
          <Path testID={`${testID}-water`} d={wavePath(y, amp, phase)} fill={`url(#${grad})`} />
          {amp > 0 ? <Path d={wavePath(y, amp, phase).split('L240')[0]} fill="none" stroke={WATER.crest} strokeOpacity={0.8} strokeWidth={1.4} /> : null}
        </G>
      ) : null}
      <Path d={SHIELD_PATH} fill="none" stroke={tone === 'light' ? GOLD.deep : GOLD.base} strokeWidth={3.5} />
      <Path d="M60 15 L99 28 V58 C99 86 81 106 60 117" fill="none" stroke="#FFFFFF" strokeOpacity={0.28} strokeWidth={1.5} />
      <SvgText
        x={SHIELD_LABEL.x}
        y={SHIELD_LABEL.y}
        textAnchor="middle"
        fontFamily={FONTS.bold}
        fontSize={SHIELD_LABEL.size}
        fontWeight={SHIELD_LABEL.weight}
        fill={SHIELD_LABEL.halo.color}
        stroke={SHIELD_LABEL.halo.color}
        strokeOpacity={SHIELD_LABEL.halo.opacity}
        strokeWidth={SHIELD_LABEL.halo.width}
        strokeLinejoin="round"
      >
        {label}
      </SvgText>
      <SvgText
        testID={`${testID}-label`}
        x={SHIELD_LABEL.x}
        y={SHIELD_LABEL.y}
        textAnchor="middle"
        fontFamily={FONTS.bold}
        fontSize={SHIELD_LABEL.size}
        fontWeight={SHIELD_LABEL.weight}
        fill={SHIELD_LABEL.fill}
      >
        {label}
      </SvgText>
    </Svg>
  );
}
