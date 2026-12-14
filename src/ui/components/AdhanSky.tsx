/**
 * Behind the adhan screen (Mohamed, 14 Dec, design أ «المحراب المضيء»): the sky of the prayer,
 * a faint eight-pointed-star pattern, the sun or moon where it stands at that adhan, and a gold
 * mihrab arch that glows slowly around the prayer's name. No drawn building: the earlier mosque
 * drawings looked crude, and an arch reads well on every phone.
 */
import { memo, useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';
import { SKIES } from '../../domain/adhanScreen';
import type { PrayerId } from '../../domain/types';
import { useReducedMotion } from '../useBreath';

export const ARCH_GOLD = '#E9C46A';

/** The sky, the pattern and the sun or moon, filling the screen. */
export const AdhanSky = memo(function AdhanSky({ prayer, width, height, orbY }: { prayer: PrayerId; width: number; height: number; orbY: number }) {
  const sky = SKIES[prayer];
  const stars = sky.stars ? starsFor(prayer, width, height * 0.55) : [];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID={`adhan-sky-${prayer}`}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            {sky.stops.map(([at, color]) => (
              <Stop key={at} offset={at} stopColor={color} />
            ))}
          </LinearGradient>
          <Pattern id="star8" width={60} height={60} patternUnits="userSpaceOnUse">
            <Path d="M30 4l7 19 19 7-19 7-7 19-7-19-19-7 19-7z" fill="none" stroke="#fff" strokeWidth={1} />
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#sky)" />
        <Rect x={0} y={0} width={width} height={height} fill="url(#star8)" opacity={0.07} />
        {stars.map((s, i) => (
          <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={s.o} />
        ))}
        {/* In the top bar's middle, above the arch's tip. */}
        {sky.orb ? <Circle cx={sky.orb.x * width} cy={orbY} r={Math.min(14, Math.max(9, sky.orb.r * width * 0.8))} fill={sky.orb.color} opacity={0.95} /> : null}
      </Svg>
    </View>
  );
});

/** Fixed stars (the same each time for a prayer), in the top of the sky only. */
function starsFor(prayer: PrayerId, width: number, height: number) {
  let seed = prayer.length * 97 + prayer.charCodeAt(0);
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: 40 }, () => ({ x: rnd() * width, y: rnd() * height, r: 0.6 + rnd() * 1.1, o: 0.35 + rnd() * 0.5 }));
}

/**
 * The mihrab arch with what it frames inside. Its glow breathes over four seconds; with reduced
 * motion it stays lit.
 */
export function MihrabArch({ width, children }: { width: number; children: ReactNode }) {
  const still = useReducedMotion();
  const glow = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (still) {
      glow.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 0.7, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [glow, still]);
  const height = width * 1.05;
  return (
    <View style={[styles.arch, { width, height }]} testID="adhan-arch">
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: glow }]} pointerEvents="none">
        <Svg width={width} height={height} viewBox="0 0 300 315" preserveAspectRatio="none">
          <Path d="M20 315 V140 C20 66 90 22 150 4 C210 22 280 66 280 140 V315" fill="rgba(233,196,106,0.07)" stroke={ARCH_GOLD} strokeWidth={2.4} />
          <Path d="M38 315 V146 C38 82 100 44 150 26 C200 44 262 82 262 146 V315" fill="none" stroke={ARCH_GOLD} strokeOpacity={0.35} strokeWidth={1} />
        </Svg>
      </Animated.View>
      <View style={[styles.inner, { paddingTop: height * 0.14 }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  arch: { alignSelf: 'center' },
  inner: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
});
