/**
 * The lamp of «وضع التركيز» sways by itself now and then, so that it is seen (Mohamed, 1 Jan; every five seconds since 2 Jan):
 * a short swing to either side, then still again. It does not move under «تقليل الحركة», nor while `active` is false.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import { useReducedMotion } from '../useBreath';
import { Icon } from './Icon';

export const SWAY_EVERY_MS = 5_000;
/** To one side, in degrees, each swing smaller than the one before. */
export const SWAY_TURNS = [-16, 14, -10, 7, 0] as const;
const TURN_MS = 130;

export function SwayingBulb({ size, color, active = true }: { size: number; color: string; active?: boolean }) {
  const still = useReducedMotion();
  const turn = useRef(new Animated.Value(0, { useNativeDriver: Platform.OS !== 'web' })).current;
  useEffect(() => {
    turn.setValue(0);
    if (still || !active) return undefined;
    const to = (toValue: number) => Animated.timing(turn, { toValue, duration: TURN_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true, isInteraction: false });
    const loop = Animated.loop(Animated.sequence([Animated.delay(SWAY_EVERY_MS), ...SWAY_TURNS.map(to)]));
    loop.start();
    return () => loop.stop();
  }, [still, active, turn]);
  return (
    <Animated.View testID="focus-bulb" style={{ transform: [{ rotate: turn.interpolate({ inputRange: [-20, 20], outputRange: ['-20deg', '20deg'] }) }] }}>
      <Icon name="bulb" size={size} color={color} strokeWidth={2} />
    </Animated.View>
  );
}
