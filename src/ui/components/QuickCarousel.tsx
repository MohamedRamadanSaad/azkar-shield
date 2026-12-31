/**
 * The quick way into every section (Mohamed, 16 Dec: board 3bc08c2b, design أ, with the motion of
 * his video): one large coloured card at a time, the edges of the cards before and after showing
 * at the sides, sliding by itself to the next every few seconds; a finger drags it either way.
 * «طالب العلم» comes first. Still while touched, and with reduced motion it never moves by itself.
 *
 * How it moves (31 Dec: «بطيئة جدًا ومش سلسة», and a user's report of cards that did not answer): the strip is the phone's own
 * sideways scroll, so the finger is followed by the phone and not by our code, and nothing here can hold it. The cards
 * are a ring (domain/ring), each made once; the phone puts each one beside the strip's place as it scrolls. A swipe
 * therefore makes no card and draws nothing again.
 *
 * The strip is laid out left to right whatever the language (its own `direction: 'ltr'`), so the
 * phone's swap of left and right in Arabic (sides.ts) cannot move it; the next card comes from the
 * side a line of text runs towards: the left in Arabic, the right otherwise.
 *
 * Each card lives a little (20 Dec, option ب): a turning star, a drifting pattern and a small motion
 * of its picture (CardMotion), all still under reduced motion.
 */
