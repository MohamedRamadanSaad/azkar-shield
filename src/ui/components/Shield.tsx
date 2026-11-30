/**
 * The app icon's emerald shield, lit from the bottom like water rising. The
 * surface sloshes gently for a couple of seconds when it appears or when the
 * level changes, then rests (no endless animation, to save battery). The
 * percentage is white bold with a dark halo so it reads on the lit and the
 * unlit part alike.
 */
import { useEffect, useRef, useState } from 'react';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import {
  EMERALD,
  RIM_GOLD,
  SHIELD_BOTTOM,
  SHIELD_LABEL,
  SHIELD_PATH,
  SHIELD_RIGHT,
  SHIELD_RIM,
  SHIELD_TOP,
  fillLevel,
  glassOpacity,
  waveAmplitude,
  wavePath,
} from '../../art/shield';
import { FONTS } from '../theme';

interface Props {
  percent: number;
  size?: number;
  /** Unique id prefix when several shields share a screen. */
  idPrefix?: string;
  /** Formatted percentage, e.g. «٢٥٪». */
  label: string;
  a11yLabel?: string;
  /** The unlit part is tinted a little more on light backgrounds. */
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
  const left = `${idPrefix}-left`;
  const right = `${idPrefix}-right`;
  const gold = `${idPrefix}-gold`;
  const clip = `${idPrefix}-clip`;
  const clipRight = `${idPrefix}-clip-right`;
  const water = wavePath(y, amp, phase);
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
        <LinearGradient id={left} gradientUnits="userSpaceOnUse" x1={0} y1={SHIELD_TOP} x2={0} y2={SHIELD_BOTTOM}>
          <Stop offset="0" stopColor={EMERALD.leftTop} />
          <Stop offset="1" stopColor={EMERALD.leftBottom} />
        </LinearGradient>
        <LinearGradient id={right} gradientUnits="userSpaceOnUse" x1={0} y1={SHIELD_TOP} x2={0} y2={SHIELD_BOTTOM}>
          <Stop offset="0" stopColor={EMERALD.rightTop} />
          <Stop offset="1" stopColor={EMERALD.rightBottom} />
        </LinearGradient>
        <LinearGradient id={gold} x1="0.1" y1="0" x2="0.9" y2="1">
          <Stop offset="0" stopColor={RIM_GOLD.light} />
          <Stop offset="0.45" stopColor={RIM_GOLD.base} />
          <Stop offset="1" stopColor={RIM_GOLD.deep} />
        </LinearGradient>
        <ClipPath id={clip}>
          <Path d={SHIELD_PATH} />
        </ClipPath>
        <ClipPath id={clipRight}>
          <Path d={SHIELD_RIGHT} />
        </ClipPath>
      </Defs>
      <Path d={SHIELD_PATH} fill={EMERALD.glass} fillOpacity={glassOpacity(tone)} />
      {p > 0 ? (
        <>
          <G clipPath={`url(#${clip})`}>
            <Path d={wavePath(y - 1.5, amp, Math.PI - phase * 0.8)} fill={EMERALD.back} fillOpacity={0.55} />
            <Path testID={`${testID}-water`} d={water} fill={`url(#${left})`} />
          </G>
          {/* The darker facet: the same water, seen through the right half. */}
          <G clipPath={`url(#${clipRight})`}>
            <Path d={water} fill={`url(#${right})`} />
          </G>
          {amp > 0 ? (
            <G clipPath={`url(#${clip})`}>
              <Path d={water.split('L240')[0]} fill="none" stroke={RIM_GOLD.light} strokeOpacity={0.9} strokeWidth={1.4} />
            </G>
          ) : null}
        </>
      ) : null}
      <Path d={SHIELD_PATH} fill="none" stroke={EMERALD.edge} strokeWidth={3.5} strokeLinejoin="round" />
      <Path d={SHIELD_RIM} fill="none" stroke={`url(#${gold})`} strokeWidth={1.8} strokeLinejoin="round" />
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
