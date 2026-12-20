/**
 * A part of a page still getting ready (Mohamed, 20 Dec): a soft block the size of the card that
 * will come, a light band passing over it, and the «درع المسلم» shield in its middle. Still when
 * the phone asks for reduced motion.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { RADIUS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';

const SHIELD = require('../../../assets/splash-icon.png');
export const SHIMMER_MS = 1300;

export function Loading({ height, radius = RADIUS.card, testID = 'loading' }: { height: number; radius?: number; testID?: string }) {
  const { tokens: c, t } = useUi();
  const still = useReducedMotion();
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {
      p.setValue(0.5);
      return;
    }
    const loop = Animated.loop(Animated.timing(p, { toValue: 1, duration: SHIMMER_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true, isInteraction: false }));
    loop.start();
    return () => loop.stop();
  }, [p, still]);
  const dark = c.mode === 'dark';
  const base = dark ? 'rgba(255,255,255,0.06)' : 'rgba(15,25,45,0.06)';
  const band = dark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.55)';
  const translateX = p.interpolate({ inputRange: [0, 1], outputRange: [-260, 520] });
  const logo = Math.min(56, Math.max(28, height * 0.28));
  return (
    <View testID={testID} accessible accessibilityRole="progressbar" accessibilityLabel={t.common.loading} style={[styles.box, { height, borderRadius: radius, backgroundColor: base }]}>
      {still ? null : <Animated.View pointerEvents="none" style={[styles.band, { backgroundColor: band, transform: [{ translateX }, { skewX: '-18deg' }] }]} />}
      <Image source={SHIELD} style={{ width: logo, height: logo, opacity: dark ? 0.55 : 0.45 }} accessibilityIgnoresInvertColors />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  band: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 120 },
});
