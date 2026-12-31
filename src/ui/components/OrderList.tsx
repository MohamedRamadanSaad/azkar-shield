/**
 * The list of «ترتيب الأذكار» (Mohamed, 31 Dec). In each row:
 * - a handle of three lines between two small arrows: dragged, it carries the dhikr to its place;
 * - the dhikr's number and name, a tap on the name opens its text;
 * - its count, typed in the box or changed with − and + under it;
 * - the power button (on or off) and, under it, the gem of the essential azkar.
 * The rows move on the phone's own thread; the list scrolls by itself when a row is held near its edge.
 */
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { AZKAR } from '../../data/azkar';
import { landingSeat, travel, type Seat } from '../../domain/arrangement';
import { MAX_REPEAT, MIN_REPEAT, defaultRepeat, parseCount, type RepeatCounts } from '../../domain/azkarCounts';
import { isOwn } from '../../domain/ownIds';
import type { Zikr } from '../../domain/types';
import { inLangDigits } from '../../i18n/format';
import { ORDER_TEXT } from '../../i18n/order';
import { OWN_TEXT } from '../../i18n/own';
import { zikrTitle } from '../../i18n/zikr';
import { runThen } from '../motion';
import { FONTS, RADIUS } from '../theme';
import { useStable } from '../useStable';
import { useUi } from '../useUi';
import { Gem } from './Gem';
import { Icon } from './Icon';

export const ON = '#1E8A5A';
export const OFF = '#C8463B';
const NATIVE = Platform.OS !== 'web';
const MAKE_WAY_MS = 150;
const SETTLE_MS = 140;
/** Held this near the list's edge, the row pulls the list along. */
const EDGE = 60;
const PULL = 9;

interface Hand {
  readonly grab: (id: string, at: number) => void;
  readonly carry: (dy: number) => void;
  readonly drop: () => void;
  readonly step: (id: string, by: -1 | 1) => void;
  readonly count: (id: string, n: number) => void;
  readonly gem: (id: string) => void;
  readonly power: (id: string) => void;
  readonly open: (id: string) => void;
  readonly seat: (id: string, seat: Seat) => void;
  readonly slide: (id: string, v: Animated.Value | null, was?: Animated.Value) => void;
}

interface RowProps {
  id: string;
  index: number;
  /** The name he gave it, for one of his own. */
  name: string;
  /** Its number among the azkar counted; the opening line has none. */
  num: number;
  value: number;
  essential: boolean;
  /** The only essential left: it stays. */
  gemLocked: boolean;
  hidden: boolean;
  /** The only dhikr left on: it stays on. */
  powerLocked: boolean;
  held: boolean;
  hand: Hand;
}

