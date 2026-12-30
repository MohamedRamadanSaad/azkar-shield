/**
 * The quick way into every section (Mohamed, 16 Dec: board 3bc08c2b, design أ, with the motion of
 * his video): one large coloured card at a time, the edges of the cards before and after showing
 * at the sides, sliding by itself to the next every few seconds; a finger drags it either way.
 * «طالب العلم» comes first. Still while touched, and with reduced motion it never moves by itself.
 *
 * The strip is laid out left to right whatever the language (its own `direction: 'ltr'`), so the
 * phone's swap of left and right in Arabic (sides.ts) cannot move it; the next card comes from the
 * side a line of text runs towards: the left in Arabic, the right otherwise.
 *
 * Each card lives a little (20 Dec, option ب): a turning star, a drifting pattern and a small motion
 * of its picture (CardMotion), all still under reduced motion.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { FONTS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';
import { CardArt, CardBackdrop, CardMotionProvider, MOTION_OF } from './CardMotion';

export interface QuickCard {
  readonly key: string;
  readonly title: string;
  readonly sub: string;
  /**
   * A thin bar under the line (0 to 1), as on the tasmee card (Mohamed, 19 Dec: how much of the sura was
   * recited). A card with one also lets its title take two lines rather than shrink: on Android a one-line
   * title made to fit could drop its last word («تسميع سورة» with no name, build 189).
   */
  readonly progress?: number;
  readonly color: string;
  readonly art: ReactNode;
  readonly onOpen: () => void;
  /** A long press hides the card (the tasmee card: Islamic review, 18 Dec); its hint is read aloud. */
  readonly onHide?: () => void;
  readonly hideHint?: string;
}

const GAP = 10;
const PEEK = 16;
/** At the phone's normal text size; it grows with larger text, up to the cards' own 120% cap. */
const HEIGHT = 152;
/** A dot, and the bar of the card on view. */
const DOT = 6;
const BAR = 16;
/** The turning star behind each card's picture. */
const STAR = 190;
export const QUICK_EVERY_MS = 4200;

