/**
 * The home page's quick-access tiles (Mohamed, 15 Dec, design أ): calm, slow motion inside each tile
 * and a shape that turns slowly behind it, like the video he sent. Every tile stands still when the
 * phone asks for reduced motion, in the state the motion ends on (the sun up, the ring filled).
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { FONTS, type Tokens } from '../theme';
import { atEnd, physicalLeft, physicalRight } from '../sides';
import { useResting } from '../calm';
import { useUi } from '../useUi';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Under Jest the endless loops would keep the test runner busy frame after frame (the build
 * server ran out of memory, 15 Dec), so the tiles are drawn as they rest; the phone animates.
 */
export const LOOPS = typeof process === 'undefined' || !process.env.JEST_WORKER_ID;

/** 0 → 1 over `ms`, again and again (`yoyo`: back to 0 too). Held at 1 when still. */
export function useLoop(ms: number, stillAsked: boolean, { yoyo = false, native = true, delay = 0 } = {}): Animated.Value {
  const resting = useResting();
  // One that runs on the app's own thread gives way to what fills the screen (calm.ts).
  const still = stillAsked || !LOOPS || (!native && resting);
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      v.setValue(1);
      return undefined;
    }
    v.setValue(0);
    const ease = Easing.inOut(Easing.sin);
    const loop = yoyo
      ? Animated.loop(
          Animated.sequence([
            Animated.timing(v, { toValue: 1, duration: ms / 2, easing: ease, useNativeDriver: native }),
            Animated.timing(v, { toValue: 0, duration: ms / 2, easing: ease, useNativeDriver: native }),
          ]),
        )
      : Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: native }));
    const run = delay ? Animated.sequence([Animated.delay(delay), loop]) : loop;
    run.start();
    return () => run.stop();
  }, [still]); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
}

/** 0 → 1 once, when the tile appears. At 1 straight away when still. */
function useOnce(ms: number, stillAsked: boolean, native = true): Animated.Value {
  const still = stillAsked || !LOOPS;
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      v.setValue(1);
      return undefined;
    }
    const run = Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    run.start();
    return () => run.stop();
  }, [still]); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
}

/** The soft shape that turns and changes form behind a tile. */
export function MorphBlob({ color, still, opacity = 0.14 }: { color: string; still: boolean; opacity?: number }) {
  const spin = useLoop(26000, still);
  const breathe = useLoop(9000, still, { yoyo: true });
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: still ? ['20deg', '20deg'] : ['0deg', '360deg'] });
  const scaleX = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.16] });
  const scaleY = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 0.86] });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.blob, { backgroundColor: color, opacity, transform: [{ rotate }, { scaleX }, { scaleY }] }]}
    />
  );
}

