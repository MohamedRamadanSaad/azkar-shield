/**
 * A small sky drawn on the next-prayer card: the horizon, the arch the sun
 * (or the moon) travels, and the body itself where it really is now. Dawn and
 * dusk light glow at the horizon; nights show a few stars, and the moon with
 * its real phase when it is up. The sky is drawn as seen facing south, so
 * bodies rise on the left and set on the right in either language.
 */
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { SkyState } from '../../domain/sky';
import { skyNodes } from '../../art/skyIcon';
import type { WeatherLook } from '../../domain/weather';
import { useSkyMorph } from '../useSkyMorph';
import { SkyShapes } from './WeatherChip';
import { GOLD } from '../theme';
import { BASE, GLOW, GLOW_STOPS, SKY_COLORS, SKY_H, SKY_W, SUN_GOLD, archPath, archPoint, glowCenter, moonLitPath } from '../../art/sky';

const MOON_SILVER = SKY_COLORS.moon;

const STARS = [
  [22, 14, 1.1],
  [48, 6, 0.8],
  [70, 18, 1],
  [104, 8, 1.2],
  [126, 20, 0.8],
  [138, 6, 1],
] as const;

type Props = {
  sky: SkyState;
  ink: string;
  testID?: string;
  label: string;
  /** Drawn smaller on narrow phones. */
  scale?: number;
  /** The weather on the sun or the moon (board «weathericons»), and the card under it. */
  look?: WeatherLook;
  surface?: 'dark' | 'light';
};

const CLEAR: WeatherLook = { kind: 'sun', night: false, dim: false };
/** The sun's radius here; the cloud is drawn round a disc of 9 (art/skyIcon), so it is scaled by this over 9. */
const SUN_R = 5.2;

export function SkyArc({ sky, ink, testID = 'sky-arc', label, scale = 1, look, surface = 'dark' }: Props) {
  // The weather moves softly from one sky to the next, as the chip beside it does.
  const wx = useSkyMorph(look ?? CLEAR);
  const lit = look ? wx.rays : 1;
  const body0 = look ? Math.max(wx.sun, 0.35) : 1;
  const night = sky.phase === 'night' || sky.phase === 'dusk' || sky.phase === 'dawn';
  const body = sky.sun ?? sky.moon;
  const at = body ? archPoint(body.progress) : null;
  return (
    <Svg width={Math.round(SKY_W * scale)} height={Math.round(SKY_H * scale)} viewBox={`0 0 ${SKY_W} ${SKY_H}`} testID={testID} accessible accessibilityLabel={label}>
      <Defs>
        {/* Feathered glow: fades to nothing at its own edge (see art/sky GLOW). */}
        <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
          {GLOW_STOPS.map((g) => (
            <Stop key={g.offset} offset={g.offset} stopColor={SUN_GOLD} stopOpacity={g.opacity} />
          ))}
        </RadialGradient>
        <ClipPath id="above">
          <Rect x={0} y={0} width={SKY_W} height={BASE} />
        </ClipPath>
        {/* The horizon fades out at both ends, so no edge of the drawing shows. */}
        <LinearGradient id="horizon" x1="0" y1="0" x2="1" y2="0">
          <Stop offset={0} stopColor={ink} stopOpacity={0} />
          <Stop offset={0.12} stopColor={ink} stopOpacity={0.55} />
          <Stop offset={0.88} stopColor={ink} stopOpacity={0.55} />
          <Stop offset={1} stopColor={ink} stopOpacity={0} />
        </LinearGradient>
      </Defs>

      {night && !sky.sun
        ? STARS.map(([x, y, r]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={ink} opacity={0.55 * (1 - Math.max(sky.dawn, sky.dusk))} />)
        : null}

      {/* Light at the horizon where the sun is about to rise, or has just set. */}
      {sky.dawn > 0 ? <Ellipse testID="sky-dawn" {...glowCenter('dawn')} rx={GLOW.rx} ry={GLOW.ry} fill="url(#glow)" clipPath="url(#above)" opacity={sky.dawn} /> : null}
      {sky.dusk > 0 ? <Ellipse testID="sky-dusk" {...glowCenter('dusk')} rx={GLOW.rx} ry={GLOW.ry} fill="url(#glow)" clipPath="url(#above)" opacity={sky.dusk} /> : null}

      <Path d={archPath()} stroke={ink} strokeOpacity={0.35} strokeWidth={1.2} strokeDasharray="3 4" fill="none" />
      {body ? <Path d={archPath(0, body.progress)} stroke={sky.sun ? GOLD.light : MOON_SILVER} strokeOpacity={0.9} strokeWidth={1.8} strokeLinecap="round" fill="none" /> : null}
      <Rect testID="sky-horizon" x={0} y={BASE - 0.6} width={SKY_W} height={1.2} fill="url(#horizon)" />

      {sky.sun && at ? (
        <G testID="sky-sun" opacity={body0}>
          <Circle cx={at.x} cy={at.y} r={11.2} fill={SUN_GOLD} opacity={0.18 * lit} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = (i * Math.PI) / 4;
            return (
              <Line
                key={i}
                x1={at.x + Math.cos(a) * 7.4}
                y1={at.y + Math.sin(a) * 7.4}
                x2={at.x + Math.cos(a) * (7.4 + 2.4 * lit)}
                y2={at.y + Math.sin(a) * (7.4 + 2.4 * lit)}
                stroke={SUN_GOLD}
                opacity={Math.min(1, lit * 1.6)}
                strokeWidth={1.6}
                strokeLinecap="round"
              />
            );
          })}
          <Circle cx={at.x} cy={at.y} r={5.2} fill={SUN_GOLD} />
        </G>
      ) : null}

      {sky.moon && at ? (
        <G testID="sky-moon" opacity={body0}>
          <Circle cx={at.x} cy={at.y} r={10.5} fill={MOON_SILVER} opacity={0.16} />
          <Circle cx={at.x} cy={at.y} r={6.5} fill={MOON_SILVER} opacity={0.22} />
          <Path d={moonLitPath(at.x, at.y, 6.5, sky.moon.fraction, sky.moon.waxing)} fill={MOON_SILVER} />
        </G>
      ) : null}

      {/* The weather on the sun or the moon: towards the open middle of the sky. */}
      {look && at && wx.cloud > 0.02 ? (
        <G testID="sky-weather" transform={`translate(${(at.x - 24 * (SUN_R / 9)).toFixed(2)} ${(at.y - 24 * (SUN_R / 9)).toFixed(2)}) scale(${(SUN_R / 9).toFixed(4)})`}>
          <SkyShapes nodes={skyNodes(wx, { arc: true, flip: at.x > SKY_W / 2, night: !sky.sun, surface })} />
        </G>
      ) : null}
    </Svg>
  );
}