const Row = memo(function Row({ id, index, name, num, value, essential, gemLocked, hidden, powerLocked, held, hand }: RowProps) {
  const { t, f, lang, tokens: c } = useUi();
  const w = ORDER_TEXT[lang];
  const slide = useRef(new Animated.Value(0, { useNativeDriver: NATIVE })).current;
  useEffect(() => {
    hand.slide(id, slide);
    return () => hand.slide(id, null, slide);
  }, [id, slide, hand]);
  const drag = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => hand.grab(id, e.nativeEvent.locationY),
      onPanResponderMove: (_e, g) => hand.carry(g.dy),
      onPanResponderRelease: () => hand.drop(),
      onPanResponderTerminate: () => hand.drop(),
    }),
  ).current;
  const [text, setText] = useState(f.num(value));
  useEffect(() => setText(f.num(value)), [value, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const own = isOwn(id);
  const title = own ? name : zikrTitle(index, 'm', lang);
  // The opening line is read, not counted: only its place and its switch.
  const opening = AZKAR[index]?.kind === 'opening';
  // His own have no other count to go back to.
  const first = own ? value : defaultRepeat(id);
  const changed = value !== first;
  const sub = hidden ? t.counts.hiddenHint : opening ? t.azkar.openingPlace : changed ? `${w.times(value, f.num(value))}${t.common.comma}${t.counts.original(f.num(first))}` : own ? `${w.times(value, f.num(value))}${t.common.comma}${OWN_TEXT[lang].byYou}` : w.times(value, f.num(value));
  return (
    <Animated.View
      testID={`count-row-${id}`}
      onLayout={(e) => hand.seat(id, { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height })}
      style={[styles.row, { borderBottomColor: c.line, backgroundColor: held ? c.accentSoft : c.card, transform: [{ translateY: slide }] }, held && styles.held]}
    >
      <View
        {...drag.panHandlers}
        testID={`count-grip-${id}`}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={w.grip(title)}
        accessibilityActions={[{ name: 'increment', label: t.counts.moveUp(title) }, { name: 'decrement', label: t.counts.moveDown(title) }]}
        onAccessibilityAction={(e) => hand.step(id, e.nativeEvent.actionName === 'increment' ? -1 : 1)}
        style={[styles.grip, { backgroundColor: held ? c.card : c.bg }]}
      >
        <View pointerEvents="none" style={styles.gripIn}>
          <Icon name="up" size={15} color={c.accent} strokeWidth={2.8} />
          <View style={[styles.bar, { backgroundColor: c.accent }]} />
          <View style={[styles.bar, { backgroundColor: c.accent }]} />
          <View style={[styles.bar, { backgroundColor: c.accent }]} />
          <Icon name="down" size={15} color={c.accent} strokeWidth={2.8} />
        </View>
      </View>
      <Pressable testID={`count-title-${id}`} accessibilityRole="button" accessibilityLabel={t.counts.previewA11y(title)} onPress={() => hand.open(id)} style={[styles.name, hidden && styles.faint]}>
        {opening ? null : (
          <View style={[styles.num, { backgroundColor: c.bg }]}>
            <Text testID={`count-num-${id}`} maxFontSizeMultiplier={1.2} style={[styles.numText, { color: c.accent }]}>{f.num(num)}</Text>
          </View>
        )}
        <View style={styles.words}>
          <Text style={[styles.title, { color: c.ink }]}>{title}</Text>
          {sub === title ? null : <Text testID={`count-sub-${id}`} style={[styles.sub, { color: c.muted }]}>{sub}</Text>}
        </View>
      </Pressable>
      {opening ? null : (
        <View style={[styles.count, hidden && styles.faint]}>
          <TextInput
            testID={`count-input-${id}`}
            accessibilityLabel={t.counts.inputA11y(title)}
            editable={!hidden}
            value={text}
            keyboardType="number-pad"
            maxLength={4}
            maxFontSizeMultiplier={1.3}
            selectTextOnFocus
            onChangeText={(v) => {
              // The keypad's digits show the way the app's language writes them.
              setText(inLangDigits(v, f.num));
              const n = parseCount(v);
              if (n !== null && n !== value) hand.count(id, n);
            }}
            onBlur={() => setText(f.num(value))}
            style={[styles.input, { color: c.ink, backgroundColor: c.bg, borderColor: changed && !hidden ? c.accent : c.line }]}
          />
          <View style={styles.steps}>
            <Pressable testID={`count-less-${id}`} accessibilityRole="button" accessibilityLabel={w.less(title)} accessibilityState={{ disabled: hidden || value <= MIN_REPEAT }} disabled={hidden || value <= MIN_REPEAT} onPress={() => hand.count(id, value - 1)} hitSlop={{ top: 3, bottom: 6 }} style={[styles.step, { backgroundColor: held ? c.card : c.accentSoft }, !hidden && value <= MIN_REPEAT && styles.spent]}>
              <Icon name="minus" size={17} color={c.accent} strokeWidth={2.8} />
            </Pressable>
            <Pressable testID={`count-more-${id}`} accessibilityRole="button" accessibilityLabel={w.moreOf(title)} accessibilityState={{ disabled: hidden || value >= MAX_REPEAT }} disabled={hidden || value >= MAX_REPEAT} onPress={() => hand.count(id, value + 1)} hitSlop={{ top: 3, bottom: 6 }} style={[styles.step, { backgroundColor: held ? c.card : c.accentSoft }]}>
              <Icon name="plus" size={17} color={c.accent} strokeWidth={2.8} />
            </Pressable>
          </View>
        </View>
      )}
      <View style={styles.marks}>
        <Pressable
          testID={`count-power-${id}`}
          accessibilityRole="switch"
          accessibilityState={{ checked: !hidden, disabled: powerLocked }}
          accessibilityLabel={t.counts.powerA11y(title)}
          accessibilityHint={powerLocked ? t.counts.lastOn : undefined}
          disabled={powerLocked}
          onPress={() => hand.power(id)}
          hitSlop={{ top: 6, bottom: 3, left: 4, right: 4 }}
          style={[styles.power, { backgroundColor: hidden ? OFF : ON }]}
        >
          <Icon name="power" size={17} color="#FFFFFF" strokeWidth={2.4} />
        </Pressable>
        {opening ? null : (
          <Pressable
            testID={`count-gem-${id}`}
            accessibilityRole="switch"
            accessibilityState={{ checked: essential, disabled: gemLocked || hidden }}
            accessibilityLabel={t.counts.starA11y(title)}
            accessibilityHint={gemLocked ? t.counts.lastStar : undefined}
            disabled={gemLocked || hidden}
            onPress={() => hand.gem(id)}
            hitSlop={{ top: 3, bottom: 6, left: 4, right: 4 }}
            style={[styles.gem, hidden && styles.faint]}
          >
            <Gem full={essential} size={26} ink={c.muted} id={`order-${id}`} />
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
});

interface Props {
  /** Over the first row, and scrolled away with it: the list keeps the screen's height on a small phone. */
  top: ReactNode;
  /** AZKAR indices in the user's order. */
  order: readonly number[];
  azkar: readonly Zikr[];
  /** The user's own counts, by id: a dhikr switched off keeps showing its own. */
  counts: RepeatCounts;
  onMove: (id: string, seat: number) => void;
  onCount: (id: string, n: number) => void;
  onGem: (id: string) => void;
  onPower: (id: string) => void;
  onOpen: (id: string) => void;
  /** Raised when a dhikr was added at the end: the list goes there. */
  toEnd?: number;
}

interface Drag {
  id: string;
  from: number;
  to: number;
  /** The finger's own way, and how far the list had scrolled when it took the row. */
  dy: number;
  scroll: number;
  /** The finger's place in the row. */
  at: number;
  settling: boolean;
  clock: ReturnType<typeof setInterval>;
}

export function OrderList({ top, order, azkar, counts, onMove, onCount, onGem, onPower, onOpen, toEnd = 0 }: Props) {
  const scroller = useRef<ScrollViewInstance>(null);
  const seats = useRef(new Map<string, Seat>()).current;
  const slides = useRef(new Map<string, Animated.Value>()).current;
  const view = useRef({ scroll: 0, room: 0, whole: 0 }).current;
  const drag = useRef<Drag | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  // A row that changed its seat is drawn anew in it: its slide starts from nothing in the same stroke, so nothing flickers.
  const [drawn, setDrawn] = useState<Readonly<Record<string, number>>>({});
  const ids = order.map((i) => azkar[i].id);
  const places = () => ids.map((id) => seats.get(id) ?? { y: 0, h: 0 });
  useEffect(() => () => {
    if (drag.current) clearInterval(drag.current.clock);
    drag.current = null;
  }, []);

  const endSeen = useRef(toEnd);
  const goToEnd = () => {
    if (endSeen.current === toEnd) return;
    endSeen.current = toEnd;
    view.scroll = Math.max(0, view.whole - view.room);
    scroller.current?.scrollTo({ y: view.scroll, animated: true });
  };

  const lay = () => {
    const d = drag.current;
    if (!d || d.settling) return;
    const all = places();
    const first = all[0];
    const last = all[all.length - 1];
    const me = all[d.from];
    const dy = Math.max(first.y - me.y, Math.min(last.y + last.h - me.y - me.h, d.dy + view.scroll - d.scroll));
    slides.get(d.id)?.setValue(dy);
    const to = landingSeat(all, d.from, dy);
    if (to === d.to) return;
    d.to = to;
    ids.forEach((id, j) => {
      if (id === d.id) return;
      const way = j > d.from && j <= to ? -me.h : j < d.from && j >= to ? me.h : 0;
      const v = slides.get(id);
      if (v) Animated.timing(v, { toValue: way, duration: MAKE_WAY_MS, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
    });
  };
  const pull = useStable(() => {
    const d = drag.current;
    if (!d || d.settling) return;
    const me = seats.get(d.id);
    if (!me) return;
    const finger = me.y - d.scroll + d.at + d.dy;
    const by = finger < EDGE ? -PULL : finger > view.room - EDGE ? PULL : 0;
    const next = Math.max(0, Math.min(Math.max(0, view.whole - view.room), view.scroll + by));
    if (next === view.scroll) return;
    view.scroll = next;
    scroller.current?.scrollTo({ y: next, animated: false });
    lay();
  });

  const grab = useStable((id: string, at: number) => {
    if (drag.current || !seats.has(id)) return;
    const from = ids.indexOf(id);
    drag.current = { id, from, to: from, dy: 0, scroll: view.scroll, at, settling: false, clock: setInterval(pull, 16) };
    setHeld(id);
  });
  const carry = useStable((dy: number) => {
    if (!drag.current || drag.current.settling) return;
    drag.current.dy = dy;
    lay();
  });
  const drop = useStable(() => {
    const d = drag.current;
    if (!d || d.settling) return;
    d.settling = true;
    clearInterval(d.clock);
    const v = slides.get(d.id);
    const rest = () => {
      if (drag.current !== d) return;
      drag.current = null;
      setHeld(null);
      if (d.to === d.from) return;
      const moved = ids.slice(Math.min(d.from, d.to), Math.max(d.from, d.to) + 1);
      setDrawn((was) => ({ ...was, ...Object.fromEntries(moved.map((id) => [id, (was[id] ?? 0) + 1])) }));
      onMove(d.id, d.to);
    };
    if (!v) return rest();
    runThen(Animated.timing(v, { toValue: travel(places(), d.from, d.to), duration: SETTLE_MS, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }), SETTLE_MS, rest);
    return undefined;
  });
  const step = useStable((id: string, by: -1 | 1) => onMove(id, ids.indexOf(id) + by));
  const count = useStable(onCount);
  const gem = useStable(onGem);
  const power = useStable(onPower);
  const open = useStable(onOpen);
  const seat = useStable((id: string, s: Seat) => void seats.set(id, s));
  const slide = useStable((id: string, v: Animated.Value | null, was?: Animated.Value) => {
    if (v) slides.set(id, v);
    else if (slides.get(id) === was) slides.delete(id);
  });
  const hand = useRef<Hand>({ grab, carry, drop, step, count, gem, power, open, seat, slide }).current;

  const essentials = azkar.filter((z) => z.essential).length;
  const shown = azkar.filter((z) => !z.hidden).length;
  let num = 0;
  return (
    <ScrollView
      ref={scroller}
      testID="order-list"
      style={styles.list}
      keyboardShouldPersistTaps="handled"
      scrollEnabled={held === null}
      scrollEventThrottle={16}
      onScroll={(e) => {
        if (!drag.current) view.scroll = e.nativeEvent.contentOffset.y;
      }}
      onLayout={(e) => (view.room = e.nativeEvent.layout.height)}
      onContentSizeChange={(_w, h) => {
        view.whole = h;
        goToEnd();
      }}
    >
      {top}
      {order.map((i) => {
        const z = azkar[i];
        if (AZKAR[i]?.kind !== 'opening') num += 1;
        return (
          <Row
            key={`${z.id}:${drawn[z.id] ?? 0}`}
            id={z.id}
            index={i}
            num={num}
            name={z.title.m}
            value={isOwn(z.id) ? (counts[z.id] ?? 1) : (counts[z.id] ?? defaultRepeat(z.id))}
            essential={z.essential}
            gemLocked={z.essential && essentials === 1}
            hidden={z.hidden === true}
            powerLocked={!z.hidden && shown === 1}
            held={held === z.id}
            hand={hand}
          />
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 0, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 96, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  held: { zIndex: 5, elevation: 8, borderRadius: 16, borderBottomWidth: 0, shadowColor: '#0B1120', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } },
  grip: { width: 42, alignSelf: 'stretch', borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  gripIn: { alignItems: 'center', gap: 5 },
  bar: { width: 20, height: 2.4, borderRadius: 2 },
  name: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', gap: 7 },
  num: { minWidth: 27, height: 27, borderRadius: 14, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: FONTS.bold, fontSize: 13 },
  words: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: FONTS.semibold, fontSize: 15 },
  sub: { fontFamily: FONTS.regular, fontSize: 12 },
  count: { width: 74, gap: 5 },
  input: { height: 40, borderRadius: RADIUS.control, borderWidth: 1.5, textAlign: 'center', fontFamily: FONTS.bold, fontSize: 17, paddingVertical: 0 },
  steps: { flexDirection: 'row', gap: 6, direction: 'ltr' },
  step: { flex: 1, height: 33, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  spent: { opacity: 0.4 },
  marks: { width: 38, alignItems: 'center', gap: 7 },
  power: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  gem: { width: 38, height: 34, alignItems: 'center', justifyContent: 'center' },
  faint: { opacity: 0.45 },
});
