/**
 * The home page's quick-access tiles (Mohamed, 15 Dec, design أ): calm, slow motion inside each tile
 * and a shape that turns slowly behind it, like the video he sent. Every tile stands still when the
 * phone asks for reduced motion, in the state the motion ends on (the sun up, the ring filled).
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { FONTS, type Tokens } from '../theme';
import { Icon, type IconName } from './Icon';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

/** 0 → 1 over `ms`, again and again (`yoyo`: back to 0 too). Held at 1 when still. */
export function useLoop(ms: number, still: boolean, { yoyo = false, native = true, delay = 0 } = {}): Animated.Value {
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
function useOnce(ms: number, still: boolean, native = true): Animated.Value {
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

/** Morning or evening azkar: the sun rises in a warm sky, or the moon sways among twinkling stars. */
export function SkyTile({ kind, title, sub, progress, onPress, testID, still, dark, a11y }: TileText & { kind: 'm' | 'e'; progress: number; dark: boolean }) {
  const m = kind === 'm';
  const look = m
    ? dark
      ? { top: '#4A3B18', bottom: '#2A2416', ink: '#FFE7B3', muted: '#E4CB91', hill: '#5C4A1E', track: 'rgba(255,231,179,0.22)', fill: '#F2B53A' }
      : { top: '#FFE3A6', bottom: '#FFF6E3', ink: '#5E4100', muted: '#7D5E16', hill: '#F3D48A', track: 'rgba(107,74,0,0.14)', fill: '#D9930F' }
    : { top: '#1B2A55', bottom: '#3B3F78', ink: '#F5F3FF', muted: '#CFD3F2', hill: '', track: 'rgba(255,255,255,0.18)', fill: '#F0C873' };
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? [title, sub].filter(Boolean).join('، ')}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, styles.sky, { backgroundColor: look.bottom }, pressed && styles.pressed]}
    >
      <Gradient top={look.top} bottom={look.bottom} id={`sky-${kind}`} />
      {m ? <Sunrise still={still} hill={look.hill} /> : <NightSky still={still} />}
      <Text style={[styles.title, { color: look.ink }]}>{title}</Text>
      {sub ? <Text style={[styles.sub, { color: look.muted }]}>{sub}</Text> : null}
      <View style={[styles.bar, { backgroundColor: look.track }]}>
        <View style={[styles.barFill, { width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`, backgroundColor: look.fill }]} />
      </View>
    </Pressable>
  );
}

function Sunrise({ still, hill }: { still: boolean; hill: string }) {
  const rise = useOnce(2800, still);
  const glow = useLoop(5000, still, { yoyo: true });
  const translateY = rise.interpolate({ inputRange: [0, 1], outputRange: [44, 0] });
  const scale = glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.22] });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="tile-sunrise">
      <Animated.View style={[styles.sunWrap, { transform: [{ translateY }] }]}>
        <Animated.View style={[styles.sunGlow, { transform: [{ scale }] }]} />
        <View style={styles.sun} />
      </Animated.View>
      <View style={[styles.hill, { backgroundColor: hill }]} />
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
export function TeachTile({ title, sub, onPress, testID, still, a11y, stacked = false }: TileText & { stacked?: boolean }) {
  const hl = useLoop(3200, still, { yoyo: true });
  const lit = still ? 1 : hl.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] });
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
      <View style={styles.teachArt} pointerEvents="none" testID="tile-teach-art">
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
      <View style={stacked ? styles.teachTextStacked : styles.teachText}>
        <Text style={[styles.title, styles.onDark]}>{title}</Text>
        {sub ? <Text style={[styles.sub, styles.onDarkMuted]}>{sub}</Text> : null}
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

/** The memorised check that draws itself, rests, and fades back to be drawn again. */
export function DrawCheck({ color, still }: { color: string; still: boolean }) {
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      v.setValue(1);
      return undefined;
    }
    const ease = Easing.inOut(Easing.sin);
    const run = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1100, easing: ease, useNativeDriver: false }),
        Animated.delay(2200),
        Animated.timing(v, { toValue: 2, duration: 900, easing: ease, useNativeDriver: false }),
        Animated.delay(700),
      ]),
    );
    run.start();
    return () => run.stop();
  }, [still]); // eslint-disable-line react-hooks/exhaustive-deps
  const strokeDashoffset = v.interpolate({ inputRange: [0, 1, 2], outputRange: [22, 0, -22] });
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" testID="tile-check">
      <AnimatedPath d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="22 22" strokeDashoffset={strokeDashoffset} />
    </Svg>
  );
}

/** An open book whose page turns over slowly and back. */
export function PageTurn({ color, still, rtl }: { color: string; still: boolean; rtl: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {
      v.setValue(0);
      return undefined;
    }
    const ease = Easing.inOut(Easing.sin);
    const run = Animated.loop(
      Animated.sequence([
        Animated.delay(1400),
        Animated.timing(v, { toValue: 1, duration: 1500, easing: ease, useNativeDriver: true }),
        Animated.delay(1200),
        Animated.timing(v, { toValue: 0, duration: 1500, easing: ease, useNativeDriver: true }),
      ]),
    );
    run.start();
    return () => run.stop();
  }, [still]); // eslint-disable-line react-hooks/exhaustive-deps
  const rotateY = v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', rtl ? '160deg' : '-160deg'] });
  return (
    <View style={styles.book} testID="tile-page">
      <Icon name="riyadh" size={22} color={color} strokeWidth={2} />
      <Animated.View style={[styles.page, { borderColor: color, transformOrigin: rtl ? 'right' : 'left', transform: [{ perspective: 240 }, { rotateY }] }]} />
    </View>
  );
}

/** The Hisn shield with light passing over it now and then. */
export function ShineIcon({ icon, color, still }: { icon: IconName; color: string; still: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return undefined;
    const run = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.delay(3000),
      ]),
    );
    run.start();
    return () => run.stop();
  }, [still]); // eslint-disable-line react-hooks/exhaustive-deps
  const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [-26, 30] });
  return (
    <View style={styles.shineBox} testID="tile-shine">
      <Icon name={icon} size={22} color={color} strokeWidth={2} />
      {still ? null : <Animated.View style={[styles.shine, { transform: [{ translateX }, { rotate: '20deg' }] }]} />}
    </View>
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
  sunWrap: { position: 'absolute', top: 12, start: 14, width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  sunGlow: { position: 'absolute', width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,196,64,0.32)' },
  sun: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#FFC83D' },
  hill: { position: 'absolute', bottom: -30, start: '-15%', width: '130%', height: 58, borderRadius: 60, opacity: 0.6 },
  moon: { position: 'absolute', top: 12, start: 14 },
  star: { position: 'absolute', width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#FFFFFF' },
  teachArt: { position: 'absolute', top: 12, end: 12, alignItems: 'center' },
  ayahLine: { position: 'absolute', top: 37, start: 15, width: 28, height: 3.5, borderRadius: 1.75, backgroundColor: '#F3D77E' },
  kids: { flexDirection: 'row', gap: 6, marginTop: -8 },
  kid: { alignItems: 'center' },
  kidHead: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#F6E7C1' },
  kidBody: { width: 15, height: 11, borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: '#CFEBDD', marginTop: 1 },
  teachText: { paddingEnd: 82, gap: 3 },
  teachTextStacked: { paddingTop: 92, gap: 3 },
  badge: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginBottom: 'auto', overflow: 'hidden' },
  book: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  page: { position: 'absolute', top: 2, start: 13, width: 10, height: 14, borderRadius: 2, borderWidth: 1.4, backgroundColor: '#FFFFFF' },
  shineBox: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  shine: { position: 'absolute', width: 9, height: 56, backgroundColor: 'rgba(255,255,255,0.65)' },
  section: { fontFamily: FONTS.bold, fontSize: 14, marginBottom: -6 },
});
