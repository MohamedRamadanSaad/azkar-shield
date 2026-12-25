/**
 * An academy's own card and mark, as the owner chose them on the site (Mohamed, 23 Dec): its colour,
 * what moves behind it, and its picture. The site's admin panel draws the same (`.ac-*` in its base.css).
 */
import { useMemo, useState, type ReactNode } from 'react';
import { Animated, Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';
import { lookOf, type AcademyLook } from '../../domain/academy';
import { letterOf } from '../../domain/academyManage';
import { Backdrop, STAR_TURN_MS, useLoop } from '../components/CardMotion';
import { Icon } from '../components/Icon';
import { physicalLeft } from '../sides';
import { useAppActive } from '../useAppActive';
import { FONTS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';
import { GREEN, styles as k } from './kit';
import { entryStyles as s } from './sheets';
import { useAcademy } from './store';

const EMBLEM = require('../../../assets/academy-alnoor.png');
/** The academies whose mark is also in the app, for before one is put on the site. */
const MARKS: Readonly<Record<string, number>> = { alnoor: EMBLEM };

/** Without a picture: the first letter of its name in its own colour, or the book where there is no name. */
export function AcademyMark({ id, look, name, color, size = 56 }: { id: string; look?: AcademyLook; name?: string; color?: string; size?: number }) {
  const { api } = useAcademy();
  const { logo } = lookOf(look);
  const uri = logo ? api.logo(logo) : null;
  /** The picture that could not be shown: the book stands in for it. */
  const [failed, setFailed] = useState('');
  const source = uri && failed !== uri ? { uri } : MARKS[id];
  return (
    <View style={[s.mark, { width: size, height: size }]}>
      {source ? (
        <Image testID="academy-mark" source={source} onError={() => uri && setFailed(uri)} style={{ width: size * 0.92, height: size * 0.92 }} resizeMode="contain" accessibilityIgnoresInvertColors />
      ) : name && letterOf(name) ? (
        <Text maxFontSizeMultiplier={1} testID="academy-letter" style={{ fontFamily: FONTS.bold, fontSize: size * 0.5, lineHeight: size * 0.8, color: color ?? lookOf(look).color }}>{letterOf(name)}</Text>
      ) : (
        <Icon name="quran" size={size * 0.6} color={GREEN} />
      )}
    </View>
  );
}

const WAVE = 240;
const WAVE_H = 60;
/** The same swell twice, at two depths: `m` is where it runs, `h` how high it swells. */
const wave = (m: number, h: number) => `M0 ${m}C40 ${m - h} 80 ${m - h} 120 ${m}S200 ${m + h} ${WAVE} ${m}V${WAVE_H}H0z`;

function useClock(ms: number, running: boolean) {
  const v = useMemo(() => new Animated.Value(0), []);
  useLoop(v, ms, running);
  return v;
}

function Wave({ ms, running, back }: { ms: number; running: boolean; back?: boolean }) {
  const x = useClock(ms, running).interpolate({ inputRange: [0, 1], outputRange: back ? [-WAVE, 0] : [0, -WAVE] });
  return (
    <Animated.View style={[l.wave, { transform: [{ translateX: x }] }]}>
      <Svg width="100%" height={WAVE_H}>
        <Defs>
          <Pattern id="wave" width={WAVE} height={WAVE_H} patternUnits="userSpaceOnUse">
            <Path d={back ? wave(26, 14) : wave(38, 10)} fill="#FFFFFF" opacity={back ? 0.1 : 0.12} />
          </Pattern>
        </Defs>
        <Rect width="100%" height={WAVE_H} fill="url(#wave)" />
      </Svg>
    </Animated.View>
  );
}

const BAND = 150;
function Light({ running }: { running: boolean }) {
  const { width } = useWindowDimensions();
  const { rtl } = useUi();
  // It crosses, then rests out of sight before the next.
  const x = useClock(6000, running).interpolate({ inputRange: [0, 0.6, 1], outputRange: [width, -BAND * 1.5, -BAND * 1.5] });
  return (
    <Animated.View style={[l.band, physicalLeft(rtl, 0), { transform: [{ translateX: x }, { skewX: '-18deg' }] }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="band" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.2} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#band)" />
      </Svg>
    </Animated.View>
  );
}

/** Behind the card's words. Nothing moves in the background or under the system's reduced motion. */
function Moving({ motion }: { motion: AcademyLook['motion'] }) {
  const still = useReducedMotion();
  const running = useAppActive() && !still;
  const slow = useClock(STAR_TURN_MS, running && motion === 'stars');
  if (motion === 'waves')
    return (
      <>
        <Wave back ms={14000} running={running} />
        <Wave ms={9000} running={running} />
      </>
    );
  return (
    <>
      <Backdrop slow={slow} size={150} star={motion !== 'light'} />
      {motion === 'light' && running ? <Light running /> : null}
    </>
  );
}

export function AcademyCard({ look, children, testID }: { look?: AcademyLook; children: ReactNode; testID?: string }) {
  const { color, motion } = lookOf(look);
  return (
    <View testID={testID} style={[k.starCard, { backgroundColor: color }]}>
      <View testID={`look-${motion}`} pointerEvents="none" style={[StyleSheet.absoluteFill, l.box]}>
        <Moving key={motion} motion={motion} />
      </View>
      {children}
    </View>
  );
}

const l = StyleSheet.create({
  box: { overflow: 'hidden' },
  wave: { position: 'absolute', left: -WAVE, right: -WAVE, bottom: 0, height: WAVE_H },
  band: { position: 'absolute', top: 0, bottom: 0, width: BAND },
});
