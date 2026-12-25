/**
 * A button that turns into the page it opens (board «نظام إدارة الأكاديميات», design أ): its own box grows over the
 * screen in its colour, the page changes under it, and it clears to show the new one; on the way back it shrinks into
 * the button again. One layer over the whole app (AppShell) draws it, moved by the native driver alone.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, type HostInstance } from 'react-native';
import { useReducedMotion } from '../useBreath';
import type { AcademyView } from './views';

const GROW_MS = 340;
const CLEAR_MS = 200;
/** By then the box has all but the last of its way behind it. */
const COVER_MS = 220;

interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
interface Move {
  readonly box: Box;
  readonly color: string;
  readonly open: boolean;
  readonly key: number;
}
let move: Move | null = null;
/** Where each open page came out of, for its way back. */
const origins = new Map<AcademyView['at'], { box: Box; color: string }>();
const listeners = new Set<() => void>();
const set = (m: Move | null) => {
  move = m;
  listeners.forEach((f) => f());
};
let keys = 0;
/** The phone asks for no movement: a page opens at once. */
let noMotion = false;

/** Opens a page out of `from`; where it cannot be measured the page simply opens. */
export function morphTo(from: RefObject<HostInstance | null>, at: AcademyView['at'], color: string, go: () => void): void {
  let gone = false;
  const start = (box?: Box) => {
    if (gone) return;
    gone = true;
    if (!box || box.w <= 0) return go();
    origins.set(at, { box, color });
    if (noMotion) return go();
    set({ box, color, open: true, key: (keys += 1) });
    // The new page takes its place once the box covers the old one, so neither is seen changing.
    setTimeout(go, COVER_MS);
  };
  if (!from.current?.measureInWindow) return start();
  from.current.measureInWindow((x, y, w, h) => start({ x, y, w, h }));
  // An answer that never comes does not swallow the press.
  setTimeout(() => start(), 120);
}
/** The page `at` was left for the one it was opened from. */
export function morphBack(at: AcademyView['at']): void {
  const o = origins.get(at);
  if (!o) return;
  origins.delete(at);
  set({ ...o, open: false, key: (keys += 1) });
}

const EASE = Easing.bezier(0.2, 0.85, 0.2, 1);

export function MorphLayer() {
  const still = useReducedMotion();
  useEffect(() => {
    noMotion = still;
  }, [still]);
  const now = useSyncExternalStore((f) => {
    listeners.add(f);
    return () => void listeners.delete(f);
  }, () => move);
  return now ? <Morph key={now.key} move={now} still={still} onEnd={() => move === now && set(null)} /> : null;
}

function Morph({ move: m, still, onEnd }: { move: Move; still: boolean; onEnd: () => void }) {
  const layer = useRef<HostInstance>(null);
  const window = useWindowDimensions();
  /** This layer's own box on the screen: the button's is measured from the screen's corner. */
  const [at, setAt] = useState<Box | null>(null);
  const grow = useMemo(() => new Animated.Value(m.open ? 0 : 1), [m]);
  const clear = useMemo(() => new Animated.Value(1), []);
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    if (still) end.current();
    // Never left over the app, whatever happens to the movement.
    const timer = setTimeout(() => end.current(), GROW_MS + CLEAR_MS + 600);
    return () => clearTimeout(timer);
  }, [still]);
  useEffect(() => {
    if (!at || still) return;
    const go = Animated.timing(grow, { toValue: m.open ? 1 : 0, duration: GROW_MS, easing: EASE, useNativeDriver: true });
    const fade = Animated.timing(clear, { toValue: 0, duration: CLEAR_MS, easing: Easing.out(Easing.quad), useNativeDriver: true });
    const run = m.open ? Animated.sequence([go, fade]) : Animated.parallel([go, Animated.sequence([Animated.delay(GROW_MS - CLEAR_MS), fade])]);
    run.start(({ finished }) => finished && end.current());
    return () => run.stop();
  }, [at, still, grow, clear, m.open]);
  if (still) return null;
  const full = at ?? { x: 0, y: 0, w: window.width, h: window.height };
  const range = (from: number, to: number) => grow.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  return (
    <Animated.View
      ref={layer}
      testID="academy-morph"
      // While a page opens, a second press on the old one opens nothing more.
      pointerEvents={m.open ? 'auto' : 'none'}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      onLayout={() => layer.current?.measureInWindow((x, y, w, h) => setAt({ x, y, w: w || window.width, h: h || window.height }))}
      style={[StyleSheet.absoluteFill, { opacity: at ? clear : 0 }]}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: m.color, borderRadius: 18 },
          {
            transform: [
              { translateX: range(m.box.x - full.x + m.box.w / 2 - full.w / 2, 0) },
              { translateY: range(m.box.y - full.y + m.box.h / 2 - full.h / 2, 0) },
              { scaleX: range(m.box.w / full.w, 1) },
              { scaleY: range(m.box.h / full.h, 1) },
            ],
          },
        ]}
      />
    </Animated.View>
  );
}
