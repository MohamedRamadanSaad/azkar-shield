/**
 * The misbaha's button in the bar (Mohamed, 30 Dec, design أ «قوس»): three rounds spring out of it over the page —
 * «أذكار النوم» at the start, the misbaha itself in the middle, «ذكر من الحصن» at the end. The button stays lit in
 * its place: pressed again, it opens the misbaha. A press beside them, or back, puts them away.
 * Over them stand the azkar he pinned from Hisn al-Muslim, up to seven (31 Dec).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { QUICK_TEXT } from '../../i18n/quick';
import { MAX_PINS, pinOf, shortWords, type BeadsDhikr } from '../../domain/beads';
import { useSheetStep } from '../backSteps';
import { Icon, type IconName } from '../components/Icon';
import { FONTS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';
import { SLEEP_COLOR } from './look';

export type FanPick = 'sleep' | 'misbaha' | 'hisn' | BeadsDhikr;
/** The button's place: its box in the bar, from the screen's left, and the bar's height. */
export interface FanPlace {
  readonly x: number;
  readonly w: number;
  readonly bar: number;
}

const ROUND = 64;
const CELL = 104;
/** How far the side ones stand from the button, at most, and how high each stands over the bar. */
const SPREAD = 100;
const LOW = 92;
const HIGH = 164;
const BEADS = '#7443E0';
/** The pinned ones: smaller, in one or two rows over the three. */
const PIN = 54;
const PIN_LOW = 280;
const PIN_ROW = 106;
const PIN_COLORS = ['#0773AD', '#0F766E', '#B45309', '#9D174D', '#3F6212', '#4338CA', '#7C2D12'];