export function QuickCarousel({ cards, testID = 'home-cards' }: { cards: readonly QuickCard[]; testID?: string }) {
  const { t, rtl } = useUi();
  const still = useReducedMotion();
  const { fontScale } = useWindowDimensions();
  const height = Math.round(HEIGHT * Math.min(Math.max(fontScale, 1), 1.2));
  const [w, setW] = useState(0);
  /**
   * The strip's position counts on and is never reset (Mohamed, 17 Dec: «رعشة» after each move):
   * each card keeps its own place, keyed by its absolute position, so nothing jumps when a
   * move ends. Resetting to 0 on the UI thread before the new slots arrived drew a frame with
   * the cards one place back.
   */
  const [pos, setPos] = useState(0);
  const posRef = useRef(0);
  posRef.current = pos;
  const move = useRef(new Animated.Value(0)).current;
  const busy = useRef(false);
  const held = useRef(0);
  const n = cards.length;
  const cardW = Math.max(0, w - 2 * (PEEK + GAP));
  const step = cardW + GAP;
  // +1: towards the next card. In Arabic the next card waits on the left.
  const dir = rtl ? -1 : 1;
  const at = (i: number) => ((i % n) + n) % n;

  const go = (to: 1 | -1) => {
    if (busy.current || n < 2) return;
    busy.current = true;
    const target = posRef.current + to;
    Animated.timing(move, { toValue: target, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => {
      posRef.current = target;
      setPos(target);
      busy.current = false;
    });
  };
  const goRef = useRef(go);
  goRef.current = go;

  // Hidden in the middle of a move (the page is kept, shell/KeptTabs), it comes back square on its card.
  useEffect(() => {
    busy.current = false;
    move.setValue(posRef.current);
    return () => move.stopAnimation();
  }, [move]);

  useEffect(() => {
    if (still || n < 2 || !w) return;
    const id = setInterval(() => {
      if (Date.now() - held.current > QUICK_EVERY_MS * 2) goRef.current(1);
    }, QUICK_EVERY_MS);
    return () => clearInterval(id);
  }, [still, n, w]);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => {
        held.current = Date.now();
      },
      onPanResponderMove: (_e, g) => {
        held.current = Date.now();
        if (!busy.current && stepRef.current) move.setValue(posRef.current + Math.max(-1, Math.min(1, (-g.dx * dirRef.current) / stepRef.current)));
      },
      onPanResponderRelease: (_e, g) => {
        held.current = Date.now();
        const p = stepRef.current ? (-g.dx * dirRef.current) / stepRef.current : 0;
        if (p > 0.25) goRef.current(1);
        else if (p < -0.25) goRef.current(-1);
        else Animated.timing(move, { toValue: posRef.current, duration: 220, useNativeDriver: true }).start();
      },
    }),
  ).current;
  const stepRef = useRef(step);
  stepRef.current = step;
  const dirRef = useRef(dir);
  dirRef.current = dir;

  const centre = (w - cardW) / 2;
  return (
    <CardMotionProvider>
      <View testID={testID} style={styles.wrap}>
        <View testID={`${testID}-strip`} style={[styles.strip, { height }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          <View style={StyleSheet.absoluteFill} {...pan.panHandlers}>
          {w > 0
            ? [-1, 0, 1, 2].map((slot) => {
                const abs = pos + slot;
                const card = cards[at(abs)];
                const x = Animated.multiply(Animated.subtract(abs, move), step * dir);
                return (
                  <Animated.View key={abs} style={[styles.slot, { width: cardW, left: centre, transform: [{ translateX: x }] }]}>
                    <Card card={card} rtl={rtl} open={t.home.cardOpen} current={slot === 0} testID={`home-card-${card.key}${slot === 0 ? '' : `-${slot}`}`} />
                  </Animated.View>
                );
              })
            : null}
          </View>
        </View>
        <Dots
          cards={cards}
          move={move}
          current={at(pos)}
          rtl={rtl}
          testID={testID}
          onPick={(i) => {
            held.current = Date.now();
            const target = posRef.current - at(posRef.current) + i;
            posRef.current = target;
            move.setValue(target);
            setPos(target);
          }}
        />
      </View>
    </CardMotionProvider>
  );
}

/**
 * Where the strip is, and a tap jumps to that card. They are drawn from the strip's own position, on the same
 * thread as the cards: told apart from it, a dot stayed under the card before, in that card's colour, while the
 * next one was already in its place (Mohamed, 26 and 30 Dec). So they also go with the finger.
 *
 * The row is laid out left to right and mirrored as a whole in Arabic. Every dot has the same small place; the
 * lit one's bar grows out of it, and the dots after it step aside.
 */
function Dots({ cards, move, current, rtl, testID, onPick }: { cards: readonly QuickCard[]; move: Animated.Value; current: number; rtl: boolean; testID: string; onPick: (i: number) => void }) {
  const n = cards.length;
  const looks = useMemo(() => {
    if (n < 2) return null;
    const place = Animated.modulo(move, n);
    const stops = Array.from({ length: n + 1 }, (_, k) => k);
    const by = (at: (lit: number) => number) => place.interpolate({ inputRange: stops, outputRange: stops.map((k) => at(k % n)) });
    return stops.slice(0, n).map((i) => ({
      aside: by((lit) => (lit < i ? BAR - DOT : 0)),
      lit: by((lit) => (lit === i ? 1 : 0)),
      grow: by((lit) => (lit === i ? 1 : DOT / BAR)),
      from: by((lit) => (lit === i ? 0 : (DOT - BAR) / 2)),
    }));
  }, [move, n]);
  if (!looks) return null;
  return (
    <View style={[styles.dots, rtl && styles.mirrored]}>
      {cards.map((c, i) => (
        <Pressable
          key={c.key}
          testID={`${testID}-dot-${c.key}`}
          accessibilityRole="button"
          accessibilityLabel={c.title}
          accessibilityState={{ selected: i === current }}
          hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}
          onPress={() => onPick(i)}
        >
          <Animated.View style={[styles.dot, { transform: [{ translateX: looks[i].aside }] }]}>
            <Animated.View testID={`${testID}-lit-${c.key}`} style={[styles.bar, { backgroundColor: c.color, opacity: looks[i].lit, transform: [{ translateX: looks[i].from }, { scaleX: looks[i].grow }] }]} />
          </Animated.View>
        </Pressable>
      ))}
    </View>
  );
}

