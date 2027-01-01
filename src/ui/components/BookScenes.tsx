/**
 * The home page's book cards with gentle drawn scenes (Mohamed, 15 Dec, design أ; Hisn and the
 * Forty side by side so the cards take little room):
 * - رياض الصالحين: green hills, sprouts growing, a river flowing, a tree whose leaves are golden
 *   Arabic letters that glint.
 * - حصن المسلم: a fortress on a hill with a shield on its tower, a soft light, clouds passing.
 * - الأربعون النووية: a calm night, an open book on its stand, a lamp, and 42 stars, as many lit
 *   as hadiths memorised.
 * No people or faces. The drawings sit at the end side and the title at the start, so the two
 * never cover each other at any width. Everything stands still under reduced motion.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type LayoutChangeEvent, type HostInstance } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { FONTS } from '../theme';
import { LOOPS, useLoop } from './HomeTiles';
import { atEnd, physicalLeft } from '../sides';

const AnimatedPath = Animated.createAnimatedComponent(Path);
/** The card's end side, written out: the drawings sit there, away from the title, in any build. */
const endSide = atEnd;
const AnimatedG = Animated.createAnimatedComponent(G);

function Sky({ id, top, bottom }: { id: string; top: string; bottom: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 10 10" pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="1" stopColor={bottom} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="10" height="10" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Ground across the whole card: stretches to any width. */
function Hills({ back, front }: { back: string; front: string }) {
  return (
    <Svg style={styles.hills} viewBox="0 0 300 60" preserveAspectRatio="none" pointerEvents="none">
      <Path d="M0 18Q80 0 160 16T300 10V60H0Z" fill={back} />
      <Path d="M0 36Q70 24 140 38T300 34V60H0Z" fill={front} />
    </Svg>
  );
}

const LETTERS = ['ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل'];
/** The letter leaves, in three groups that glint one after another. */
const LEAVES = LETTERS.map((l, i) => {
  const a = (i / LETTERS.length) * Math.PI * 2;
  const r = 12 + (i % 3) * 8;
  return { l, x: 46 + Math.cos(a) * r * 1.3, y: 34 + Math.sin(a) * r * 0.85, g: i % 3 };
});

function RiyadhArt({ still, rtl }: { still: boolean; rtl: boolean }) {
  const glint = useLoop(3000, still, { yoyo: true, native: false });
  const flow = useLoop(2600, still, { native: false });
  const grow = useLoop(6000, still, { native: false });
  const groupOpacity = (g: number) =>
    still ? 1 : glint.interpolate({ inputRange: [0, 0.33, 0.66, 1], outputRange: g === 0 ? [1, 0.45, 1, 1] : g === 1 ? [1, 1, 0.45, 1] : [0.45, 1, 1, 0.45] });
  const dashOffset = flow.interpolate({ inputRange: [0, 1], outputRange: [0, -40] });
  // Each sprout's stem draws upwards, one after another, then stays.
  const stem = (i: number) => (still ? 0 : grow.interpolate({ inputRange: [0, 0.08 * i + 0.01, 0.08 * i + 0.25, 1], outputRange: [14, 14, 0, 0] }));
  return (
    <>
      <Hills back="#A9DA92" front="#7CC56F" />
      <Svg style={styles.river} viewBox="0 0 300 24" preserveAspectRatio="none" pointerEvents="none">
        <Path d="M-10 14C40 2 90 24 150 12S250 2 310 14" stroke="#5DB7E8" strokeWidth={9} fill="none" strokeLinecap="round" />
        <AnimatedPath d="M-10 14C40 2 90 24 150 12S250 2 310 14" stroke="#E6F7FF" strokeWidth={2} strokeDasharray="7 13" strokeDashoffset={still ? 0 : dashOffset} fill="none" strokeLinecap="round" />
      </Svg>
      <View style={[styles.riyadhArt, endSide(rtl, 4)]} pointerEvents="none" testID="scene-riyadh">
        <Svg width={150} height={92} viewBox="0 0 150 92">
          {/* The tree stands at the card's edge and the sprouts toward the title, on either side. */}
          <G transform={rtl ? undefined : 'translate(-84 0)'}>
          {[96, 110, 124, 138].map((x, i) => (
            <G key={x}>
              <AnimatedPath d={`M${x} 82V${68 - (i % 2) * 3}`} stroke="#3E8E3A" strokeWidth={2} strokeDasharray="14 14" strokeDashoffset={stem(i)} />
              <Ellipse cx={x - 4} cy={72 - (i % 2) * 3} rx={4.5} ry={2.2} fill="#56B04F" transform={`rotate(-30 ${x - 4} ${72 - (i % 2) * 3})`} />
              <Ellipse cx={x + 4} cy={70 - (i % 2) * 3} rx={4.5} ry={2.2} fill="#6CC764" transform={`rotate(30 ${x + 4} ${70 - (i % 2) * 3})`} />
            </G>
          ))}
          </G>
          <G transform={rtl ? undefined : 'translate(58 0)'}>
          <Path d="M48 88C46 70 50 56 47 38" stroke="#8A5A2B" strokeWidth={6} strokeLinecap="round" fill="none" />
          <Path d="M48 62L36 52M47 54L58 44" stroke="#8A5A2B" strokeWidth={3} strokeLinecap="round" />
          <Ellipse cx={46} cy={34} rx={40} ry={28} fill="#2F7D3A" opacity={0.2} />
          {[0, 1, 2].map((g) => (
            <AnimatedG key={g} opacity={groupOpacity(g)}>
              {LEAVES.filter((p) => p.g === g).map((p) => (
                <SvgText key={p.l} x={p.x} y={p.y} fontSize={11} fontWeight="700" fill="#D9A72E" textAnchor="middle">
                  {p.l}
                </SvgText>
              ))}
            </AnimatedG>
          ))}
          </G>
        </Svg>
      </View>
    </>
  );
}

/** A small cloud that crosses the card from one side to the other. */
function Cloud({ width, still, delay, top, scale }: { width: number; still: boolean; delay: number; top: number; scale: number }) {
  const v = useRef(new Animated.Value(still ? 0.3 : 0)).current;
  useEffect(() => {
    if (still || !width || !LOOPS) return undefined;
    v.setValue(0);
    const run = Animated.sequence([
      Animated.delay(delay),
      Animated.loop(Animated.timing(v, { toValue: 1, duration: 22000, easing: Easing.linear, useNativeDriver: true })),
    ]);
    run.start();
    return () => run.stop();
  }, [still, width]); // eslint-disable-line react-hooks/exhaustive-deps
  const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [-50, Math.max(width, 100) + 10] });
  return (
    <Animated.View pointerEvents="none" style={[styles.cloud, { top, left: 0, transform: [{ translateX }, { scale }] }]}>
      <Svg width={40} height={16} viewBox="0 0 40 16">
        <Ellipse cx={16} cy={10} rx={16} ry={6} fill="#FFFFFF" />
        <Ellipse cx={26} cy={7} rx={11} ry={7} fill="#FFFFFF" />
      </Svg>
    </Animated.View>
  );
}