import { memo, startTransition, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, AppState, Pressable, StyleSheet, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { awayFrom, nearest, ringOf, slotAt } from '../../domain/ring';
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
/** Rounds added before the remainder is taken, so it is never taken of a number below zero. */
const PLUS = 1000;
/** The turning star behind each card's picture. */
const STAR = 190;
export const QUICK_EVERY_MS = 4200;
/** The strip has settled when it said nothing for this long. */
const SETTLED_MS = 140;

export function QuickCarousel({ cards, testID = 'home-cards' }: { cards: readonly QuickCard[]; testID?: string }) {
  const { t, rtl } = useUi();
  const still = useReducedMotion();
  const { fontScale } = useWindowDimensions();
  const height = Math.round(HEIGHT * Math.min(Math.max(fontScale, 1), 1.2));
  const [w, setW] = useState(0);
  const n = cards.length;
  const ring = useMemo(() => ringOf(n), [n]);
  const cardW = Math.max(0, w - 2 * (PEEK + GAP));
  const step = cardW + GAP;
  // In Arabic the next card waits on the left: the strip is read from its other end.
  const placeOf = (pos: number) => (rtl ? ring.length - 1 - pos : pos) * step;
  const now = useRef<ReadonlyMap<string, QuickCard>>(new Map());
  now.current = new Map(cards.map((c) => [c.key, c]));
  const scroller = useRef<ScrollViewInstance>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  /** The strip's position, told by the phone as it scrolls: `move` drives what is drawn, `pos` is its last whole value. */
  const move = useMemo(() => {
    const at = Animated.divide(scrollX, step || 1);
    return rtl ? Animated.subtract(ring.length - 1, at) : at;
  }, [scrollX, step, rtl, ring]);
  const pos = useRef(ring.start);
  const held = useRef(0);
  const [current, setCurrent] = useState(0);

  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(settle.current), []);
  /** The only drawing a swipe asks for, once it is over: which card is read aloud, and which ones move. */
  const rested = () => {
    clearTimeout(settle.current);
    settle.current = setTimeout(() => startTransition(() => setCurrent(slotAt(latest.current.ring, pos.current))), SETTLED_MS);
  };
  const goTo = (to: number, animated: boolean) => {
    pos.current = to;
    rested();
    scroller.current?.scrollTo?.({ x: placeOf(to), animated });
    if (!animated) scrollX.setValue(placeOf(to));
  };
  const latest = useRef({ goTo, step, rtl, ring });
  latest.current = { goTo, step, rtl, ring };

  // First laid out, turned, or its cards changed: square on its card.
  useEffect(() => {
    if (w) goTo(ring.start + slotAt(ring, Math.min(current, Math.max(0, ring.slots - 1))), false);
  }, [w, rtl, ring]); // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
        useNativeDriver: true,
        listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
          const { step: s, rtl: r, ring: g } = latest.current;
          if (!s) return;
          const at = Math.round(e.nativeEvent.contentOffset.x / s);
          pos.current = r ? g.length - 1 - at : at;
          rested();
        },
      }),
    [scrollX], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const touched = () => {
    held.current = Date.now();
  };

  useEffect(() => {
    if (still || n < 2 || !w) return;
    const id = setInterval(() => {
      if (AppState.currentState !== 'background' && Date.now() - held.current > QUICK_EVERY_MS * 2) latest.current.goTo(pos.current + 1, true);
    }, QUICK_EVERY_MS);
    return () => clearInterval(id);
  }, [still, n, w]);

  return (
    <CardMotionProvider>
      <View testID={testID} style={styles.wrap}>
        <View testID={`${testID}-strip`} style={[styles.strip, { height }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          {w > 0 ? (
            <Animated.ScrollView
              ref={scroller}
              testID={`${testID}-scroll`}
              horizontal
              showsHorizontalScrollIndicator={false}
              overScrollMode="never"
              // One card a swipe, and square on it.
              snapToInterval={step}
              decelerationRate="fast"
              disableIntervalMomentum
              scrollEnabled={n > 1}
              contentOffset={{ x: placeOf(pos.current), y: 0 }}
              onScroll={onScroll}
              scrollEventThrottle={32}
              onScrollBeginDrag={touched}
              onScrollEndDrag={touched}
              contentContainerStyle={{ width: (ring.length - 1) * step + w, height }}
            >
              {Array.from({ length: ring.slots }, (_, slot) => {
                const card = cards[slot % n];
                const away = awayFrom(ring, slot, current);
                return (
                  <Slot key={`${card.key}${slot < n ? '' : `-${Math.floor(slot / n)}`}`} slot={slot} slots={ring.slots} last={ring.length - 1} move={move} step={step} rtl={rtl} width={cardW} left={(w - cardW) / 2}>
                    <Card card={card} now={now} rtl={rtl} open={t.home.cardOpen} current={away === 0} alive={Math.abs(away) <= 1} testID={`home-card-${card.key}${away === 0 ? '' : `-${away}`}`} />
                  </Slot>
                );
              })}
            </Animated.ScrollView>
          ) : null}
        </View>
        <Dots
          cards={cards}
          move={move}
          current={current % n}
          rtl={rtl}
          testID={testID}
          onPick={(i) => {
            touched();
            goTo(nearest(ring, i, pos.current), true);
          }}
        />
      </View>
    </CardMotionProvider>
  );
}

/** The strip's position as the phone reckons it. */
type StripPlace = ReturnType<typeof Animated.divide> | ReturnType<typeof Animated.subtract>;

/**
 * A card's place in the strip: the copy of it nearest to where the strip is. The number changes only when the card is out
 * of sight, half a ring away, so what is seen is the phone's own scroll and nothing else.
 */
function Slot({ slot, slots, last, move, step, rtl, width, left, children }: { slot: number; slots: number; last: number; move: StripPlace; step: number; rtl: boolean; width: number; left: number; children: ReactNode }) {
  const x = useMemo(() => {
    const at = move as unknown as Animated.Value;
    const away = Animated.subtract(Animated.modulo(Animated.subtract(slot + slots / 2 + slots * PLUS, at), slots), slots / 2);
    const place = Animated.add(at, away);
    return Animated.multiply(rtl ? Animated.subtract(last, place) : place, step);
  }, [slot, slots, last, move, step, rtl]);
  return <Animated.View style={[styles.slot, { width, left, transform: [{ translateX: slots > 1 ? x : 0 }] }]}>{children}</Animated.View>;
}

/**
 * Where the strip is, and a tap jumps to that card. They are drawn from the strip's own position, on the same
 * thread as the cards: told apart from it, a dot stayed under the card before, in that card's colour, while the
 * next one was already in its place (Mohamed, 26 and 30 Dec). So they also go with the finger.
 *
 * The row is laid out left to right and mirrored as a whole in Arabic. Every dot has the same small place; the
 * lit one's bar grows out of it, and the dots after it step aside.
 */
function Dots({ cards, move, current, rtl, testID, onPick }: { cards: readonly QuickCard[]; move: StripPlace; current: number; rtl: boolean; testID: string; onPick: (i: number) => void }) {
  const n = cards.length;
  const looks = useMemo(() => {
    if (n < 2) return null;
    const place = Animated.modulo(move as unknown as Animated.Value, n);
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

/** What a card shows; what it opens is asked for when it is pressed. */
const sameCard = (a: CardProps, b: CardProps) =>
  a.current === b.current && a.alive === b.alive && a.rtl === b.rtl && a.open === b.open && a.testID === b.testID &&
  a.card.key === b.card.key && a.card.title === b.card.title && a.card.sub === b.card.sub && a.card.color === b.card.color && a.card.progress === b.card.progress && !a.card.onHide === !b.card.onHide;
interface CardProps {
  readonly card: QuickCard;
  /** The cards as the page has them now, by key. */
  readonly now: { readonly current: ReadonlyMap<string, QuickCard> };
  readonly rtl: boolean;
  readonly open: string;
  readonly current: boolean;
  readonly alive: boolean;
  readonly testID: string;
}

const Card = memo(function Card({ card, now, rtl, open, current, alive, testID }: CardProps) {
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
      onPress={() => now.current.get(card.key)?.onOpen()}
      onLongPress={card.onHide ? () => now.current.get(card.key)?.onHide?.() : undefined}
      accessibilityHint={card.onHide ? card.hideHint : undefined}
      accessibilityActions={card.onHide ? [{ name: 'longpress', label: card.hideHint }] : undefined}
      onAccessibilityAction={card.onHide ? (e) => e.nativeEvent.actionName === 'longpress' && now.current.get(card.key)?.onHide?.() : undefined}
      style={({ pressed }) => [styles.card, { backgroundColor: card.color, direction: rtl ? 'rtl' : 'ltr', opacity: pressed ? 0.9 : 1 }]}
    >
      <CardBackdrop size={STAR} alive={alive} testID={`${testID}-backdrop`} />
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
          <CardArt kind={MOTION_OF[card.key] ?? 'sway'} alive={alive}>{card.art}</CardArt>
        </View>
      )}
    </Pressable>
  );
}, sameCard);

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
