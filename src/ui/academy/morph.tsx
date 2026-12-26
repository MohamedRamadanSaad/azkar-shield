/**
 * A button that turns into what it opens (board «نظام إدارة الأكاديميات», design أ). A tile opens like a sheet of the
 * app's own paper: its colour is gone in the first moments and the paper grows over the screen, so the page never
 * takes the card's colour (Mohamed, 26 Dec); on the way back it shrinks into the tile again. «إعلان جديد» and the
 * other «+» buttons turn into their own form in the same way, and the form back into the button. One layer over the
 * whole app (AppShell) draws it, moved by the native driver alone.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View, type HostInstance } from 'react-native';
import { softLayout } from '../motion';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';
import type { AcademyView } from './views';

const GROW_MS = 360;
const CLEAR_MS = 200;
/** By then the box has all but the last of its way behind it. */
const COVER_MS = 230;
/** A form is smaller than a page: its way is shorter. */
const FORM_MS = 300;

interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
interface Move {
  readonly box: Box;
  /** The button's own colour, gone at once. */
  readonly color: string;
  /** What it becomes: a form's place, or the whole screen. */
  readonly to?: Box;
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

/** Where it is on the screen now; null where that cannot be known at once. */
function boxOf(ref: RefObject<HostInstance | null>): Box | null {
  const el = ref.current as (HostInstance & { getBoundingClientRect?: () => { x: number; y: number; width: number; height: number } }) | null;
  const r = el?.getBoundingClientRect?.();
  return r && r.width > 0 && r.height > 0 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
}

/** Opens a page out of `from`; where it cannot be measured the page simply opens. */
export function morphTo(from: RefObject<HostInstance | null>, at: AcademyView['at'], color: string, go: () => void): void {
  let gone = false;
  const start = (box?: Box | null) => {
    if (gone) return;
    gone = true;
    if (!box || box.w <= 0) return go();
    origins.set(at, { box, color });
    if (noMotion) return go();
    set({ box, color, open: true, key: (keys += 1) });
    // The new page takes its place once the box covers the old one, so neither is seen changing.
    setTimeout(go, COVER_MS);
  };
  const now = boxOf(from);
  if (now) return start(now);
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

/**
 * A button and the form it turns into, on one page. `button` goes on the button's wrapper, `Form` wraps the form,
 * and `turn` shows or hides it (`show` is what the page itself does).
 */
export interface FormMorph {
  readonly button: RefObject<HostInstance | null>;
  readonly form: RefObject<HostInstance | null>;
  /** The button's place while its form is open. */
  readonly from: RefObject<{ box: Box; color: string } | null>;
  readonly turn: (on: boolean, show: () => void) => void;
}
export function useFormMorph(): FormMorph {
  const { tokens: c } = useUi();
  const button = useRef<HostInstance>(null);
  const form = useRef<HostInstance>(null);
  const from = useRef<{ box: Box; color: string } | null>(null);
  const color = c.accent;
  const turn = useCallback(
    (on: boolean, show: () => void) => {
      if (on) {
        const box = noMotion ? null : boxOf(button);
        from.current = box && { box, color };
        // The form measures itself as it comes, and the button grows to it (MorphForm).
        if (!box) softLayout();
        return show();
      }
      const o = from.current;
      const box = o && boxOf(form);
      from.current = null;
      if (o && box) set({ ...o, to: box, open: false, key: (keys += 1) });
      else softLayout();
      show();
    },
    [color],
  );
  return useMemo(() => ({ button, form, from, turn }), [turn]);
}

/** The «+» button at the foot of a page, where its form can find it. */
export function MorphButton({ morph, children }: { morph: FormMorph; children: ReactNode }) {
  return <View ref={morph.button} collapsable={false}>{children}</View>;
}

/** The form: unseen while the button travels to its place, then there. */
export function MorphForm({ morph, children }: { morph: FormMorph; children: ReactNode }) {
  const seen = useMemo(() => new Animated.Value(morph.from.current ? 0 : 1), [morph]);
  useLayoutEffect(() => {
    const o = morph.from.current;
    if (!o) return;
    const to = boxOf(morph.form);
    if (to) set({ ...o, to, open: true, key: (keys += 1) });
    const run = Animated.timing(seen, { toValue: 1, duration: 140, delay: to ? FORM_MS - 60 : 0, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [morph, seen]);
  return <Animated.View ref={morph.form} collapsable={false} needsOffscreenAlphaCompositing style={{ opacity: seen }}>{children}</Animated.View>;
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

/** The paper goes a little past the screen's edges, so its round corners leave none of the page uncovered. */
const PAST = 1.08;

function Morph({ move: m, still, onEnd }: { move: Move; still: boolean; onEnd: () => void }) {
  const { tokens: c } = useUi();
  const layer = useRef<HostInstance>(null);
  const window = useWindowDimensions();
  /** This layer's own box on the screen: the button's is measured from the screen's corner. */
  const [at, setAt] = useState<Box | null>(null);
  const grow = useMemo(() => new Animated.Value(m.open ? 0 : 1), [m]);
  const clear = useMemo(() => new Animated.Value(1), []);
  const end = useRef(onEnd);
  end.current = onEnd;
  const form = !!m.to;
  const way = form ? FORM_MS : GROW_MS;
  const [growing, setGrowing] = useState(m.open);
  useEffect(() => {
    const timer = setTimeout(() => setGrowing(false), way);
    return () => clearTimeout(timer);
  }, [way]);
  useEffect(() => {
    if (still) end.current();
    // Never left over the app, whatever happens to the movement.
    const timer = setTimeout(() => end.current(), GROW_MS + CLEAR_MS + 600);
    return () => clearTimeout(timer);
  }, [still]);
  useEffect(() => {
    if (!at || still) return;
    const go = Animated.timing(grow, { toValue: m.open ? 1 : 0, duration: way, easing: EASE, useNativeDriver: true });
    const fade = Animated.timing(clear, { toValue: 0, duration: CLEAR_MS, easing: Easing.out(Easing.quad), useNativeDriver: true });
    const run = m.open ? Animated.sequence([go, fade]) : Animated.parallel([go, Animated.sequence([Animated.delay(way - CLEAR_MS), fade])]);
    run.start(({ finished }) => finished && end.current());
    return () => run.stop();
  }, [at, still, grow, clear, m.open, way]);
  if (still) return null;
  const self = at ?? { x: 0, y: 0, w: window.width, h: window.height };
  // A long form is followed no further than the screen's end.
  const to = m.to ? { x: m.to.x - self.x, y: m.to.y - self.y, w: m.to.w, h: Math.min(m.to.h, self.h - (m.to.y - self.y)) } : { x: 0, y: 0, w: self.w, h: self.h };
  const past = form ? 1 : PAST;
  const range = (from: number, end_: number) => grow.interpolate({ inputRange: [0, 1], outputRange: [from, end_] });
  return (
    <Animated.View
      ref={layer}
      testID="academy-morph"
      // While a page opens, a second press on the old one opens nothing more; once it covers, the new one takes the presses.
      pointerEvents={growing ? 'auto' : 'none'}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      onLayout={() => {
        const box = boxOf(layer);
        if (box) setAt(box);
        else layer.current?.measureInWindow((x, y, w, h) => setAt({ x, y, w: w || window.width, h: h || window.height }));
      }}
      style={[StyleSheet.absoluteFill, { opacity: at ? clear : 0 }]}
    >
      <Animated.View
        testID="morph-box"
        style={[
          s.box,
          { left: to.x, top: to.y, width: to.w, height: to.h, backgroundColor: form ? c.card : c.bg },
          {
            transform: [
              { translateX: range(m.box.x - self.x + m.box.w / 2 - (to.x + to.w / 2), 0) },
              { translateY: range(m.box.y - self.y + m.box.h / 2 - (to.y + to.h / 2), 0) },
              { scaleX: range(m.box.w / to.w, past) },
              { scaleY: range(m.box.h / to.h, past) },
            ],
          },
        ]}
      >
        <Animated.View style={[StyleSheet.absoluteFill, s.first, { backgroundColor: m.color, opacity: grow.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 0, 0] }) }]} />
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  box: { position: 'absolute', borderRadius: 30, boxShadow: '0 10px 34px rgba(15,35,71,0.28)' },
  first: { borderRadius: 30 },
});