function HisnArt({ still, width, rtl }: { still: boolean; width: number; rtl: boolean }) {
  const glow = useLoop(4200, still, { yoyo: true });
  const opacity = still ? 0.35 : glow.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.45] });
  const scale = glow.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.12] });
  return (
    <>
      <Cloud width={width} still={still} delay={0} top={10} scale={1} />
      <Cloud width={width} still={still} delay={9000} top={26} scale={0.7} />
      <Hills back="#C3E0B3" front="#9CCB8B" />
      <View style={[styles.hisnArt, endSide(rtl, 10)]} pointerEvents="none" testID="scene-hisn">
        <Animated.View style={[styles.hisnGlow, { opacity, transform: [{ scale }] }]} />
        <Svg width={76} height={74} viewBox="0 0 76 74">
          <Path d="M4 72V34h7v-5h6v5h7v-5h6v5h7v-5h6v5h7v38z" fill="#E9DCC0" stroke="#B49A6A" strokeWidth={1.3} />
          <Path d="M34 72V12h5v-5h5v5h5v-5h5v5h5v60z" fill="#F2E7CF" stroke="#B49A6A" strokeWidth={1.3} />
          <Path d="M38 72V60a8 8 0 0 1 16 0v12z" fill="#8A6A3B" />
          <Path d="M46 18l8 3.5v5c0 4.5-3.5 8-8 9.8-4.5-1.8-8-5.3-8-9.8v-5z" fill="#2563EB" stroke="#FFFFFF" strokeWidth={1.1} />
          <Path d="M42.5 26.5l2.6 2.6 4.5-5" stroke="#FFFFFF" strokeWidth={1.5} fill="none" strokeLinecap="round" />
        </Svg>
      </View>
    </>
  );
}

/** 42 stars in an arc; `lit` of them glow gold and twinkle. */
const STAR_POINTS = Array.from({ length: 42 }, (_, i) => {
  const a = Math.PI * (0.06 + 0.88 * (i / 41));
  const r = 30 + (i % 3) * 7;
  return { x: 80 + Math.cos(a) * r * 2.2, y: 52 - Math.sin(a) * r };
});

