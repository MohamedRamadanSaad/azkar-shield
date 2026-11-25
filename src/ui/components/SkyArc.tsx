/**
 * A small sky drawn on the next-prayer card: the horizon, the arch the sun
 * (or the moon) travels, and the body itself where it really is now. Dawn and
 * dusk light glow at the horizon; nights show a few stars, and the moon with
 * its real phase when it is up. The sky is drawn as seen facing south, so
 * bodies rise on the left and set on the right in either language.
 */
import Svg, { Circle, Defs, Ellipse, G, Line, Path, RadialGradient, Stop } from 'react-native-svg';
import type { SkyState } from '../../domain/sky';
import { GOLD } from '../theme';
import { BASE, SKY_COLORS, SKY_H, SKY_W, SUN_GOLD, archPath, archPoint, moonLitPath } from '../../art/sky';

const MOON_SILVER = SKY_COLORS.moon;

const STARS = [
  [22, 14, 1.1],
  [48, 6, 0.8],
  [70, 18, 1],
  [104, 8, 1.2],
  [126, 20, 0.8],
  [138, 6, 1],
] as const;

type Props = { sky: SkyState; ink: string; testID?: string; label: string };

export function SkyArc({ sky, ink, testID = 'sky-arc', label }: Props) {
  const night = sky.phase === 'night' || sky.phase === 'dusk' || sky.phase === 'dawn';
  const body = sky.sun ?? sky.moon;
  const at = body ? archPoint(body.progress) : null;
  return (
    <Svg width={SKY_W} height={SKY_H} viewBox={`0 0 ${SKY_W} ${SKY_H}`} testID={testID} accessible accessibilityLabel={label}>
      <Defs>
        <RadialGradient id="glow" cx="50%" cy="100%" rx="50%" ry="100%">
          <Stop offset="0" stopColor={GOLD.light} stopOpacity={0.8} />
          <Stop offset="1" stopColor={GOLD.light} stopOpacity={0} />
        </RadialGradient>
      </Defs>

      {night && !sky.sun
        ? STARS.map(([x, y, r]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={ink} opacity={0.55 * (1 - Math.max(sky.dawn, sky.dusk))} />)
        : null}

      {/* Light at the horizon where the sun is about to rise, or has just set. */}
      {sky.dawn > 0 ? <Ellipse testID="sky-dawn" cx={archPoint(0).x} cy={BASE} rx={64} ry={26} fill="url(#glow)" opacity={sky.dawn} /> : null}
      {sky.dusk > 0 ? <Ellipse testID="sky-dusk" cx={archPoint(1).x} cy={BASE} rx={64} ry={26} fill="url(#glow)" opacity={sky.dusk} /> : null}

      <Path d={archPath()} stroke={ink} strokeOpacity={0.35} strokeWidth={1.2} strokeDasharray="3 4" fill="none" />
      {body ? <Path d={archPath(0, body.progress)} stroke={sky.sun ? GOLD.light : MOON_SILVER} strokeOpacity={0.9} strokeWidth={1.8} strokeLinecap="round" fill="none" /> : null}
      <Line x1={0} y1={BASE} x2={SKY_W} y2={BASE} stroke={ink} strokeOpacity={0.55} strokeWidth={1.2} />

      {sky.sun && at ? (
        <G testID="sky-sun">
          <Circle cx={at.x} cy={at.y} r={11.2} fill={SUN_GOLD} opacity={0.18} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = (i * Math.PI) / 4;
            return (
              <Line
                key={i}
                x1={at.x + Math.cos(a) * 7.4}
                y1={at.y + Math.sin(a) * 7.4}
                x2={at.x + Math.cos(a) * 9.8}
                y2={at.y + Math.sin(a) * 9.8}
                stroke={SUN_GOLD}
                strokeWidth={1.6}
                strokeLinecap="round"
              />
            );
          })}
          <Circle cx={at.x} cy={at.y} r={5.2} fill={SUN_GOLD} />
        </G>
      ) : null}

      {sky.moon && at ? (
        <G testID="sky-moon">
          <Circle cx={at.x} cy={at.y} r={10.5} fill={MOON_SILVER} opacity={0.16} />
          <Circle cx={at.x} cy={at.y} r={6.5} fill={MOON_SILVER} opacity={0.22} />
          <Path d={moonLitPath(at.x, at.y, 6.5, sky.moon.fraction, sky.moon.waxing)} fill={MOON_SILVER} />
        </G>
      ) : null}
    </Svg>
  );
}
