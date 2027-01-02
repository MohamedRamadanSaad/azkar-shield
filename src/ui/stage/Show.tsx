/**
 * The walk of «الإعلان المتحرك» while it lasts: the sheikh over home, and the message he spreads under the header. Everything of it
 * is read from one clock that the phone runs (domain/stage has the score), so it stays smooth whatever the app is doing.
 * In the languages written from the left the whole of it is mirrored, as the header is.
 */
import { memo, useMemo } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { CLOTH, clothSize, MAN, SLOT, type Score, type Track } from '../../domain/stage';
import { physicalLeft } from '../sides';
import { FONTS } from '../theme';
import { FRONT, PAPER, SIDE, type Part } from './sheikh';

export interface Scene {
  readonly score: Score;
  readonly clock: Animated.Value;
  readonly width: number;
  /** Where he walks, and where the envelope's tile is, from the top of the screen. */
  readonly top: number;
  /** The near edge of the envelope's tile, from the side he comes from. */
  readonly mail: number | null;
  readonly mirror: boolean;
  readonly rtl: boolean;
  /** Addresses of his own pictures; null for the drawing. */
  readonly walking: string | null;
  readonly standing: string | null;
  readonly title: string;
  readonly text: string;
}

/** Read from the clock, and at rest after the last of its moments (left to itself it goes on for ever the way it was going). */
export const follow = (clock: Animated.Value, t: Track, of: (v: number) => number = (v) => v) => clock.interpolate({ inputRange: t.inputRange, outputRange: t.outputRange.map(of), extrapolate: 'clamp' });
const turned = (clock: Animated.Value, t: Track, k = 1) => clock.interpolate({ inputRange: t.inputRange, outputRange: t.outputRange.map((v) => `${v * k}deg`), extrapolate: 'clamp' });
const Draw = memo(function Draw({ of }: { of: Part }) {
  return <SvgXml xml={of.xml} width={of.w} height={of.h} />;
});
/** At its place in his figure: the figure is never mirrored by the layout, so `left` is the left. */
const at = (p: Part, rtl: boolean) => [styles.part, physicalLeft(rtl, p.left), { top: p.top, width: p.w, height: p.h }];

