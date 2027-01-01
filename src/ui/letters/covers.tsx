/** The covers of «بريد درع المسلم», still or moving: what is in each is in scenes.ts. */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useReducedMotion } from '../useBreath';
import { FIELD, momentsOf, partsOf, pinOf, poseAt, SCENES, standing, type Layer, type Scene, type Shape } from './scenes';

/** A field of eight-pointed stars, as one path: `d` for a star of half-side `r` at every point. */
export function starsPath(points: readonly (readonly [number, number])[], r: number): string {
  const far = r * Math.SQRT2;
  return points.map(([x, y]) => `M${x - r} ${y - r}h${2 * r}v${2 * r}h${-2 * r}ZM${x} ${(y - far).toFixed(1)}L${(x + far).toFixed(1)} ${y}L${x} ${(y + far).toFixed(1)}L${(x - far).toFixed(1)} ${y}Z`).join('');
}
export const grid = (cols: number, rows: number, w: number, h: number, x0: number, y0: number) =>
  Array.from({ length: cols * rows }, (_, i) => [(i % cols) * w + x0, Math.floor(i / cols) * h + y0] as const);
/** `n` rays around a point, from one angle to another, between two distances. */
export const raysPath = (n: number, from: number, to: number, a: number, b: number, cx: number, cy: number) =>
  Array.from({ length: n }, (_, i) => {
    const t = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180;
    return `M${(cx + a * Math.cos(t)).toFixed(1)} ${(cy + a * Math.sin(t)).toFixed(1)}L${(cx + b * Math.cos(t)).toFixed(1)} ${(cy + b * Math.sin(t)).toFixed(1)}`;
  }).join('');


