/**
 * «الشريط العميق» (Mohamed's pick ب, 31 Dec): cards side by side, the one that leaves growing smaller as the next
 * grows into its place. One number moves them all: the place read, 3 at the fourth card and 3.5 half way to the
 * fifth. Each card takes its place from it on the phone's own thread, so a move draws nothing: the cards on both
 * sides are ready before they are asked for.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform } from 'react-native';
import { deferral } from './deferred';
import { useReducedMotion } from './useBreath';
import { useStable } from './useStable';
import { claimsSwipe, EDGE_RESIST, swipeIntent } from './useSwipeCards';

/** How small and how faint the card beside is, and how far its words trail it. */
export const BESIDE = { scale: 0.87, opacity: 0.4, drift: 46 } as const;
/** A jump over many cards begins this far from its end. */
const NEAR = 0.35;

/** The place under the finger: one card's width is one card, and past the ends it resists. */
export function dragPlace(from: number, dx: number, width: number, rtl: boolean, count: number): number {
  const p = from + ((rtl ? dx : -dx) / Math.max(1, width));
  const last = Math.max(0, count - 1);
  return p < 0 ? p * EDGE_RESIST : p > last ? last + (p - last) * EDGE_RESIST : p;
}

/** The cards kept on each side: one to be seen coming, and one more, so a second swipe finds its card too. */
export const REACH = 2;
/** A move is over: what it left to be made is made now, a card at a time. */
export const REST_MS = 380;

/** The cards kept ready: the one read and `reach` on each side of it. */
export function readyAround(at: number, count: number, reach: number): number[] {
  return Array.from({ length: 2 * reach + 1 }, (_, i) => at - reach + i).filter((p) => p >= 0 && p < count);
}

/** The style of the card at `p` for the place read. */
export function slotStyle(place: Animated.Value, p: number, width: number, rtl: boolean) {
  const far = rtl ? width : -width;
  const inputRange = [p - 1, p, p + 1];
  return {
    card: {
      opacity: place.interpolate({ inputRange, outputRange: [BESIDE.opacity, 1, BESIDE.opacity], extrapolate: 'clamp' }),
      transform: [
        { translateX: place.interpolate({ inputRange, outputRange: [-far, 0, far] }) },
        { scale: place.interpolate({ inputRange, outputRange: [BESIDE.scale, 1, BESIDE.scale], extrapolate: 'clamp' }) },
      ],
    },
    words: { transform: [{ translateX: place.interpolate({ inputRange, outputRange: rtl ? [-BESIDE.drift, 0, BESIDE.drift] : [BESIDE.drift, 0, -BESIDE.drift] }) }] },
  };
}

interface Options {
  /** The card read, and how many there are. */
  readonly position: number;
  readonly count: number;
  /** Another list: its card is simply there. */
  readonly list: string;
  readonly rtl: boolean;
  readonly width: number;
  /** A swipe chose this card. */
  readonly onMove: (position: number) => void;
}

export function useDeck({ position, count, list, rtl, width, onMove }: Options) {
  // The phone's own from the start: no card is asked to change hands in the middle of a move.
  const place = useRef(new Animated.Value(position, { useNativeDriver: Platform.OS !== 'web' })).current;
  const target = useRef(position);
  const still = useReducedMotion();

  /** Moves to a card now, before anything is drawn for it. `speed` is in cards a second. */
  const glide = useStable<[to: number, speed?: number], void>((to, speed = 0) => {
    target.current = to;
    if (still) place.setValue(to);
    else Animated.spring(place, { toValue: to, velocity: speed, stiffness: 150, damping: 23, mass: 1, useNativeDriver: true }).start();
  });

  // Nothing is made while a card moves: its neighbours come once it rests. A move past what is ready is made at once.
  const [made, setMade] = useState({ at: position, reach: 0 });
  const near = deferral.on && Math.abs(position - made.at) < Math.max(1, made.reach);
  const at = near ? made.at : position;
  const reach = deferral.on ? made.reach : 0;
  useEffect(() => {
    if (!deferral.on || (made.at === position && made.reach === REACH)) return undefined;
    const id = setTimeout(() => setMade((m) => ({ at: position, reach: Math.min(REACH, m.reach + 1) })), REST_MS);
    return () => clearTimeout(id);
  }, [position, made]);
  const wasList = useRef(list);
  useEffect(() => {
    if (wasList.current !== list) {
      wasList.current = list;
      target.current = position;
      place.stopAnimation();
      place.setValue(position);
    } else if (target.current !== position) {
      // Moved from elsewhere: a medallion, a restart, the voice.
      const far = position - target.current;
      if (Math.abs(far) > 1) {
        place.stopAnimation();
        place.setValue(position - Math.sign(far) * NEAR);
      }
      glide(position);
    }
  }, [position, list]); // eslint-disable-line react-hooks/exhaustive-deps

  const drag = useStable((dx: number) => place.setValue(dragPlace(target.current, dx, width, rtl, count)));
  const release = useStable((dx: number, vx: number) => {
    const way = swipeIntent(dx, vx, rtl);
    const to = Math.max(0, Math.min(count - 1, target.current + (way === 'next' ? 1 : way === 'prev' ? -1 : 0)));
    const moved = to !== target.current;
    glide(to, ((rtl ? vx : -vx) * 1000) / Math.max(1, width));
    if (moved) onMove(to);
  });
  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => claimsSwipe(g.dx, g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_e, g) => drag(g.dx),
      onPanResponderRelease: (_e, g) => release(g.dx, g.vx),
      onPanResponderTerminate: () => release(0, 0),
    }),
  ).current;

  const ready = useMemo(() => readyAround(at, count, reach), [at, count, reach]);
  return { place, glide, panHandlers: responder.panHandlers, ready };
}
