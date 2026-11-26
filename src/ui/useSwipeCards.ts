/**
 * Horizontal swipe between cards, following the reading direction: in Arabic
 * (RTL) the next card lies to the left, so dragging the card to the right
 * brings it in; in LTR it is the mirror. The card follows the finger, resists
 * at the first and last card, and the new card glides in from the far side.
 * Only clearly horizontal drags are claimed, so vertical scrolling inside the
 * card and taps keep working.
 */
import { useRef } from 'react';
import { Animated, PanResponder } from 'react-native';

export type SwipeIntent = 'next' | 'prev';

/** Distance (px) or fling speed (px/ms) that commits a swipe. */
export const SWIPE_MIN = 64;
export const SWIPE_FLING = 0.45;
/** How far the incoming card starts from its place. */
export const ENTER_OFFSET = 90;
/** Drag past the first or last card moves only this fraction of the finger. */
export const EDGE_RESIST = 0.25;

/** Sign of dx that means "go forward" (next). */
const forward = (rtl: boolean) => (rtl ? 1 : -1);

/** Claim the gesture only when it is clearly horizontal. */
export function claimsSwipe(dx: number, dy: number): boolean {
  return Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5;
}

/** Which way a drag points, regardless of whether it commits. */
export function dragIntent(dx: number, rtl: boolean): SwipeIntent {
  return dx * forward(rtl) > 0 ? 'next' : 'prev';
}

/** The swipe a released drag commits to, or null to spring back. */
export function swipeIntent(dx: number, vx: number, rtl: boolean): SwipeIntent | null {
  const far = Math.abs(dx) >= SWIPE_MIN;
  const flung = Math.abs(vx) >= SWIPE_FLING && Math.abs(dx) > 20 && Math.sign(vx) === Math.sign(dx);
  return far || flung ? dragIntent(dx, rtl) : null;
}

/** Where the incoming card starts: next arrives from the end side. */
export function enterFrom(intent: SwipeIntent, rtl: boolean): number {
  return (intent === 'next' ? -forward(rtl) : forward(rtl)) * ENTER_OFFSET;
}

interface Options {
  rtl: boolean;
  canGo: (intent: SwipeIntent) => boolean;
  onSwipe: (intent: SwipeIntent) => void;
}

export function useSwipeCards(options: Options) {
  const latest = useRef(options);
  latest.current = options;
  const x = useRef(new Animated.Value(0)).current;

  const settle = () => Animated.spring(x, { toValue: 0, useNativeDriver: true, speed: 16, bounciness: 3 }).start();

  /** Glide the card in, as if it came from the next or previous slot. */
  const enter = (intent: SwipeIntent) => {
    x.stopAnimation();
    x.setValue(enterFrom(intent, latest.current.rtl));
    settle();
  };

  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => claimsSwipe(g.dx, g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_e, g) => {
        const { rtl, canGo } = latest.current;
        x.setValue(canGo(dragIntent(g.dx, rtl)) ? g.dx : g.dx * EDGE_RESIST);
      },
      onPanResponderRelease: (_e, g) => {
        const { rtl, canGo, onSwipe } = latest.current;
        const intent = swipeIntent(g.dx, g.vx, rtl);
        if (intent && canGo(intent)) {
          onSwipe(intent);
          enter(intent);
        } else settle();
      },
      onPanResponderTerminate: settle,
    }),
  ).current;

  const style = {
    opacity: x.interpolate({ inputRange: [-240, 0, 240], outputRange: [0.45, 1, 0.45], extrapolate: 'clamp' }),
    transform: [{ translateX: x }],
  };

  return { panHandlers: responder.panHandlers, style, enter };
}
