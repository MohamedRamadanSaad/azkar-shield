/**
 * The mail beside the bell on home, with the number of articles he has not opened, and the words that point at it. They were
 * always there for a day (31 Dec); now they come only while an article has not been opened, and say «مقال جديد» (Mohamed,
 * 1 Jan). They float over the header's edge and take no height, so nothing of the page moves when they come and go.
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View, type HostInstance } from 'react-native';
import { unread } from '../../services/letters';
import { ColorTile } from '../components/ColorTile';
import { physicalLeft } from '../sides';
import { spot } from '../tour/spots';
import { FONTS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';
import { useLetters } from './useLetters';

export const MAIL_COLOR = '#C8941E';
/** The icon moved (the bell beside it came or went): the words follow it. */
const movers = new Set<() => void>();
export const mailMoved = () => movers.forEach((f) => f());
/**
 * While an article has not been opened the envelope hops and shakes, and its words lift with it, each four seconds (Mohamed, 2 Jan:
 * «الظرف لما يكون في مقال يكون بيتحرك»); they used to sway a few times and rest. Under «تقليل الحركة» both stand.
 */
export const CALL_EVERY_MS = 4000;
const HOP = [1, 0.35, 0.8, 0] as const;
export const SHAKE = [-13, 11, -8, 5, 0] as const;
/** One value from 0 to 1 and back in beats, over and over; the callers turn it into their own motion. */
function useCall(on: boolean, steps: readonly number[], ms: number, after = 0) {
  const still = useReducedMotion();
  const v = useRef(new Animated.Value(0, { useNativeDriver: Platform.OS !== 'web' })).current;
  useEffect(() => {
    v.setValue(0);
    if (!on || still) return undefined;
    const go = (toValue: number) => Animated.timing(v, { toValue, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: true, isInteraction: false });
    const rest = CALL_EVERY_MS - after - ms * steps.length;
    const loop = Animated.loop(Animated.sequence([Animated.delay(600 + after), ...steps.map(go), Animated.delay(rest - 600)]));
    loop.start();
    return () => loop.stop();
    // The steps are constants.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, still, v]);
  return v;
}
const EDGE = 12;
/** The words rise this far into the icons' tiles: their lower edge, under the drawings. */
export const INTO = 6;
/** Farther than this under the icons, the words are not at the header's edge: they keep their own row. */
export const FLOAT_GAP = 14;
const LEAN = 8;
export const LARGE_TEXT = 1.1;

export function HomeMail({ onOpen, at }: { onOpen: () => void; at: RefObject<HostInstance | null> }) {
  const { tokens: c, f } = useUi();
  const s = useLetters('later');
  const n = unread(s);
  const hop = useCall(n > 0, HOP, 150);
  const shake = useCall(n > 0, SHAKE, 120);
  // The words under it ask where it is through `at`; the tour finds it by its name.
  const place = useCallback((node: HostInstance | null) => {
    (at as { current: HostInstance | null }).current = node;
    spot('home-mail')(node);
  }, [at]);
  return (
    <Pressable ref={place} collapsable={false} testID="home-mail" accessibilityRole="button" accessibilityLabel={s.w.open(n ? f.num(n) : null)} onPress={onOpen} style={styles.btn} hitSlop={4}>
      <Animated.View testID="home-mail-envelope" style={{ transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }, { rotate: shake.interpolate({ inputRange: [-20, 20], outputRange: ['-20deg', '20deg'] }) }] }}>
        <ColorTile icon="mail" color={c.ink} size={44} iconSize={22} background={c.card} />
      </Animated.View>
      {n ? (
        <View testID="home-mail-badge" style={[styles.badge, { borderColor: c.bg }]}>
          <Text allowFontScaling={false} style={styles.badgeText}>{f.num(n)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * Where the words stand. `left` and `caret` are measured from the screen's left, in every language.
 *
 * The icons' lower edge at the header's: the words float over the seam, a little into the tiles, and take no height, so the
 * date stays where it was (Mohamed, 1 Jan). A header made tall by a name on two lines has the icons in its middle, and large
 * system text makes the words wider than the icons: in both the words keep a row of their own, as before.
 * Under the icons rather than under the app's name: they lean away from the name as far as the screen's edge lets them.
 */
export function placeWords(icon: { left: number; right: number; gap: number } | null, width: number, wide: number, rtl: boolean, fontScale: number) {
  const mid = icon ? (icon.left + icon.right) / 2 : width / 2;
  const centred = mid - wide / 2;
  const away = !icon ? centred : rtl ? Math.min(centred, icon.right + LEAN - wide) : Math.max(centred, icon.left - LEAN);
  const left = Math.max(EDGE, Math.min(width - wide - EDGE, away));
  const floats = icon !== null && icon.gap <= FLOAT_GAP && fontScale <= LARGE_TEXT;
  return { floats, top: floats && icon ? -icon.gap - INTO : 2, left, caret: Math.max(10, Math.min(wide - 18, mid - left - 4)) };
}

/** «مقال جديد», pointing at the icon only while there is an article he has not opened (Mohamed, 1 Jan). */
export function MailPointer(p: { onOpen: () => void; at: RefObject<HostInstance | null> }) {
  const s = useLetters('no');
  return unread(s) > 0 ? <Words {...p} /> : null;
}

function Words({ onOpen, at }: { onOpen: () => void; at: RefObject<HostInstance | null> }) {
  const { tokens: c, rtl } = useUi();
  const { w } = useLetters('no');
  const { width, fontScale } = useWindowDimensions();
  const [wide, setWide] = useState(0);
  // Where the icon stands on the screen, and how far its lower edge is above this row.
  const [icon, setIcon] = useState<{ left: number; right: number; gap: number } | null>(null);
  const row = useRef<HostInstance>(null);
  const sway = useCall(true, HOP, 150, 90);
  // Where the icon stands: asked again when the row's own width or words change.
  const look = () =>
    at.current?.measureInWindow?.((x: number, y: number, w0: number, h: number) => {
      if (!(w0 > 0)) return;
      const put = (rowY: number) => setIcon((was) => {
        const now = { left: x, right: x + w0, gap: Math.round(rowY - (y + h)) };
        return was && was.left === now.left && was.right === now.right && was.gap === now.gap ? was : now;
      });
      if (row.current?.measureInWindow) row.current.measureInWindow((_x: number, rowY: number) => put(rowY));
      else put(y + h);
    });
  useEffect(() => {
    const t = setTimeout(look, 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, w.fresh, wide]);
  useEffect(() => {
    const again = () => setTimeout(look, 30);
    movers.add(again);
    return () => void movers.delete(again);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { floats, top, left, caret } = placeWords(icon, width, wide, rtl, fontScale);
  return (
    <View ref={row} collapsable={false} testID="home-mail-row" style={floats ? styles.row : styles.ownRow} onLayout={look}>
      <Animated.View
        style={[styles.bubble, { top }, physicalLeft(rtl, wide ? left : EDGE), { maxWidth: width - 2 * EDGE, opacity: wide && icon !== null ? 1 : 0, transform: [{ translateY: sway.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }] }]}
        onLayout={(e) => setWide(e.nativeEvent.layout.width)}
      >
        <View style={[styles.caret, physicalLeft(rtl, caret), { backgroundColor: c.accent }]} />
        <Pressable testID="home-mail-pointer" accessible={false} importantForAccessibility="no" onPress={onOpen} style={[styles.words, { backgroundColor: c.accent }]}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.15} style={[styles.text, { color: c.onAccent }]}>{w.fresh}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { width: 44, height: 44 },
  badge: { position: 'absolute', top: -5, end: -5, minWidth: 21, height: 21, paddingHorizontal: 4, borderRadius: 11, borderWidth: 1.5, backgroundColor: MAIL_COLOR, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#1F1503', fontFamily: FONTS.bold, fontSize: 11.5, lineHeight: 17 },
  // No height of its own (Mohamed, 1 Jan: «التاريخ ما ينزلش تحت»): the words float over the seam between the header and the
  // page, taking a little from each: the lower edge of the icons' tiles, where nothing is drawn, and the gap above the date.
  row: { height: 0, zIndex: 6, elevation: 6 },
  ownRow: { height: 36, marginTop: -4 },
  bubble: { position: 'absolute' },
  caret: { position: 'absolute', top: -2.5, width: 8, height: 8, transform: [{ rotate: '45deg' }] },
  words: { minHeight: 25, borderRadius: 10, paddingHorizontal: 10, justifyContent: 'center' },
  text: { fontFamily: FONTS.semibold, fontSize: 12.5, lineHeight: 19 },
});
