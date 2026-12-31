/**
 * The living backdrop of the home cards (Mohamed, 20 Dec: board «حركة كروت الرئيسية», option ب):
 * - an eight-point star turns very slowly behind each card (one turn in STAR_TURN_MS);
 * - a fine geometric pattern drifts slowly across the card;
 * - the card's picture moves a little, in a way that fits its meaning (MOTION_OF).
 *
 * Cost: the whole strip shares two native-driven clocks (the slow turn and a short beat), so the
 * JS thread does nothing per frame. The clocks stop when the app leaves the foreground, when the
 * home screen is left and under the system's reduced motion, where every
 * card rests in its still pose.
 */
import { createContext, memo, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { Animated, Easing, Image, StyleSheet, View, useWindowDimensions, type ImageSourcePropType } from 'react-native';
import Svg, { Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import { atEnd } from '../sides';
import { useAppActive } from '../useAppActive';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';

/** One full turn of the star; the pattern drifts PATTERN_TILE × PATTERN_TILES in the same time. */
export const STAR_TURN_MS = 26000;
/** One beat of a picture's small motion. */
export const BEAT_MS = 3600;
const PATTERN_TILE = 40;
const PATTERN_TILES = 2;
const DRIFT = PATTERN_TILE * PATTERN_TILES;

/** How a card's picture moves. */
export type CardMotionKind = 'pulse' | 'turn' | 'shine' | 'needle' | 'rise' | 'sway';

/** Each card's motion by its key; a card not listed sways gently. */
export const MOTION_OF: Readonly<Record<string, CardMotionKind>> = {
  tasmee: 'pulse', // the microphone listens
  quran: 'turn', // a page turns
  wird: 'turn',
  hisn: 'shine', // light passes over the shield
  qibla: 'needle', // the needle settles towards the qibla
  stats: 'rise', // the chart climbs
  talib: 'sway', // the lamp's flame
  riyadh: 'sway', // leaves in the breeze
  hadith: 'sway',
  calendar: 'sway',
};

interface Clocks {
  /** 0 → 1 once per STAR_TURN_MS. */
  readonly slow: Animated.Value;
  /** 0 → 1 once per BEAT_MS. */
  readonly beat: Animated.Value;
}

const ClockContext = createContext<Clocks | null>(null);

/** Runs a clock 0 → 1 again and again on the native side, while `running`. */
export function useLoop(value: Animated.Value, ms: number, running: boolean) {
  useEffect(() => {
    if (!running) return undefined;
    // From the start: stopped half way (the page hidden, the app left), the native loop would run only the rest, again and again.
    value.setValue(0);
    const loop = Animated.loop(Animated.timing(value, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [value, ms, running]);
}

/** Gives the cards inside it their shared clocks; still under reduced motion or in the background. */
export function CardMotionProvider({ children }: { children: ReactNode }) {
  const clocks = useMemo<Clocks>(() => ({ slow: new Animated.Value(0), beat: new Animated.Value(0) }), []);
  const still = useReducedMotion();
  const active = useAppActive();
  const running = active && !still;
  useLoop(clocks.slow, STAR_TURN_MS, running);
  useLoop(clocks.beat, BEAT_MS, running);
  return <ClockContext.Provider value={clocks}>{children}</ClockContext.Provider>;
}

function useClocks(): Clocks {
  const clocks = useContext(ClockContext);
  if (!clocks) throw new Error('Card motion needs a CardMotionProvider');
  return clocks;
}

/** A smooth swell for one beat: rest, full, rest. */
const SWELL = { inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, 0.7, 1, 0.7, 0] };

const PATTERN = require('../../../assets/cards/pattern.png') as ImageSourcePropType;
const STAR = require('../../../assets/cards/star.png') as ImageSourcePropType;
/** The pattern's picture, in points: whole tiles, so it meets itself at its edges. */
const SHEET = { width: 480, height: 280 };

/**
 * The star and the drifting pattern, behind a card's words and picture. Two pictures that every card shares: drawn as
 * shapes, each card had the phone paint its whole pattern again as it came in, in the middle of the swipe (31 Dec).
 * `alive`: only the cards that can be seen move.
 */
export const CardBackdrop = memo(function CardBackdrop({ size, alive = true, testID }: { size: number; alive?: boolean; testID?: string }) {
  const { slow } = useClocks();
  const { rtl } = useUi();
  const { width } = useWindowDimensions();
  const moves = useMemo(() => {
    const drift = slow.interpolate({ inputRange: [0, 1], outputRange: [0, -DRIFT] });
    return { pattern: { transform: [{ translateX: drift }, { translateY: drift }] }, star: { transform: [{ rotate: slow.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] } };
  }, [slow]);
  const sheets = Math.ceil((width + 2 * DRIFT) / SHEET.width);
  return (
    <View testID={testID} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[styles.pattern, styles.sheets, alive ? moves.pattern : null]}>
        {Array.from({ length: sheets }, (_, i) => <Image key={i} source={PATTERN} fadeDuration={0} style={SHEET} />)}
      </Animated.View>
      <Animated.View style={[styles.star, atEnd(rtl, -24), { width: size, height: size, marginTop: -size / 2 }, alive ? moves.star : null]}>
        <Image source={STAR} fadeDuration={0} style={{ width: size, height: size }} />
      </Animated.View>
    </View>
  );
});

/** The same on a clock of its own; the pattern alone without `star`. */
export function Backdrop({ slow, size, star = true, testID }: { slow: Animated.Value; size: number; star?: boolean; testID?: string }) {
  const { rtl } = useUi();
  const spin = slow.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const drift = slow.interpolate({ inputRange: [0, 1], outputRange: [0, -DRIFT] });
  return (
    <View testID={testID} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[styles.pattern, { transform: [{ translateX: drift }, { translateY: drift }] }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <Pattern id="card-tile" width={PATTERN_TILE} height={PATTERN_TILE} patternUnits="userSpaceOnUse">
              <G fill="none" stroke="#FFFFFF" strokeWidth={1.2} opacity={0.14}>
                <Rect x={10} y={10} width={20} height={20} />
                <Rect x={10} y={10} width={20} height={20} transform="rotate(45 20 20)" />
                <Path d="M0 20H6M34 20H40M20 0V6M20 34V40" />
              </G>
            </Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#card-tile)" />
        </Svg>
      </Animated.View>
      {star ? (
        <Animated.View style={[styles.star, atEnd(rtl, -24), { width: size, height: size, marginTop: -size / 2, transform: [{ rotate: spin }] }]}>
          <Svg width="100%" height="100%" viewBox="0 0 100 100">
            <G fill="#FFFFFF" opacity={0.09}>
              <Rect x={17.8} y={17.8} width={64.4} height={64.4} rx={6} />
              <Rect x={17.8} y={17.8} width={64.4} height={64.4} rx={6} transform="rotate(45 50 50)" />
            </G>
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** A card's picture with its small motion. */
export function CardArt({ kind, alive = true, children }: { kind: CardMotionKind; alive?: boolean; children: ReactNode }) {
  const { beat } = useClocks();
  const swell = beat.interpolate(SWELL);
  return (
    <>
      <Animated.View style={[styles.fill, alive ? { transform: transformOf(kind, beat, swell) } : null]}>{children}</Animated.View>
      {alive && kind === 'shine' ? <Shine beat={beat} /> : null}
    </>
  );
}

function transformOf(kind: CardMotionKind, beat: Animated.Value, swell: Animated.AnimatedInterpolation<number>) {
  const swing = (deg: number) =>
    beat.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ['0deg', `${deg}deg`, '0deg', `${-deg}deg`, '0deg'] });
  switch (kind) {
    case 'pulse':
      return [{ scale: swell.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }];
    case 'turn':
      return [{ perspective: 400 }, { rotateY: swell.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-16deg'] }) }];
    case 'needle':
      return [{ rotate: swing(9) }];
    case 'rise':
      return [{ translateY: swell.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }];
    case 'shine':
      return [{ scale: swell.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }];
    case 'sway':
      return [{ rotate: swing(4) }];
  }
}

/** A soft band of light crossing the picture once a beat. */
function Shine({ beat }: { beat: Animated.Value }) {
  const x = beat.interpolate({ inputRange: [0, 0.6, 1], outputRange: [-70, 70, 70] });
  return <Animated.View pointerEvents="none" style={[styles.shine, { transform: [{ translateX: x }, { skewX: '-18deg' }] }]} />;
}

const styles = StyleSheet.create({
  // The picture's box fills the art square: pictures drawn with absoluteFill (the Talib scene) took
  // their size from it and were 0×0 when this box shrank to its content (Mohamed, 21 Dec).
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  // Wider on both sides: the phone swaps left and right in a right-to-left layout (sides.ts).
  pattern: { position: 'absolute', top: 0, left: -DRIFT, right: -DRIFT, bottom: -DRIFT },
  sheets: { flexDirection: 'row', direction: 'ltr' },
  star: { position: 'absolute', top: '50%' },
  shine: { position: 'absolute', top: -10, bottom: -10, width: 22, backgroundColor: 'rgba(255,255,255,0.28)' },
});
