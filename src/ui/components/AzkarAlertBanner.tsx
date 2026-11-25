/**
 * In-app counterpart of the widget's azkar alert (see domain/azkarTime):
 *   due    → an amber "!" with "not read yet";
 *   urgent → a softly breathing amber lamp and a live countdown to the end of
 *            the azkar time. The breathing is slow and low-contrast so it
 *            draws the eye without being harsh, and it stops under reduced motion.
 */
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import type { AzkarAlertLevel } from '../../domain/azkarTime';
import { FONTS, RADIUS } from '../theme';

export const AMBER = { lamp: '#F2994A', glow: '#F2994A', bg: '#FFF1E3', ink: '#7A3D07', darkBg: '#3A2614', darkInk: '#FFD3A8' } as const;
const BREATH_MS = 1600;

type Props = {
  level: AzkarAlertLevel;
  title: string;
  /** Countdown text, e.g. "باقي ١٨ دقيقة حتى المغرب" (urgent only). */
  detail?: string;
  dark: boolean;
  onPress: () => void;
  testID?: string;
};

export function AzkarAlertBanner({ level, title, detail, dark, onPress, testID = 'azkar-alert-banner' }: Props) {
  const breath = useRef(new Animated.Value(0)).current;
  const [still, setStill] = useState(false);
  useEffect(() => {
    let alive = true;
    (AccessibilityInfo.isReduceMotionEnabled?.() ?? Promise.resolve(false)).then((r) => alive && setStill(r)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (level !== 'urgent' || still) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: BREATH_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0, duration: BREATH_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [level, still, breath]);

  if (level === 'none') return null;
  const bg = dark ? AMBER.darkBg : AMBER.bg;
  const ink = dark ? AMBER.darkInk : AMBER.ink;
  const glow = breath.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.55] });
  const scale = breath.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.15] });

  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={detail ? `${title}، ${detail}` : title} onPress={onPress} style={[styles.wrap, { backgroundColor: bg }]}>
      <View style={styles.mark}>
        {level === 'urgent' ? (
          <>
            <Animated.View style={[styles.glow, { backgroundColor: AMBER.glow, opacity: glow, transform: [{ scale }] }]} />
            <View testID={`${testID}-lamp`} style={[styles.lamp, { backgroundColor: AMBER.lamp }]} />
          </>
        ) : (
          <View testID={`${testID}-bang`} style={[styles.bang, { backgroundColor: AMBER.lamp }]}>
            <Text style={styles.bangText}>!</Text>
          </View>
        )}
      </View>
      <View style={styles.texts}>
        <Text style={[styles.title, { color: ink }]}>{title}</Text>
        {detail ? (
          <Text testID={`${testID}-detail`} style={[styles.detail, { color: ink }]}>
            {detail}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: RADIUS.card, paddingHorizontal: 16, paddingVertical: 12 },
  mark: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 30, height: 30, borderRadius: 15 },
  lamp: { width: 14, height: 14, borderRadius: 7 },
  bang: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  bangText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 15, lineHeight: 20 },
  texts: { flex: 1, gap: 2 },
  title: { fontFamily: FONTS.semibold, fontSize: 14 },
  detail: { fontFamily: FONTS.regular, fontSize: 13 },
});
