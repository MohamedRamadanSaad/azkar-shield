/**
 * The bunting at the top of the pages (Mohamed, 1 Jan, design ب): two strings that meet over the middle, and between them a
 * lantern. A press on the lantern brings the celebration back. In the mushaf a small string alone, in the room that is
 * already there between its header and the page, so the ayat keep their size and nothing is over them.
 */
import { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Decor } from '../../domain/decor';
import { useReducedMotion } from '../useBreath';
import { Lantern, LanternGlow } from './art';
import { Bunting, useWind, type Rope } from './Bunting';

/** What the strip takes from the page; the lantern hangs a little under it. */
export const STRIP_H = 38;
export const LANTERN_H = 46;
/**
 * On a short screen the page gives none of its height: the flags are small, and the lantern is in the margin beside the title, where
 * nothing is under it.
 */
export const SHORT_SCREEN = 640;
export const STRIP_SHORT_H = 0;
const LANTERN_SHORT_H = 32;
const LINE = { light: '#7c5a1e', dark: '#d8c38c' } as const;

export const DecorStrip = memo(function DecorStrip({ decor, dark, rtl, hidden, label, onLantern }: { decor: Decor; dark: boolean; rtl: boolean; hidden: boolean; label: string; onLantern?: () => void }) {
  const { width, height } = useWindowDimensions();
  const short = height < SHORT_SCREEN;
  const strip = short ? STRIP_SHORT_H : STRIP_H;
  const tall = short ? LANTERN_SHORT_H : LANTERN_H;
  const clock = useWind(decor.motion !== 'still' && !hidden);
  const ropes = useMemo<readonly Rope[]>(() => {
    const mid = width / 2;
    return [
      { from: [-8, 0], to: [mid - (short ? 0 : 7), short ? 0 : 2], ...(short ? { sag: 0, w: 9.5, h: 7.5 } : { sag: 7, w: 25, h: 28 }), k: 0 },
      { from: [mid + (short ? 0 : 7), short ? 0 : 2], to: [width + 8, 0], ...(short ? { sag: 0, w: 9.5, h: 7.5 } : { sag: 7, w: 25, h: 28 }), k: 3 },
    ];
  }, [width, short]);
  const still = useReducedMotion();
  const seen = useRef(new Animated.Value(hidden ? 0 : 1, { useNativeDriver: Platform.OS !== 'web' })).current;
  useEffect(() => {
    if (still) {
      seen.setValue(hidden ? 0 : 1);
      return undefined;
    }
    const run = Animated.timing(seen, { toValue: hidden ? 0 : 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [hidden, still, seen]);
  const force = decor.motion === 'strong' ? 1.5 : decor.motion === 'still' ? 0 : 1;
  const swing = useMemo(() => {
    const at = Array.from({ length: 49 }, (_, i) => i / 48);
    return {
      transform: [{ rotateZ: clock.interpolate({ inputRange: at, outputRange: at.map((u) => `${(force * 6 * Math.sin(2 * Math.PI * 5 * u) * (0.75 + 0.25 * Math.sin(2 * Math.PI * u))).toFixed(2)}deg`) }) }],
    };
  }, [clock, force]);
  const flicker = useMemo(() => clock.interpolate({ inputRange: [0, 0.07, 0.15, 0.2, 0.33, 0.41, 0.52, 0.6, 0.74, 0.83, 0.92, 1], outputRange: [0.75, 1, 0.7, 0.95, 0.65, 1, 0.8, 0.95, 0.68, 1, 0.72, 0.75] }), [clock]);
  const wide = (tall * 26) / 61;
  return (
    <View testID="decor-strip" pointerEvents="box-none" style={[styles.strip, { height: strip }]}>
      <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { opacity: seen }]}>
        <Bunting ropes={ropes} shape={decor.shape} motion={decor.motion} clock={clock} width={width} height={strip + 8} line={dark ? LINE.dark : LINE.light} />
        <Pressable testID="decor-lantern" accessibilityRole={onLantern ? 'button' : 'image'} accessibilityLabel={label} disabled={!onLantern || hidden} onPress={onLantern} hitSlop={{ left: 8, right: 8, bottom: 4 }} style={[styles.lantern, short ? { width: 26, left: rtl ? width - 24 : -2 } : { left: width / 2 - 20 }]}>
          <Animated.View style={[styles.hang, { width: wide, height: tall }, swing]}>
            <Animated.View style={[styles.glow, { left: wide / 2 - 30, top: tall * 0.6 - 30, opacity: flicker }]}><LanternGlow size={60} id="strip" /></Animated.View>
            <Lantern h={tall} />
          </Animated.View>
        </Pressable>
      </Animated.View>
    </View>
  );
});

/** The string of the mushaf: just over the page's top edge, and no touch is taken. */
export const MushafString = memo(function MushafString({ decor, dark, width }: { decor: Decor; dark: boolean; width: number }) {
  const clock = useWind(decor.motion !== 'still');
  const ropes = useMemo<readonly Rope[]>(() => [0, 1, 2].map((i) => ({ from: [(width * i) / 3 - (i ? 0 : 3), 0], to: [(width * (i + 1)) / 3 + (i === 2 ? 3 : 0), 0], sag: 0.8, w: 12.5, h: 10, k: i * 2 })), [width]);
  if (!width) return null;
  return (
    <View testID="decor-mushaf" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.mushaf}>
      <Bunting ropes={ropes} shape={decor.shape} motion={decor.motion} clock={clock} width={width} height={13} line={dark ? LINE.dark : LINE.light} cordWidth={0.9} />
    </View>
  );
});

const styles = StyleSheet.create({
  // Over the header under it, where the lantern's end hangs.
  strip: { zIndex: 4, direction: 'ltr' },
  lantern: { position: 'absolute', top: 0, width: 40, height: 48, alignItems: 'center' },
  hang: { transformOrigin: 'top' },
  glow: { position: 'absolute' },
  mushaf: { position: 'absolute', left: 0, right: 0, top: -2, height: 13, zIndex: 2, direction: 'ltr' },
});