function NawawiArt({ still, lit, rtl }: { still: boolean; lit: number; rtl: boolean }) {
  const tw = useLoop(2800, still, { yoyo: true, native: false });
  const lamp = useLoop(3200, still, { yoyo: true });
  const litOpacity = still ? 1 : tw.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] });
  const lampOpacity = still ? 0.45 : lamp.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.22] });
  const n = Math.max(0, Math.min(42, lit));
  return (
    <>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 160 110" preserveAspectRatio="xMidYMin slice" pointerEvents="none">
        {STAR_POINTS.slice(n).map((p, i) => (
          <Circle key={`d${i}`} cx={p.x} cy={p.y} r={1.2} fill="#C9D2F5" opacity={0.55} />
        ))}
        <AnimatedG opacity={litOpacity}>
          {STAR_POINTS.slice(0, n).map((p, i) => (
            <Circle key={`l${i}`} cx={p.x} cy={p.y} r={2.2} fill="#FFD35A" />
          ))}
        </AnimatedG>
      </Svg>
      <View style={[styles.nawawiArt, endSide(rtl, 6)]} pointerEvents="none" testID="scene-nawawi">
        {/* Over the lamp, which the drawing keeps at x 60 of 84 in every language. */}
        <Animated.View style={[styles.lampGlow, physicalLeft(rtl, 36), { opacity: lampOpacity }]} />
        <Svg width={84} height={78} viewBox="0 0 84 78">
          <Path d="M60 0V20" stroke="#C9A24A" strokeWidth={1.3} />
          <Path d="M52 22h16l-3 15h-10z" fill="#F4C25B" stroke="#B9862A" strokeWidth={1.1} />
          <Path d="M10 76L32 52M54 76L32 52" stroke="#A0703A" strokeWidth={5} strokeLinecap="round" />
          <Path d="M6 52q13-8 26 0q13-8 26 0v-4q-13-8-26 0q-13-8-26 0z" fill="#FFF8E6" stroke="#D9C79A" strokeWidth={1} />
          <Path d="M12 49q9-5 18 0M36 49q9-5 18 0" stroke="#C7B68A" strokeWidth={0.8} fill="none" />
        </Svg>
      </View>
    </>
  );
}

export type BookKind = 'riyadh' | 'hisn' | 'nawawi';

const LOOK: Record<BookKind, { top: string; bottom: string; dark: boolean }> = {
  riyadh: { top: '#D8F0FA', bottom: '#F3FBEA', dark: false },
  hisn: { top: '#CFE5FA', bottom: '#EFF7FE', dark: false },
  nawawi: { top: '#1E2A5A', bottom: '#3C3F7E', dark: true },
};

/** A book card: the scene behind, the title and its line in a soft label at the start side. */
export function BookCard({ kind, title, sub, onPress, testID, still, lit = 0, rtl, wide = false, place }: {
  kind: BookKind;
  title: string;
  sub: string;
  onPress: () => void;
  testID: string;
  still: boolean;
  /** The Forty: how many stars glow (hadiths memorised). */
  lit?: number;
  rtl: boolean;
  wide?: boolean;
  /** Where the tour finds it (ui/tour). */
  place?: (node: HostInstance | null) => void;
}) {
  const look = LOOK[kind];
  const [width, setWidth] = useState(0);
  const dir = { writingDirection: rtl ? 'rtl' : 'ltr' } as const;
  return (
    <Pressable
      ref={place}
      collapsable={false}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title}، ${sub}`}
      onPress={onPress}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={({ pressed }) => [styles.card, wide ? styles.wide : styles.half, { backgroundColor: look.bottom }, pressed && styles.pressed]}
    >
      <Sky id={`book-${kind}`} top={look.top} bottom={look.bottom} />
      {kind === 'riyadh' ? <RiyadhArt still={still} rtl={rtl} /> : kind === 'hisn' ? <HisnArt still={still} width={width} rtl={rtl} /> : <NawawiArt still={still} lit={lit} rtl={rtl} />}
      <View style={[styles.label, look.dark ? styles.labelDark : styles.labelLight, !wide && styles.labelHalf]}>
        <Text style={[styles.title, dir, { color: look.dark ? '#FFFFFF' : '#1B2130' }]}>{title}</Text>
        <Text style={[styles.sub, dir, { color: look.dark ? '#DDE2F8' : '#3F4856' }]}>{sub}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', borderRadius: 20, justifyContent: 'flex-end' },
  wide: { minHeight: 118 },
  // Half cards: the title on top, the drawing in the room kept free under it.
  half: { flex: 1, justifyContent: 'flex-start', paddingBottom: 78 },
  pressed: { transform: [{ scale: 0.98 }] },
  hills: { position: 'absolute', start: 0, end: 0, bottom: 0, height: 40 },
  river: { position: 'absolute', start: 0, end: 0, bottom: 2, height: 16 },
  riyadhArt: { position: 'absolute', bottom: 6 },
  hisnArt: { position: 'absolute', bottom: 8, alignItems: 'center' },
  hisnGlow: { position: 'absolute', top: -14, width: 96, height: 96, borderRadius: 48, backgroundColor: '#FFF1B8' },
  cloud: { position: 'absolute' },
  nawawiArt: { position: 'absolute', bottom: 4 },
  lampGlow: { position: 'absolute', top: -4, width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFD98A' },
  label: { alignSelf: 'flex-start', margin: 8, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, maxWidth: '62%', gap: 1 },
  labelHalf: { maxWidth: '100%', alignSelf: 'stretch' },
  labelLight: { backgroundColor: 'rgba(255,255,255,0.9)' },
  labelDark: { backgroundColor: 'rgba(12,18,44,0.72)' },
  title: { fontFamily: FONTS.bold, fontSize: 14.5 },
  sub: { fontFamily: FONTS.regular, fontSize: 12 },
});
