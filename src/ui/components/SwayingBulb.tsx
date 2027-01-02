/**
 * The lamp of «وضع التركيز» sways by itself now and then, so that it is seen (Mohamed, 1 Jan; every five seconds since 2 Jan):
 * a short swing to either side, then still again. It does not move under «تقليل الحركة», nor while `active` is false.
 */
import { Animated } from 'react-native';
import { shapeOf, useClock, type Stop } from '../cycle';
import { useReducedMotion } from '../useBreath';
import { Icon } from './Icon';

export const SWAY_EVERY_MS = 5_000;
/** To one side, in degrees, each swing smaller than the one before. */
export const SWAY_TURNS = [-16, 14, -10, 7, 0] as const;
const TURN_MS = 130;
const CYCLE_MS = SWAY_EVERY_MS + TURN_MS * SWAY_TURNS.length;
const { inputRange, outputRange } = shapeOf([[0, 0], [SWAY_EVERY_MS / CYCLE_MS, 0], ...SWAY_TURNS.map((to, i): Stop => [i === SWAY_TURNS.length - 1 ? 1 : (SWAY_EVERY_MS + TURN_MS * (i + 1)) / CYCLE_MS, to])]);
const TURN = { inputRange, outputRange: outputRange.map((d) => `${d}deg`) };

export function SwayingBulb({ size, color, active = true }: { size: number; color: string; active?: boolean }) {
  const still = useReducedMotion();
  const clock = useClock(active && !still, CYCLE_MS);
  return (
    <Animated.View testID="focus-bulb" style={{ transform: [{ rotate: clock.interpolate(TURN) }] }}>
      <Icon name="bulb" size={size} color={color} strokeWidth={2} />
    </Animated.View>
  );
}