export const Walker = memo(function Walker({ s }: { s: Scene }) {
  const { score: { man: m, letter: l }, clock, mirror, rtl } = s;
  const way = mirror ? -1 : 1;
  const a = useMemo(() => {
    const of = (t: Track, k = 1) => follow(clock, t, (v) => v * k);
    const turn = (t: Track, k = 1) => turned(clock, t, k);
    return {
      x: of(m.x, way), y: of(m.y), wide: of(m.wide), front: of(m.front), side: follow(clock, m.front, (v) => 1 - v),
      near: turn(m.leg), far: turn(m.leg, -1), arm: turn(m.arm), roll: of(m.roll), bow: of(m.bow), left: turn(m.left), right: turn(m.right),
      fold: of(m.fold), foldX: of(m.foldUp, -6), foldY: of(m.foldUp, -13),
      lx: of(l.x, way), ly: of(l.y), size: of(l.size), paper: of(l.shown),
    };
  }, [clock, m, l, way]);
  const start = mirror ? s.width - MAN.w : 0;
  const limb = (p: Part, rotate: Animated.AnimatedInterpolation<string>) => <Animated.View style={[at(p, rtl), { transform: [{ rotate }] }]}><Draw of={p} /></Animated.View>;
  const own = (uri: string) => <Image source={{ uri }} style={[styles.part, physicalLeft(rtl, -13), styles.own]} resizeMode="contain" fadeDuration={0} />;
  const standing = s.standing ?? s.walking;
  return (
    <View testID="stage-walker" pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      {s.mail !== null ? (
        <Animated.View style={[styles.part, physicalLeft(rtl, mirror ? s.width - s.mail - 35 : s.mail + 9), { top: s.top + 24, width: PAPER.w, height: PAPER.h, opacity: a.paper, transform: [{ translateX: a.lx }, { translateY: a.ly }, { scale: a.size }] }]}>
          <Draw of={PAPER} />
        </Animated.View>
      ) : null}
      <Animated.View style={[styles.part, physicalLeft(rtl, start), { top: s.top, width: MAN.w, height: MAN.h, transform: [{ translateX: a.x }, { translateY: a.y }, { scaleX: a.wide }] }]}>
        <View style={[styles.fill, { transform: [{ scaleX: way }] }]}>
          <Animated.View style={[styles.fill, { opacity: a.side }]}>
            {s.walking ? own(s.walking) : (
              <>
                <View style={at(SIDE.shadow, rtl)}><Draw of={SIDE.shadow} /></View>
                {limb(SIDE.near, a.near)}
                {limb(SIDE.far, a.far)}
                <View style={at(SIDE.body, rtl)}><Draw of={SIDE.body} /></View>
                <Animated.View style={[at(SIDE.arm, rtl), { transform: [{ rotate: a.arm }] }]}>
                  <Draw of={SIDE.arm} />
                  <Animated.View style={[StyleSheet.absoluteFill, { opacity: a.roll }]}><Draw of={SIDE.roll} /></Animated.View>
                </Animated.View>
              </>
            )}
          </Animated.View>
          <Animated.View style={[styles.fill, { opacity: a.front }]}>
            {standing ? own(standing) : (
              <>
                <View style={at(FRONT.body, rtl)}><Draw of={FRONT.body} /></View>
                <Animated.View style={[at(FRONT.head, rtl), { transform: [{ translateY: a.bow }] }]}><Draw of={FRONT.head} /></Animated.View>
                {limb(FRONT.right, a.right)}
                {limb(FRONT.left, a.left)}
                <Animated.View style={[at(FRONT.fold, rtl), { opacity: a.fold, transform: [{ translateX: a.foldX }, { translateY: a.foldY }] }]}><Draw of={FRONT.fold} /></Animated.View>
              </>
            )}
          </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
});

const THREADS = Array.from({ length: 19 }, (_, i) => i);

/** The cloth, in strips that the phone moves beside one another, and the words on it. */
export const Cloth = memo(function Cloth({ s, onPress }: { s: Scene; onPress: (() => void) | null }) {
  const { score: { cloth }, clock, mirror, rtl, width } = s;
  const { right, long } = clothSize(width);
  const wide = long / CLOTH.strips + 1.5;
  const way = mirror ? -1 : 1;
  const strips = useMemo(() => cloth.strips.map((p) => ({
    translateX: follow(clock, p.x, (x) => (mirror ? width - x : x) - wide / 2),
    translateY: follow(clock, p.y),
    rotate: turned(clock, p.turn, way),
    scaleY: follow(clock, p.high),
  })), [cloth, clock, mirror, width, wide, way]);
  const a = useMemo(() => ({
    shown: follow(clock, cloth.shown),
    words: follow(clock, cloth.words),
    up: follow(clock, cloth.gather, (v) => -39 * v),
    thin: follow(clock, cloth.gather, (v) => 1 - 0.66 * v),
  }), [cloth, clock]);
  const last = CLOTH.strips - 1;
  return (
    <Animated.View testID="stage-cloth" style={[styles.slot, { opacity: a.shown, transform: [{ translateY: a.up }, { scaleY: a.thin }] }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {strips.map(({ translateX, translateY, rotate, scaleY }, i) => (
          <Animated.View key={i} style={[styles.strip, physicalLeft(rtl, 0), { width: wide, transform: [{ translateX }, { translateY }, { rotate }, { scaleY }] }]}>
            <View style={[styles.hem, { top: 5 }]} />
            <View style={[styles.hem, { bottom: 5 }]} />
            {i === last ? <View style={[styles.fringe, physicalLeft(rtl, mirror ? wide - 4 : 0)]}>{THREADS.map((k) => <View key={k} style={styles.thread} />)}</View> : null}
          </Animated.View>
        ))}
      </View>
      <Pressable
        testID="stage-message"
        accessibilityRole={onPress ? 'button' : 'text'}
        accessibilityLabel={`${s.title}\n${s.text}`}
        disabled={!onPress}
        onPress={onPress ?? undefined}
        style={[styles.message, physicalLeft(rtl, mirror ? width - right : right - long), { width: long }]}
      >
        <Animated.View style={{ opacity: a.words }}>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.title}>{s.title}</Text>
          <Text numberOfLines={2} maxFontSizeMultiplier={1.1} style={styles.text}>{s.text}</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
});

const GOLD = '#C9982F';
const styles = StyleSheet.create({
  part: { position: 'absolute' },
  fill: { position: 'absolute', top: 0, start: 0, width: MAN.w, height: MAN.h },
  own: { top: 0, width: 78, height: 78 },
  slot: { position: 'absolute', top: 0, start: 0, end: 0, height: SLOT },
  strip: { position: 'absolute', top: CLOTH.top, height: CLOTH.high, backgroundColor: '#FFF8E4', borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#E0C98C' },
  hem: { position: 'absolute', start: 0, end: 0, height: 3, backgroundColor: GOLD },
  fringe: { position: 'absolute', top: 1, bottom: 1, width: 4, justifyContent: 'space-between' },
  thread: { height: 2, backgroundColor: GOLD },
  // The words are Arabic in every language of the app.
  message: { position: 'absolute', top: CLOTH.top, height: CLOTH.high, paddingHorizontal: 15, justifyContent: 'center', direction: 'rtl' },
  title: { color: '#5A3D06', fontFamily: FONTS.bold, fontSize: 16, lineHeight: 25 },
  text: { color: '#3C3422', fontFamily: FONTS.regular, fontSize: 13.5, lineHeight: 23 },
});
