/**
 * «جولة في التطبيق» (Mohamed, 1 Jan, design أ): the screen goes dark, all but the real thing in its place, with a few words
 * and «التالي». A stop whose thing is not on the screen is passed over; the phone's back button, and «تخطٍّ», end the walk.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { IPHONE } from '../../phone';
import Svg, { Path, Rect as Box } from 'react-native-svg';
import { clearOf, darkPath, holeOf, placeTip, type Rect } from '../../domain/tour';
import { TOUR_TEXT } from '../../i18n/tour';
import { FONTS, GOLD, nastaliq } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useScreenSize } from '../useScreen';
import { useUi } from '../useUi';

export interface TourStep {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  /** Where it stands now, or null when it is not on the screen. */
  readonly find: () => Promise<Rect | null>;
  /** A round thing (an icon, a tab) is lit round; a card keeps its corners. */
  readonly round?: boolean;
  /** Something opens on the way to it: the screen is not darkened until it is found, so that the opening is seen. */
  readonly seen?: boolean;
}

interface Props {
  readonly steps: readonly TourStep[];
  /** The walk is over: to its end, or left on the way. */
  readonly onDone: () => void;
}

const DARK = 'rgba(8,12,24,0.84)';
const CARD_ROOM = 170;

export function Tour({ steps, onDone }: Props) {
  const { tokens: c, lang, rtl, f } = useUi();
  const w = TOUR_TEXT[lang];
  const window = useScreenSize();
  const glass = Dimensions.get('screen');
  const width = Math.max(window.width, glass.width);
  const height = Math.max(window.height, glass.height);
  const [at, setAt] = useState(0);
  const [found, setHole] = useState<Rect | null>(null);
  const [tall, setTall] = useState(CARD_ROOM);
  const still = useReducedMotion();
  const seen = useRef(new Animated.Value(0, { useNativeDriver: Platform.OS !== 'web' })).current;
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  // Each stop is looked for where it really is; one that is not there is passed over.
  useEffect(() => {
    let mine = true;
    const step = steps[at];
    if (!step) return void onDone();
    setHole(null);
    void step.find().then((r) => {
      if (!mine || !alive.current) return;
      if (!r) return setAt((n) => n + 1);
      setHole(holeOf(r, width, height));
      seen.setValue(still ? 1 : 0);
      if (!still) Animated.timing(seen, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    });
    // On the iPhone the page under it can still move after the stop was found (the decoration's strip comes in above it): the
    // light follows.
    const watch = IPHONE
      ? setInterval(() => {
          void step.find().then((r) => {
            if (!mine || !alive.current || !r) return;
            const to = holeOf(r, width, height);
            setHole((was) => (was && Math.abs(was.x - to.x) + Math.abs(was.y - to.y) > 2 ? to : was));
          });
        }, 800)
      : undefined;
    return () => {
      mine = false;
      clearInterval(watch);
    };
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps

  const step = steps[at];
  if (!step) return null;
  const last = at >= steps.length - 1;
  const tip = found ? placeTip(found, height, tall) : null;
  const hole = found && tip ? clearOf(found, tip, tall) : null;
  const round = hole ? (step.round ? Math.min(hole.w, hole.h) / 2 : 22) : 0;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onDone} statusBarTranslucent navigationBarTranslucent>
      <View testID="tour" style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]}>
        {/* Drawn by the screen's own measures, from its left in every language. */}
        <Pressable testID="tour-dark" accessible={false} importantForAccessibility="no" style={styles.ground} onPress={() => undefined}>
          <Svg width={width} height={height}>
            <Path d={hole ? darkPath(width, height, hole, round) : `M0 0H${width}V${height}H0Z`} fill={hole || !step.seen ? DARK : 'none'} fillRule="evenodd" />
            {hole ? <Box x={hole.x} y={hole.y} width={hole.w} height={hole.h} rx={round} ry={round} fill="none" stroke={GOLD.base} strokeWidth={2.5} /> : null}
          </Svg>
        </Pressable>
        {hole && tip ? (
          <Animated.View
            testID="tour-card"
            accessibilityViewIsModal
            onLayout={(e) => setTall(e.nativeEvent.layout.height)}
            style={[styles.card, { top: tip.top, backgroundColor: c.card, opacity: seen, transform: [{ translateY: seen.interpolate({ inputRange: [0, 1], outputRange: [tip.under ? -8 : 8, 0] }) }] }]}
          >
            {/* The count beside the title, so that the two buttons have the row to themselves in every language. */}
            <View style={styles.head}>
              <Text testID="tour-title" accessibilityRole="header" style={[styles.title, { color: c.ink }, nastaliq(lang, 17)]}>{step.title}</Text>
              <Text testID="tour-count" style={[styles.count, { color: c.muted }]}>{w.of(f.num(at + 1), f.num(steps.length))}</Text>
            </View>
            <Text testID="tour-text" style={[styles.text, { color: c.muted }, nastaliq(lang, 14)]}>{step.text}</Text>
            <View style={styles.row}>
              {last ? null : (
                <Pressable testID="tour-skip" accessibilityRole="button" onPress={onDone} hitSlop={6} style={styles.skip}>
                  <Text style={[styles.skipText, { color: c.muted }]}>{w.skip}</Text>
                </Pressable>
              )}
              <Pressable testID="tour-next" accessibilityRole="button" onPress={() => (last ? onDone() : setAt((n) => n + 1))} style={[styles.next, { backgroundColor: c.accent }]}>
                <Text style={[styles.nextText, { color: c.onAccent }]}>{last ? w.done : w.next}</Text>
              </Pressable>
            </View>
          </Animated.View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  ground: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, direction: 'ltr' },
  card: { position: 'absolute', left: 16, right: 16, borderRadius: 20, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, gap: 4, elevation: 8, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontFamily: FONTS.bold, fontSize: 17, lineHeight: 28 },
  text: { fontFamily: FONTS.regular, fontSize: 14.5, lineHeight: 24 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginTop: 8 },
  count: { fontFamily: FONTS.medium, fontSize: 12.5, lineHeight: 20 },
  skip: { minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' },
  skipText: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 22 },
  next: { minHeight: 48, minWidth: 92, paddingHorizontal: 20, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  nextText: { fontFamily: FONTS.bold, fontSize: 14.5, lineHeight: 22 },
});