function Gradient({ top, bottom, id }: { top: string; bottom: string; id: string }) {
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

interface TileText {
  readonly title: string;
  readonly sub?: string;
  readonly onPress: () => void;
  readonly testID: string;
  readonly still: boolean;
  /** Read aloud; the title and the line under it by default. */
  readonly a11y?: string;
}

/**
 * Morning or evening azkar: the sun rises in a blue morning sky over a hill with cartoon trees
 * (Mohamed, 16 Dec: «السماء زرقاء وفي شمس وشجر كرتوني»), or the moon sways among twinkling stars.
 */
export function SkyTile({ kind, title, sub, progress, onPress, testID, still, dark, a11y }: TileText & { kind: 'm' | 'e'; progress: number; dark: boolean }) {
  const m = kind === 'm';
  // With large text the tile grows, so the title stays under the sun and the trees.
  const big = useWindowDimensions().fontScale > 1.15;
  const look = m
    ? dark
      ? { top: '#1D3F6B', bottom: '#2B5A86', ink: '#F2F8FF', muted: '#C9DDF2', hill: '#2F6B4A', track: 'rgba(255,255,255,0.22)', fill: '#FFC83D' }
      : { top: '#86CDF3', bottom: '#DCF1FB', ink: '#0F2E4F', muted: '#2D5576', hill: '#9BD37A', track: 'rgba(15,46,79,0.14)', fill: '#F0A400' }
    : { top: '#1B2A55', bottom: '#3B3F78', ink: '#F5F3FF', muted: '#CFD3F2', hill: '', track: 'rgba(255,255,255,0.18)', fill: '#F0C873' };
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? [title, sub].filter(Boolean).join('، ')}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, styles.sky, big && styles.skyBig, { backgroundColor: look.bottom }, pressed && styles.pressed]}
    >
      <Gradient top={look.top} bottom={look.bottom} id={`sky-${kind}`} />
      {m ? <Sunrise still={still} hill={look.hill} dark={dark} /> : <NightSky still={still} />}
      <Text style={[styles.title, { color: look.ink }]}>{title}</Text>
      {sub ? <Text style={[styles.sub, { color: look.muted }]}>{sub}</Text> : null}
      <View style={[styles.bar, { backgroundColor: look.track }]}>
        <View style={[styles.barFill, { width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`, backgroundColor: look.fill }]} />
      </View>
    </Pressable>
  );
}

function Sunrise({ still, hill, dark }: { still: boolean; hill: string; dark: boolean }) {
  const { rtl } = useUi();
  const sway = useLoop(4200, still, { yoyo: true });
  const lean = sway.interpolate({ inputRange: [0, 1], outputRange: still ? ['0deg', '0deg'] : ['-3deg', '3deg'] });
  const rise = useOnce(2800, still);
  const glow = useLoop(5000, still, { yoyo: true });
  const translateY = rise.interpolate({ inputRange: [0, 1], outputRange: [44, 0] });
  const scale = glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.22] });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="tile-sunrise">
      {/* the sun where the line starts, the trees where it ends: same place on the phone and the preview */}
      <Animated.View style={[styles.sunWrap, rtl ? physicalRight(rtl, 14) : physicalLeft(rtl, 14), { transform: [{ translateY }] }]}>
        <Animated.View style={[styles.sunGlow, dark && styles.sunGlowDark, { transform: [{ scale }] }]} />
        <View style={styles.sun} />
      </Animated.View>
      {/* a far hill with two round cartoon trees and a cloud, at the end side, above the text */}
      <View style={[styles.trees, atEnd(rtl, 8)]}>
        <Svg width={60} height={50} viewBox="0 0 60 50">
          <Ellipse cx="30" cy="45" rx="30" ry="7" fill={hill} />
          <Rect x="36" y="22" width="4" height="22" rx="2" fill="#8A5A2B" />
          <Rect x="17" y="28" width="3.5" height="16" rx="1.75" fill="#8A5A2B" />
        </Svg>
        <Animated.View style={[styles.crown, { transform: [{ rotate: lean }] }]}>
          <Svg width={60} height={50} viewBox="0 0 60 50">
            <Circle cx="38" cy="17" r="10" fill={dark ? '#3E8E5A' : '#4CAF50'} />
            <Circle cx="31.5" cy="21" r="6" fill={dark ? '#4FA06B' : '#66BB6A'} />
            <Circle cx="44.5" cy="21" r="6.5" fill={dark ? '#357A4D' : '#43A047'} />
            <Circle cx="18.75" cy="25" r="7" fill={dark ? '#4FA06B' : '#7CC576'} />
          </Svg>
        </Animated.View>
      </View>
    </View>
  );
}

const STARS: readonly [string, string, number][] = [
  ['58%', '16%', 0],
  ['76%', '38%', 500],
  ['88%', '14%', 1000],
  ['68%', '58%', 1500],
  ['46%', '34%', 2000],
];

function NightSky({ still }: { still: boolean }) {
  const sway = useLoop(7000, still, { yoyo: true });
  const rotate = sway.interpolate({ inputRange: [0, 1], outputRange: ['-18deg', '-6deg'] });
  const translateY = sway.interpolate({ inputRange: [0, 1], outputRange: [0, 3] });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="tile-night">
      <Animated.View style={[styles.moon, { transform: [{ rotate }, { translateY }] }]}>
        <Svg width={28} height={28} viewBox="0 0 24 24">
          <Path d="M15.5 3.2A9 9 0 1 0 20.8 15 7 7 0 0 1 15.5 3.2z" fill="#F5E7B8" />
        </Svg>
      </Animated.View>
      {STARS.map(([start, top, delay]) => (
        <Star key={`${start}${top}`} start={start} top={top} delay={delay} still={still} />
      ))}
    </View>
  );
}

function Star({ start, top, delay, still }: { start: string; top: string; delay: number; still: boolean }) {
  const v = useLoop(2600, still, { yoyo: true, delay });
  const opacity = still ? 0.9 : v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.2] });
  return <Animated.View style={[styles.star, { start: start as `${number}%`, top: top as `${number}%`, opacity }]} />;
}

/** «المصحف المعلّم»: children before a mihrab, the ayah being repeated lights up. */
/** `stacked`: the picture above the words, for narrow tiles (small phones, large text), so no word is broken. */
export function TeachTile({ title, sub, onPress, testID, still, a11y, stacked = false }: TileText & { stacked?: boolean; rtl?: boolean }) {
  const hl = useLoop(3200, still, { yoyo: true });
  const lit = still ? 1 : hl.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] });
  const art = (
    <View style={[styles.teachArt, stacked && styles.teachArtStacked]} pointerEvents="none" testID="tile-teach-art">
      <View>
        <Svg width={58} height={64} viewBox="0 0 58 64">
          <Path d="M4 64V30a25 25 0 0 1 50 0v34" fill="rgba(255,255,255,0.07)" stroke="#E2C66E" strokeWidth={2} />
          <Rect x="15" y="27" width="28" height="3.5" rx="1.75" fill="rgba(255,255,255,0.45)" />
          <Rect x="15" y="47" width="28" height="3.5" rx="1.75" fill="rgba(255,255,255,0.45)" />
        </Svg>
        <Animated.View style={[styles.ayahLine, { opacity: lit }]} />
      </View>
      <View style={styles.kids}>
        {[0, 1, 2].map((i) => (
          <Kid key={i} delay={i * 350} still={still} />
        ))}
      </View>
    </View>
  );
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? [title, sub].filter(Boolean).join('، ')}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, styles.teach, pressed && styles.pressed]}
    >
      <Gradient top="#0E7A4F" bottom="#05583A" id="teach" />
      <MorphBlob color="#E2C66E" still={still} opacity={0.12} />
      {/* Title and drawing side by side (stacked on narrow phones), laid out by the row
          itself so they can never cover each other (Mohamed's phone, 15 Dec). */}
      <View style={stacked ? styles.teachStack : styles.teachRow}>
        {stacked ? art : null}
        <View style={stacked ? styles.teachTextStacked : styles.teachText}>
          <Text style={[styles.title, styles.onDark]}>{title}</Text>
          {sub ? <Text style={[styles.sub, styles.onDarkMuted]}>{sub}</Text> : null}
        </View>
        {stacked ? null : art}
      </View>
    </Pressable>
  );
}

/** A child sitting before the mihrab, nodding gently as it repeats (no face is drawn). */
function Kid({ delay, still }: { delay: number; still: boolean }) {
  const v = useLoop(2400, still, { yoyo: true, delay });
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: still ? [0, 0] : [0, -2] });
  return (
    <Animated.View style={[styles.kid, { transform: [{ translateY }] }]}>
      <View style={styles.kidHead} />
      <View style={styles.kidBody} />
    </Animated.View>
  );
}

/** A card tile with its colour's shape turning behind it and a small piece of motion in its badge. */
export function SectionTile({ color, art, title, sub, onPress, testID, still, tokens: c, a11y, rtl }: TileText & { color: string; art: ReactNode; tokens: Tokens; rtl: boolean }) {
  // A line of digits only («١٤٪») would otherwise take the left-to-right side in Arabic.
  const dir = { writingDirection: rtl ? 'rtl' : 'ltr' } as const;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? [title, sub].filter(Boolean).join('، ')}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, styles.card, { backgroundColor: c.card, borderColor: c.line }, pressed && styles.pressed]}
    >
      <MorphBlob color={color} still={still} opacity={c.mode === 'dark' ? 0.2 : 0.14} />
      <View style={[styles.badge, { backgroundColor: `${color}1F` }]}>{art}</View>
      <Text style={[styles.title, styles.cardTitle, dir, { color: c.ink }]}>{title}</Text>
      {sub ? <Text style={[styles.sub, dir, { color: c.muted }]}>{sub}</Text> : null}
    </Pressable>
  );
}

/** The khatma ring: fills to the share read when the tile appears. */
export function WirdRing({ color, progress, still }: { color: string; progress: number; still: boolean }) {
  const C = 2 * Math.PI * 15;
  const p = Math.max(0, Math.min(1, progress));
  const v = useOnce(1600, still, false);
  const strokeDashoffset = v.interpolate({ inputRange: [0, 1], outputRange: [C, C * (1 - p)] });
  return (
    <Svg width={28} height={28} viewBox="0 0 36 36" testID="tile-wird-ring">
      <Circle cx="18" cy="18" r="15" fill="none" stroke={`${color}40`} strokeWidth={4} />
      <AnimatedCircle cx="18" cy="18" r="15" fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" strokeDasharray={`${C} ${C}`} strokeDashoffset={strokeDashoffset} transform="rotate(-90 18 18)" />
    </Svg>
  );
}

/** A small section name above a group of tiles («الآن»، «القرآن»، «الكتب»). */
export function SectionLabel({ text, color, testID }: { text: string; color: string; testID?: string }) {
  return (
    <Text testID={testID} accessibilityRole="header" style={[styles.section, { color }]}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, overflow: 'hidden', borderRadius: 20, padding: 12, justifyContent: 'flex-end', gap: 3 },
  sky: { minHeight: 122 },
  skyBig: { minHeight: 146 },
  teach: { minHeight: 150, backgroundColor: '#05583A' },
  card: { minHeight: 112, borderWidth: 1 },
  pressed: { transform: [{ scale: 0.97 }] },
  blob: { position: 'absolute', width: 170, height: 170, top: -70, start: -40, borderTopLeftRadius: 72, borderTopRightRadius: 98, borderBottomRightRadius: 106, borderBottomLeftRadius: 62 },
  title: { fontFamily: FONTS.bold, fontSize: 16 },
  cardTitle: { fontSize: 14.5 },
  sub: { fontFamily: FONTS.regular, fontSize: 12.5 },
  onDark: { color: '#FFFFFF' },
  onDarkMuted: { color: '#CFEBDD' },
  bar: { height: 5, borderRadius: 3, overflow: 'hidden', marginTop: 5 },
  barFill: { height: 5, borderRadius: 3 },
  sunWrap: { position: 'absolute', top: 12, width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  sunGlow: { position: 'absolute', width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,214,90,0.3)' },
  sunGlowDark: { backgroundColor: 'rgba(255,200,61,0.16)' },
  sun: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#FFC83D' },
  hill: { position: 'absolute', bottom: -30, start: '-15%', width: '130%', height: 58, borderRadius: 60, opacity: 0.6 },
  trees: { position: 'absolute', top: 10, width: 60, height: 50 },
  crown: { position: 'absolute', top: 0, left: 0, width: 60, height: 50 },
  moon: { position: 'absolute', top: 12, start: 14 },
  star: { position: 'absolute', width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#FFFFFF' },
  teachRow: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  teachStack: { flex: 1, justifyContent: 'space-between', gap: 8 },
  teachArt: { alignItems: 'center', alignSelf: 'flex-start', width: 64 },
  teachArtStacked: { alignSelf: 'flex-end' },
  ayahLine: { position: 'absolute', top: 37, start: 15, width: 28, height: 3.5, borderRadius: 1.75, backgroundColor: '#F3D77E' },
  kids: { flexDirection: 'row', gap: 6, marginTop: -8 },
  kid: { alignItems: 'center' },
  kidHead: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#F6E7C1' },
  kidBody: { width: 15, height: 11, borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: '#CFEBDD', marginTop: 1 },
  teachText: { flex: 1, minWidth: 0, gap: 3 },
  teachTextStacked: { gap: 3 },
  badge: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginBottom: 'auto', overflow: 'hidden' },
  section: { fontFamily: FONTS.bold, fontSize: 14, marginBottom: -6 },
  hint: { position: 'absolute', bottom: 14, overflow: 'hidden' },
  hintWindow: { width: 24, height: 42, overflow: 'hidden' },
});

/**
 * «انزل، تحت شيء» (Mohamed, 15 Dec, design أ): a thin arrow at the screen's side that draws itself
 * from its tail to its head, glows, then fades, and again. Shown while there is more below the
 * screen; the home page hides it for good after the first scroll down. Still and shown under
 * reduced motion.
 */
export function ScrollHint({ color, still: stillAsked, rtl, testID = 'home-scroll-hint' }: { color: string; still: boolean; rtl: boolean; testID?: string }) {
  const still = stillAsked || !LOOPS;
  const v = useRef(new Animated.Value(still ? 0.5 : 0)).current;
  useEffect(() => {
    if (still) {
      v.setValue(0.5);
      return undefined;
    }
    v.setValue(0);
    // By the phone itself, not by the app's thread on each frame: it runs for as long as home is at its top.
    const run = Animated.loop(Animated.timing(v, { toValue: 1, duration: 3200, easing: Easing.linear, useNativeDriver: true }));
    run.start();
    return () => run.stop();
  }, [still]); // eslint-disable-line react-hooks/exhaustive-deps
  const opacity = v.interpolate({ inputRange: [0, 0.6, 0.85, 1], outputRange: [1, 1, 0, 0] });
  // A window that comes down over the arrow while the arrow stays in its place: it is drawn from its tail to its head.
  const drawn = [0, 0.46, 1];
  const window = v.interpolate({ inputRange: drawn, outputRange: [-HINT_H, 0, 0] });
  const back = v.interpolate({ inputRange: drawn, outputRange: [HINT_H, 0, 0] });
  const lines = (w: number, o: number) => (
    <>
      <Path d="M12 3V37" stroke={color} strokeWidth={w} strokeOpacity={o} strokeLinecap="round" fill="none" />
      <Path d="M3.5 29L12 38.5L20.5 29" stroke={color} strokeWidth={w} strokeOpacity={o} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  );
  return (
    <Animated.View pointerEvents="none" testID={testID} style={[styles.hint, atEnd(rtl, 6), { opacity }]}>
      <Animated.View style={[styles.hintWindow, { transform: [{ translateY: window }] }]}>
        <Animated.View style={{ transform: [{ translateY: back }] }}>
          <Svg width={24} height={HINT_H} viewBox="0 0 24 42">
            {/* The glow: the same strokes, wide and faint, under the arrow. */}
            {lines(9, 0.18)}
            {lines(5.5, 0.3)}
            {lines(3, 1)}
          </Svg>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}
const HINT_H = 42;