const hex = (c: string) => c.replace('#', '');
/** The shapes of a layer. `id` keeps its light apart from every other picture's. */
function Shapes({ of, id }: { of: readonly Shape[]; id: string }) {
  return (
    <>
      {of.filter((x) => x.glow).map((x) => (
        <Defs key={`g${x.d}`}>
          <RadialGradient id={`light-${id}-${hex(x.f!)}`}>
            <Stop offset="0" stopColor={x.f} stopOpacity={0.95} />
            <Stop offset="1" stopColor={x.f} stopOpacity={0} />
          </RadialGradient>
        </Defs>
      ))}
      {of.map((x) => <Path key={x.d} d={x.d} transform={x.t} fill={x.glow ? `url(#light-${id}-${hex(x.f!)})` : (x.f ?? 'none')} stroke={x.s} strokeWidth={x.w} strokeLinecap="round" strokeLinejoin="round" opacity={x.o ?? 1} />)}
    </>
  );
}
function Ground({ of, id }: { of: Scene; id: string }) {
  return (
    <>
      {of.sky.length > 1 ? (
        <Defs>
          <LinearGradient id={`sky-${id}`} x1="0" y1="0" x2="0" y2="1">
            {of.sky.map((c, i) => <Stop key={c} offset={i / (of.sky.length - 1)} stopColor={c} />)}
          </LinearGradient>
        </Defs>
      ) : null}
      <Rect width={360} height={400} fill={of.sky.length > 1 ? `url(#sky-${id})` : of.sky[0]} />
      {of.field ? <Path d={FIELD} fill="none" stroke="#fff" strokeWidth={1.5} opacity={0.13} /> : null}
    </>
  );
}
const Shade = ({ id }: { id: string }) => (
  <>
    <Defs>
      <LinearGradient id={`shade-${id}`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0.3" stopColor="#000" stopOpacity={0} />
        <Stop offset="1" stopColor="#000" stopOpacity={0.72} />
      </LinearGradient>
    </Defs>
    <Rect width={360} height={400} fill={`url(#shade-${id})`} />
  </>
);
const HIDDEN = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

/** One layer that moves, as large as its own part of the picture, so the phone keeps no more than it needs. */
const Moving = memo(function Moving({ layer, id, k, left, top }: { layer: Layer; id: string; k: number; left: number; top: number }) {
  const clock = useRef(new Animated.Value(0, { useNativeDriver: Platform.OS !== 'web' })).current;
  const m = layer.move!;
  useEffect(() => {
    clock.setValue(0);
    const loop = Animated.loop(Animated.timing(clock, { toValue: 1, duration: m.s * 1000, easing: Easing.linear, useNativeDriver: true, isInteraction: false }));
    loop.start();
    return () => loop.stop();
  }, [clock, m]);
  const [x, y, w, h] = layer.box;
  const style = useMemo(() => {
    const at = [...momentsOf(m)];
    const poses = at.map((u) => poseAt(m, u));
    const has = partsOf(m);
    const go = (p: 'x' | 'y' | 'kx' | 'ky' | 'o', by = 1) => clock.interpolate({ inputRange: at, outputRange: poses.map((q) => q[p] * by) });
    return {
      ...(has.includes('o') ? { opacity: go('o') } : null),
      transform: [
        ...(has.includes('x') ? [{ translateX: go('x', k) }] : []),
        ...(has.includes('y') ? [{ translateY: go('y', k) }] : []),
        ...(has.includes('r') ? [{ rotate: clock.interpolate({ inputRange: at, outputRange: poses.map((q) => `${q.r.toFixed(2)}deg`) }) }] : []),
        ...(has.includes('kx') ? [{ scaleX: go('kx') }] : []),
        ...(has.includes('ky') ? [{ scaleY: go('ky') }] : []),
      ],
    };
  }, [clock, m, k]);
  const [px, py] = pinOf(layer);
  return (
    <Animated.View style={[styles.layer, { left: left + x * k, top: top + y * k, width: w * k, height: h * k, transformOrigin: [(px - x) * k, (py - y) * k, 0] }, style]}>
      <Svg width={w * k} height={h * k} viewBox={`${x} ${y} ${w} ${h}`}><Shapes of={layer.shapes} id={id} /></Svg>
    </Animated.View>
  );
});

/**
 * A cover, by its number. `shade`: darker towards its foot, where the title is written. `moving`: its layers move, where the
 * phone does not ask for less motion; otherwise it is one still picture of the same.
 */
export const Cover = memo(function Cover({ k, shade = false, id, moving = false }: { k: number; shade?: boolean; id: string; moving?: boolean }) {
  const scene = SCENES[k] ?? SCENES[0]!;
  const still = useReducedMotion();
  const [room, setRoom] = useState<{ w: number; h: number } | null>(null);
  const measure = moving ? (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setRoom((r) => (r && Math.abs(r.w - w) < 0.5 && Math.abs(r.h - h) < 0.5 ? r : w > 0 && h > 0 ? { w, h } : r));
  } : undefined;
  if (!moving || still || !room) {
    return (
      <View style={styles.fill} {...HIDDEN} onLayout={measure}>
        <Svg width="100%" height="100%" viewBox="0 0 360 400" preserveAspectRatio="xMidYMid slice">
          <Ground of={scene} id={id} />
          {scene.layers.map((l, i) => {
            const at = standing(l);
            return at.opacity > 0 ? <G key={i} transform={at.transform} opacity={at.opacity}><Shapes of={l.shapes} id={`${id}-${i}`} /></G> : null;
          })}
          {shade ? <Shade id={id} /> : null}
        </Svg>
      </View>
    );
  }
  // As «xMidYMid slice»: it fills its room and is cut evenly at the sides.
  const by = Math.max(room.w / 360, room.h / 400);
  const left = (room.w - 360 * by) / 2;
  const top = (room.h - 400 * by) / 2;
  // The ground and the shade fill the room themselves: while it changes, nothing under them is seen.
  const fill = { width: '100%', height: '100%', viewBox: '0 0 360 400', preserveAspectRatio: 'xMidYMid slice' } as const;
  return (
    <View testID={`cover-moving-${k}`} style={styles.fill} {...HIDDEN} onLayout={measure}>
      <View style={StyleSheet.absoluteFill}><Svg {...fill}><Ground of={scene} id={id} /></Svg></View>
      {scene.layers.map((l, i) =>
        l.move ? <Moving key={`${k}-${i}`} layer={l} id={`${id}-${i}`} k={by} left={left} top={top} /> : (
          <View key={`${k}-${i}`} style={[styles.layer, { left: left + l.box[0] * by, top: top + l.box[1] * by }]}>
            <Svg width={l.box[2] * by} height={l.box[3] * by} viewBox={l.box.join(' ')}><Shapes of={l.shapes} id={`${id}-${i}`} /></Svg>
          </View>
        ))}
      {shade ? <View style={StyleSheet.absoluteFill}><Svg {...fill}><Shade id={id} /></Svg></View> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, overflow: 'hidden', direction: 'ltr' },
  layer: { position: 'absolute' },
});
