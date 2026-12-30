/**
 * The misbaha's button in the bar (Mohamed, 30 Dec, design أ «قوس»): three rounds spring out of it over the page —
 * «أذكار النوم» at the start, the misbaha itself in the middle, «ذكر من الحصن» at the end. The button stays lit in
 * its place: pressed again, it opens the misbaha. A press beside them, or back, puts them away.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { QUICK_TEXT } from '../../i18n/quick';
import { useSheetStep } from '../backSteps';
import { Icon, type IconName } from '../components/Icon';
import { FONTS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';
import { SLEEP_COLOR } from './look';

export type FanPick = 'sleep' | 'misbaha' | 'hisn';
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

export function BeadsFan({ open, place, onPick, onClose }: { open: boolean; place: FanPlace; onPick: (p: FanPick) => void; onClose: () => void }) {
  const { t, lang, rtl } = useUi();
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const w = QUICK_TEXT[lang];
  const [there, setThere] = useState(open);
  if (open && !there) setThere(true);
  const veil = useRef(new Animated.Value(0)).current;
  const out = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;
  useSheetStep(open, onClose);
  useEffect(() => {
    if (!there) return undefined;
    const run = still
      ? Animated.timing(veil, { toValue: open ? 1 : 0, duration: 1, useNativeDriver: true })
      : open
        ? Animated.parallel([
            Animated.timing(veil, { toValue: 1, duration: 180, useNativeDriver: true }),
            Animated.stagger(55, out.map((v) => Animated.spring(v, { toValue: 1, damping: 18, stiffness: 190, mass: 0.9, useNativeDriver: true }))),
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
  const items: readonly { id: FanPick; icon: IconName; color: string; label: string; dx: number; up: number }[] = [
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
  veil: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(12,20,38,0.84)' },
  cell: { position: 'absolute', width: CELL, height: ROUND + LABEL },
  press: { flex: 1, alignItems: 'center' },
  pressed: { opacity: 0.8 },
  round: { width: ROUND, height: ROUND, borderRadius: ROUND / 2, alignItems: 'center', justifyContent: 'center', elevation: 8, shadowColor: '#000000', shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } },
  labelBox: { height: LABEL, alignSelf: 'stretch', paddingTop: 5 },
  label: { fontFamily: FONTS.bold, fontSize: 13.5, lineHeight: 19, color: '#FFFFFF', textAlign: 'center' },
  lit: { position: 'absolute', width: 56, height: 56, borderRadius: 28, borderWidth: 3, borderColor: '#FFFFFF', backgroundColor: BEADS },
  litPress: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