function Card({ card, rtl, open, current, testID }: { card: QuickCard; rtl: boolean; open: string; current: boolean; testID: string }) {
  const { width, fontScale } = useWindowDimensions();
  // Narrow phones: a smaller picture leaves the words their width; with large text on the
  // smallest phones, no picture at all.
  const small = width < 380;
  const bare = width < 340 && fontScale > 1.1;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${card.title}، ${card.sub}`}
      accessibilityElementsHidden={!current}
      importantForAccessibility={current ? 'auto' : 'no-hide-descendants'}
      aria-hidden={!current}
      onPress={card.onOpen}
      onLongPress={card.onHide}
      accessibilityHint={card.onHide ? card.hideHint : undefined}
      accessibilityActions={card.onHide ? [{ name: 'longpress', label: card.hideHint }] : undefined}
      onAccessibilityAction={card.onHide ? (e) => e.nativeEvent.actionName === 'longpress' && card.onHide?.() : undefined}
      style={({ pressed }) => [styles.card, { backgroundColor: card.color, direction: rtl ? 'rtl' : 'ltr', opacity: pressed ? 0.9 : 1 }]}
    >
      <CardBackdrop size={STAR} testID={`${testID}-backdrop`} />
      <View style={styles.text}>
        {card.progress === undefined ? (
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.2} style={styles.title}>
            {card.title}
          </Text>
        ) : (
          <Text testID={`${testID}-title`} numberOfLines={2} maxFontSizeMultiplier={1.2} style={[styles.title, styles.titleTwo, styles.titleFull]}>
            {card.title}
          </Text>
        )}
        <Text testID={`${testID}-sub`} numberOfLines={card.progress === undefined ? 3 : 1} maxFontSizeMultiplier={1.2} style={styles.sub}>
          {card.sub}
        </Text>
        {card.progress !== undefined ? (
          <View style={styles.track} accessible={false} importantForAccessibility="no-hide-descendants">
            {/* Under one percent the fill still shows a sliver, never an empty bar. */}
            <View style={[styles.fill, { width: `${Math.min(100, Math.max(2, card.progress * 100))}%` }]} />
          </View>
        ) : null}
        <View style={styles.btn}>
          <Text maxFontSizeMultiplier={1.2} style={[styles.btnText, { color: card.color }]}>
            {open}
          </Text>
        </View>
      </View>
      {bare ? null : (
        <View style={[styles.art, small && styles.artSmall]}>
          <CardArt kind={MOTION_OF[card.key] ?? 'sway'}>{card.art}</CardArt>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  strip: { direction: 'ltr', overflow: 'hidden', marginHorizontal: -20 },
  slot: { position: 'absolute', top: 0, bottom: 0 },
  card: { flex: 1, borderRadius: 22, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 10 },
  text: { flex: 1, minWidth: 0, gap: 2, alignItems: 'flex-start' },
  title: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 28, color: '#FFFFFF' },
  sub: { fontFamily: FONTS.medium, fontSize: 12.5, lineHeight: 19, color: '#FFFFFF', opacity: 0.92 },
  titleTwo: { fontSize: 17, lineHeight: 24 },
  // The full width of the text column (build 195: «تسميع سورة» still showed no name on Android). A title
  // shrink-wrapped by `alignItems: 'flex-start'` was measured short on Android and its last word dropped.
  titleFull: { alignSelf: 'stretch' },
  track: { alignSelf: 'stretch', height: 4, borderRadius: 2, marginTop: 4, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: '#FFFFFF' },
  btn: { marginTop: 6, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 4 },
  btnText: { fontFamily: FONTS.bold, fontSize: 13 },
  artSmall: { width: 68, height: 68, borderRadius: 16 },
  art: { width: 92, height: 92, borderRadius: 20, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
  dots: { direction: 'ltr', flexDirection: 'row', alignSelf: 'center', gap: 5, paddingEnd: BAR - DOT },
  mirrored: { transform: [{ scaleX: -1 }] },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: 'rgba(120,120,120,0.35)' },
  bar: { width: BAR, height: DOT, borderRadius: DOT / 2 },
});
