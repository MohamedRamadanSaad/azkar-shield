/**
 * The last articles as cards one behind another, each with its day (design ج). A card follows the finger and goes; the next,
 * already behind it, takes its place. The direction is the app's own: in Arabic a drag to the right brings the next.
 */
import { useEffect, useRef } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Letter } from '../../domain/letters';
import { Icon } from '../components/Icon';
import { FONTS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { claimsSwipe, EDGE_RESIST, swipeIntent } from '../useSwipeCards';
import { useUi } from '../useUi';
import { Cover } from './covers';
import { tellOf, useLetters } from './useLetters';

const GO_MS = 320;
/** How much of each card behind shows under the one before it. */
const PEEK = 13;
/** Under this height the title is written smaller, so that it never reaches the day. */
const SHORT = 370;

export function LetterDeck({ letters, at, onAt, onOpen, height }: { letters: readonly Letter[]; at: number; onAt: (n: number) => void; onOpen: (l: Letter) => void; height: number }) {
  const { rtl, f, tokens: c } = useUi();
  const { w, day } = useLetters('no');
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const pos = useRef(new Animated.Value(at, { useNativeDriver: Platform.OS !== 'web' })).current;
  const now = useRef({ at, onAt, width, rtl, last: letters.length - 1, still });
  now.current = { at, onAt, width, rtl, last: letters.length - 1, still };
  const settle = (to: number) => (now.current.still ? pos.setValue(to) : Animated.timing(pos, { toValue: to, duration: GO_MS, useNativeDriver: true }).start());
  useEffect(() => {
    settle(at);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => claimsSwipe(g.dx, g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_e, g) => {
        const s = now.current;
        const by = (g.dx * (s.rtl ? 1 : -1)) / s.width;
        const free = by > 0 ? s.at < s.last : s.at > 0;
        pos.setValue(s.at + (free ? by : by * EDGE_RESIST));
      },
      onPanResponderRelease: (_e, g) => {
        const s = now.current;
        const intent = swipeIntent(g.dx, g.vx, s.rtl);
        const to = s.at + (intent === 'next' ? 1 : intent === 'prev' ? -1 : 0);
        if (to === s.at || to < 0 || to > s.last) settle(s.at);
        else s.onAt(to);
      },
      onPanResponderTerminate: () => settle(now.current.at),
    }),
  ).current;
  const out = (rtl ? 1 : -1) * width * 1.15;
  return (
    <View testID="letter-deck" style={{ height: height + 2 * PEEK + 8 }} {...pan.panHandlers}>
      {letters.map((l, k) => {
        const d = day(l.at);
        const top = k === at;
        const behind = [k - 3, k - 2, k];
        return (
          <Animated.View
            key={l.id}
            accessibilityElementsHidden={!top}
            importantForAccessibility={top ? 'auto' : 'no-hide-descendants'}
            style={[
              styles.card,
              {
                height, zIndex: letters.length - k, backgroundColor: c.card, shadowColor: c.shadow,
                opacity: pos.interpolate({ inputRange: behind, outputRange: [0, 1, 1], extrapolate: 'clamp' }),
                transform: [
                  { translateX: pos.interpolate({ inputRange: [k, k + 1], outputRange: [0, out], extrapolate: 'clamp' }) },
                  { translateY: pos.interpolate({ inputRange: [k - 2, k], outputRange: [2 * PEEK + height * 0.06, 0], extrapolate: 'clamp' }) },
                  { scale: pos.interpolate({ inputRange: [k - 2, k], outputRange: [0.88, 1], extrapolate: 'clamp' }) },
                  { rotate: pos.interpolate({ inputRange: [k, k + 1], outputRange: ['0deg', rtl ? '9deg' : '-9deg'], extrapolate: 'clamp' }) },
                ],
              },
            ]}
          >
            <Pressable testID={`letter-card-${l.id}`} accessibilityRole="button" accessibilityLabel={`${l.title}، ${d.weekday} ${d.n} ${d.month}`} disabled={!top} onPress={() => onOpen(l)} style={styles.press}>
              <View style={StyleSheet.absoluteFill}><Cover k={l.cover} shade id={`c${l.id}`} /></View>
              <View style={styles.dayRoom}><View style={styles.day}>
                <View style={styles.dayHead}><Text maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.dayName}>{d.weekday}</Text></View>
                <Text maxFontSizeMultiplier={1} style={styles.dayN}>{d.n}</Text>
                <Text maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.dayMonth}>{d.month}</Text>
              </View></View>
              <View style={styles.foot}>
                <View style={styles.rtl}><Text testID={`letter-title-arabic-${l.id}`} maxFontSizeMultiplier={1.2} numberOfLines={height < SHORT ? 3 : 4} style={[styles.title, height < SHORT && styles.titleShort]}>{l.title}</Text></View>
                <Text maxFontSizeMultiplier={1.2} style={styles.meta}>{tellOf(l, w, f)}</Text>
                <View style={styles.read}>{l.video ? <Icon name="play" size={15} color="#1c3763" fill="#1c3763" /> : null}<Text maxFontSizeMultiplier={1.2} style={styles.readText}>{l.video && !l.body.length ? w.watch : w.read}</Text></View>
              </View>
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', top: 0, start: 4, end: 4, borderRadius: 28, shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  press: { flex: 1, borderRadius: 28, overflow: 'hidden' },
  dayRoom: { padding: 14, paddingBottom: 0, alignItems: 'flex-start' },
  day: { width: 72, borderRadius: 16, overflow: 'hidden', backgroundColor: '#FFFFFF', alignItems: 'center', paddingBottom: 5 },
  dayHead: { alignSelf: 'stretch', backgroundColor: '#C0392B', paddingHorizontal: 4, alignItems: 'center' },
  dayName: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 12.5, lineHeight: 23 },
  dayN: { color: '#1c3763', fontFamily: FONTS.bold, fontSize: 27, lineHeight: 38 },
  dayMonth: { color: '#1c3763', fontFamily: FONTS.medium, fontSize: 12, lineHeight: 18, paddingHorizontal: 4 },
  foot: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 20, paddingTop: 6, paddingBottom: 18, gap: 4 },
  rtl: { direction: 'rtl' },
  title: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 26, lineHeight: 38 },
  titleShort: { fontSize: 21, lineHeight: 31 },
  meta: { color: '#FFFFFF', opacity: 0.92, fontFamily: FONTS.regular, fontSize: 14.5, lineHeight: 23 },
  read: { alignSelf: 'flex-start', marginTop: 6, minHeight: 44, borderRadius: 22, backgroundColor: '#FFFFFF', paddingHorizontal: 24, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center' },
  readText: { color: '#1c3763', fontFamily: FONTS.bold, fontSize: 15.5 },
});
