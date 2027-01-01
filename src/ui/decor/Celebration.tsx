/**
 * The celebration (Mohamed, 1 Jan, design ج with «فراقيع حقيقية في السما»): the page goes dark like a night sky, the street's
 * bunting comes down with its lanterns, fireworks open behind it, and all of it goes up again. A touch ends it at once.
 * Under «تقليل الحركة» the bunting appears and goes, with no fireworks.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import type { Decor } from '../../domain/decor';
import { fireworksPlan, SKY_S } from '../../domain/fireworks';
import { useBackStep } from '../backSteps';
import { useRestOthers } from '../calm';
import { runThen } from '../motion';
import { useReducedMotion } from '../useBreath';
import { Bunting, useWind, type Rope } from './Bunting';
import { Fireworks } from './Fireworks';

export const DOWN_MS = 1150;
export const UP_MS = 850;
/** From its beginning to when it starts to go up. */
export const STAY_MS = Math.round((SKY_S - 1.5) * 1000);
/** With no fireworks it is shorter. */
export const STAY_CALM_MS = 4200;

export function Celebration({ decor, label, onDone }: { decor: Decor; label: string; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  const clock = useWind(decor.motion !== 'still');
  const native = Platform.OS !== 'web';
  const down = useRef(new Animated.Value(0, { useNativeDriver: native })).current;
  const night = useRef(new Animated.Value(0, { useNativeDriver: native })).current;
  const [plan] = useState(() => fireworksPlan());
  const leaving = useRef(false);
  /** It goes up by itself from then on, and the page under it is his: a press reaches the tabs at once. */
  const [passing, setPassing] = useState(false);
  useRestOthers();
  const gone = useRef(false);
  const coming = useRef<Animated.CompositeAnimation | null>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    setPassing(true);
    const ms = still ? 200 : UP_MS;
    coming.current?.stop();
    coming.current = Animated.parallel([
      Animated.timing(down, { toValue: 0, duration: ms, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.timing(night, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]);
    runThen(coming.current, ms, () => {
      if (!gone.current) done.current();
    });
  }, [down, night, still]);
  useBackStep(!passing, leave);
  // A press is answered before all else the app has to do; one that finds it already going ends it there and then.
  const touched = () => {
    if (leaving.current) return done.current();
    setPassing(true);
    leave();
  };
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);
  useEffect(() => {
    coming.current = Animated.parallel([
      Animated.timing(night, { toValue: 1, duration: still ? 200 : 600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(down, { toValue: 1, duration: still ? 1 : DOWN_MS, easing: Easing.out(Easing.back(1.15)), useNativeDriver: true }),
    ]);
    coming.current.start();
    const timer = setTimeout(leave, decor.sky && !still ? STAY_MS : STAY_CALM_MS);
    return () => {
      clearTimeout(timer);
      coming.current?.stop();
    };
  }, [decor.sky, down, night, leave, still]);
  const tall = Math.min(height * 0.5, 430);
  const ropes = useMemo<readonly Rope[]>(() => {
    const h = tall;
    return [
      { from: [-12, h * 0.1], to: [width + 12, h * 0.3], sag: h * 0.15, w: 34, h: 41, k: 1, lamps: [0.5] },
      { from: [-12, h * 0.48], to: [width + 12, h * 0.16], sag: h * 0.17, w: 38, h: 46, k: 4, lamps: [0.28, 0.76] },
      { from: [-12, h * 0.62], to: [width + 12, h * 0.72], sag: h * 0.19, w: 44, h: 53, k: 2, lamps: [0.5] },
    ];
  }, [tall, width]);
  return (
    <Pressable testID="celebration" pointerEvents={passing ? 'none' : 'auto'} accessibilityRole="button" accessibilityLabel={label} accessibilityViewIsModal={!passing} onPress={touched} style={styles.over}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.night, { opacity: night }]} />
      {decor.sky && !still ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: night }]}><Fireworks plan={plan} /></Animated.View> : null}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: still ? night : 1, transform: [{ translateY: down.interpolate({ inputRange: [0, 1], outputRange: [-tall * 1.35, 0] }) }] }]}>
        <Bunting ropes={ropes} shape={decor.shape} motion={decor.motion} clock={clock} width={width} height={tall} line="#d8c38c" cordWidth={1.6} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  over: { ...StyleSheet.absoluteFill, zIndex: 60, elevation: 60, overflow: 'hidden', direction: 'ltr' },
  night: { backgroundColor: 'rgba(6,10,28,0.9)' },
});
