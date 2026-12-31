/**
 * The mail beside the bell on home, with the number of articles he has not opened, and under the header the words that always
 * point at it (Mohamed, 31 Dec: «دايمًا خلي الكلمة بتشاور عليه»): a row of its own, so that nothing of the page is covered.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View, type HostInstance } from 'react-native';
import { unread } from '../../services/letters';
import { ColorTile } from '../components/ColorTile';
import { physicalLeft } from '../sides';
import { FONTS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';
import { useLetters } from './useLetters';

export const MAIL_COLOR = '#C8941E';
/** The icon moved (the bell beside it came or went): the words follow it. */
const movers = new Set<() => void>();
export const mailMoved = () => movers.forEach((f) => f());
/** The words sway this many times when home opens, then rest. */
const SWAYS = 6;
const EDGE = 12;

export function HomeMail({ onOpen, at }: { onOpen: () => void; at: RefObject<HostInstance | null> }) {
  const { tokens: c, f } = useUi();
  const s = useLetters('later');
  const n = unread(s);
  return (
    <Pressable ref={at} collapsable={false} testID="home-mail" accessibilityRole="button" accessibilityLabel={s.w.open(n ? f.num(n) : null)} onPress={onOpen} style={styles.btn} hitSlop={4}>
      <ColorTile icon="mail" color={c.ink} size={44} iconSize={22} background={c.card} />
      {n ? (
        <View testID="home-mail-badge" style={[styles.badge, { borderColor: c.bg }]}>
          <Text allowFontScaling={false} style={styles.badgeText}>{f.num(n)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function MailPointer({ onOpen, at }: { onOpen: () => void; at: RefObject<HostInstance | null> }) {
  const { tokens: c, rtl } = useUi();
  const { w } = useLetters('no');
  const { width } = useWindowDimensions();
  const [wide, setWide] = useState(0);
  const [centre, setCentre] = useState<number | null>(null);
  const still = useReducedMotion();
  const sway = useRef(new Animated.Value(0, { useNativeDriver: Platform.OS !== 'web' })).current;
  useEffect(() => {
    if (still) return;
    const go = (toValue: number) => Animated.timing(sway, { toValue, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true, isInteraction: false });
    const loop = Animated.loop(Animated.sequence([go(1), go(0)]), { iterations: SWAYS });
    loop.start();
    return () => loop.stop();
  }, [still, sway]);
  // Where the icon stands: asked again when the row's own width or words change.
  const look = () => at.current?.measureInWindow?.((x: number, _y: number, w0: number) => w0 > 0 && setCentre(x + w0 / 2));
  useEffect(() => {
    const t = setTimeout(look, 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, w.points, wide]);
  useEffect(() => {
    const again = () => setTimeout(look, 30);
    movers.add(again);
    return () => void movers.delete(again);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const mid = centre ?? width / 2;
  const left = Math.max(EDGE, Math.min(width - wide - EDGE, mid - wide / 2));
  return (
    <View style={styles.row} onLayout={look}>
      <Animated.View
        style={[styles.bubble, physicalLeft(rtl, wide ? left : EDGE), { maxWidth: width - 2 * EDGE, opacity: wide && centre !== null ? 1 : 0, transform: [{ translateY: sway.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) }] }]}
        onLayout={(e) => setWide(e.nativeEvent.layout.width)}
      >
        <View style={[styles.caret, physicalLeft(rtl, Math.max(12, Math.min(wide - 24, mid - left - 6))), { backgroundColor: c.accent }]} />
        <Pressable testID="home-mail-pointer" accessible={false} importantForAccessibility="no" onPress={onOpen} style={[styles.words, { backgroundColor: c.accent }]}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.15} style={[styles.text, { color: c.onAccent }]}>{w.points}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { width: 44, height: 44 },
  badge: { position: 'absolute', top: -5, end: -5, minWidth: 21, height: 21, paddingHorizontal: 4, borderRadius: 11, borderWidth: 1.5, backgroundColor: MAIL_COLOR, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#1F1503', fontFamily: FONTS.bold, fontSize: 11.5, lineHeight: 17 },
  row: { height: 42, marginTop: -4 },
  bubble: { position: 'absolute', top: 2 },
  caret: { position: 'absolute', top: -4, width: 12, height: 12, transform: [{ rotate: '45deg' }] },
  words: { minHeight: 32, borderRadius: 12, paddingHorizontal: 12, justifyContent: 'center' },
  text: { fontFamily: FONTS.semibold, fontSize: 13.5, lineHeight: 21 },
});