export function BeadsFan({ open, place, pins = [], onPick, onClose }: { open: boolean; place: FanPlace; pins?: readonly string[]; onPick: (p: FanPick) => void; onClose: () => void }) {
  const { t, f, lang, rtl } = useUi();
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const w = QUICK_TEXT[lang];
  const [there, setThere] = useState(open);
  if (open && !there) setThere(true);
  const veil = useRef(new Animated.Value(0)).current;
  const out = useRef(Array.from({ length: 3 + MAX_PINS }, () => new Animated.Value(0))).current;
  useSheetStep(open, onClose);
  useEffect(() => {
    if (!there) return undefined;
    const run = still
      ? Animated.timing(veil, { toValue: open ? 1 : 0, duration: 1, useNativeDriver: true })
      : open
        ? Animated.parallel([
            Animated.timing(veil, { toValue: 1, duration: 180, useNativeDriver: true }),
            Animated.stagger(40, out.map((v) => Animated.spring(v, { toValue: 1, damping: 18, stiffness: 190, mass: 0.9, useNativeDriver: true }))),
          ])
        : Animated.parallel([veil, ...out].map((v) => Animated.timing(v, { toValue: 0, duration: 150, easing: Easing.in(Easing.quad), useNativeDriver: true })));
    if (still) out.forEach((v) => v.setValue(open ? 1 : 0));
    run.start(({ finished }) => {
      if (finished && !open) setThere(false);
    });
    return () => run.stop();
  }, [open, there, still, veil, out]);
  if (!there) return null;

  const centre = place.x + place.w / 2;
  const spread = Math.min(SPREAD, centre - CELL / 2, width - centre - CELL / 2);
  const side = rtl ? 1 : -1;
  const kept = pins.map(pinOf).filter((d) => d !== null);
  // Four at most in a row; the fuller row is the lower one, nearer the finger.
  const low = kept.length > 4 ? Math.ceil(kept.length / 2) : kept.length;
  const pinAt = (i: number) => {
    const row = i < low ? 0 : 1;
    const n = row ? kept.length - low : low;
    const cell = Math.min(96, (width - 16) / n);
    const k = row ? i - low : i;
    return { cell, x: width / 2 + side * ((n - 1) / 2 - k) * cell, up: PIN_LOW + row * PIN_ROW };
  };
  const items: readonly { id: 'sleep' | 'misbaha' | 'hisn'; icon: IconName; color: string; label: string; dx: number; up: number }[] = [
    { id: 'sleep', icon: 'moon', color: SLEEP_COLOR, label: w.sleep, dx: side * spread, up: LOW },
    { id: 'misbaha', icon: 'misbaha', color: BEADS, label: t.tabs.misbaha, dx: 0, up: HIGH },
    { id: 'hisn', icon: 'plus', color: '#0773AD', label: w.fromHisn, dx: -side * spread, up: LOW },
  ];
  return (
    <View testID="beads-fan" accessibilityViewIsModal={open} pointerEvents={open ? 'auto' : 'none'} style={styles.over}>
      <Animated.View style={[styles.veil, { opacity: veil }]}>
        <Pressable testID="beads-fan-close" accessibilityRole="button" accessibilityLabel={t.common.close} onPress={onClose} style={StyleSheet.absoluteFill} />
      </Animated.View>
      {items.map((x, i) => (
        <Animated.View
          key={x.id}
          style={[
            styles.cell,
            { left: centre + x.dx - CELL / 2, bottom: place.bar + x.up - ROUND / 2 - LABEL },
            {
              opacity: out[i].interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
              transform: [
                { translateX: out[i].interpolate({ inputRange: [0, 1], outputRange: [-x.dx, 0] }) },
                { translateY: out[i].interpolate({ inputRange: [0, 1], outputRange: [x.up + 20, 0] }) },
                { scale: out[i].interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) },
              ],
            },
          ]}
        >
          <Pressable testID={`beads-fan-${x.id}`} accessibilityRole="button" accessibilityLabel={x.label} onPress={() => onPick(x.id)} style={({ pressed }) => [styles.press, pressed && styles.pressed]}>
            <View style={[styles.round, { backgroundColor: x.color }]}>
              <Icon name={x.icon} size={30} color="#FFFFFF" strokeWidth={2.1} />
            </View>
            <View style={styles.labelBox}>
              <Text testID="beads-fan-label" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.15} style={styles.label}>{x.label}</Text>
            </View>
          </Pressable>
        </Animated.View>
      ))}
      {kept.map((d, i) => {
        const at = pinAt(i);
        const v = out[3 + i];
        const words = shortWords(d.text);
        return (
          <Animated.View
            key={d.key}
            style={[
              styles.cell,
              { width: at.cell, height: PIN + LABEL, left: at.x - at.cell / 2, bottom: place.bar + at.up - PIN / 2 - LABEL },
              {
                opacity: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
                transform: [
                  { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [centre - at.x, 0] }) },
                  { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [at.up, 0] }) },
                  { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) },
                ],
              },
            ]}
          >
            <Pressable testID={`beads-fan-pin-${d.key}`} accessibilityRole="button" accessibilityLabel={`${words}. ${f.times(d.count)}`} onPress={() => onPick(d)} style={({ pressed }) => [styles.press, pressed && styles.pressed]}>
              <View style={[styles.round, styles.pin, { backgroundColor: PIN_COLORS[i % PIN_COLORS.length] }]}>
                {d.count > 1 ? <Text allowFontScaling={false} style={styles.pinCount}>{f.num(d.count)}</Text> : <Icon name="hisn" size={25} color="#FFFFFF" strokeWidth={2.1} />}
              </View>
              <View style={styles.labelBox}>
                <Text testID="beads-fan-arabic" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.15} style={[styles.label, styles.pinLabel]}>{words}</Text>
              </View>
            </Pressable>
          </Animated.View>
        );
      })}
      <Animated.View style={[styles.lit, { left: centre - 28, bottom: place.bar - 52, opacity: veil, transform: [{ scale: veil.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}>
        <Pressable testID="beads-fan-button" accessibilityRole="button" accessibilityLabel={t.tabs.misbaha} onPress={() => onPick('misbaha')} style={styles.litPress}>
          <Icon name="misbaha" size={26} color="#FFFFFF" strokeWidth={2.1} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const LABEL = 44;
const styles = StyleSheet.create({
  // Laid out from the left whatever the language: its places are the bar's own, measured from the left.
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, direction: 'ltr' },
  veil: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(12,20,38,0.9)' },
  cell: { position: 'absolute', width: CELL, height: ROUND + LABEL },
  press: { flex: 1, alignItems: 'center' },
  pressed: { opacity: 0.8 },
  round: { width: ROUND, height: ROUND, borderRadius: ROUND / 2, alignItems: 'center', justifyContent: 'center', elevation: 8, shadowColor: '#000000', shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } },
  pin: { width: PIN, height: PIN, borderRadius: PIN / 2 },
  pinCount: { fontFamily: FONTS.bold, fontSize: 19, lineHeight: 30, color: '#FFFFFF' },
  pinLabel: { fontSize: 12.5, lineHeight: 18, paddingHorizontal: 3, writingDirection: 'rtl' },
  labelBox: { height: LABEL, alignSelf: 'stretch', paddingTop: 5 },
  label: { fontFamily: FONTS.bold, fontSize: 13.5, lineHeight: 19, color: '#FFFFFF', textAlign: 'center' },
  lit: { position: 'absolute', width: 56, height: 56, borderRadius: 28, borderWidth: 3, borderColor: '#FFFFFF', backgroundColor: BEADS },
  litPress: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
