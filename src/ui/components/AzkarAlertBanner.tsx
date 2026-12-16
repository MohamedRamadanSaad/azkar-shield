/**
 * In-app counterpart of the widget's azkar alert (see domain/azkarTime):
 *   due    → an amber "!" with "not read yet";
 *   urgent → a softly breathing amber lamp and a live countdown to the end of
 *            the azkar time. The breathing is slow and low-contrast so it
 *            draws the eye without being harsh, and it stops under reduced motion.
 */
import { useUi } from '../useUi';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import type { AzkarAlertLevel } from '../../domain/azkarTime';
import { FONTS, RADIUS } from '../theme';
import { Icon } from './Icon';
import { flashOpacity, useBreath } from '../useBreath';

/** Dark on the amber lamp, as for the «!» (white on amber is too faint). */
const GO_INK = '#2B1D00';

export const AMBER = { lamp: '#F2994A', glow: '#F2994A', bg: '#FFF1E3', ink: '#7A3D07', darkBg: '#3A2614', darkInk: '#FFD3A8' } as const;

type Props = {
  level: AzkarAlertLevel;
  title: string;
  /** Countdown text, e.g. "باقي ١٨ دقيقة حتى المغرب" (urgent only). */
  detail?: string;
  dark: boolean;
  onPress: () => void;
  testID?: string;
  /** The button's word, when not «اقرأها الآن» (the «طالب العلم» banner: «أكمله»). */
  action?: string;
};

export function AzkarAlertBanner({ level, title, detail, dark, onPress, action, testID = 'azkar-alert-banner' }: Props) {
  const { t, rtl } = useUi();
  const comma = t.common.comma;
  const breath = useBreath(level === 'urgent');
  // The «!» blinks softly too (Mohamed, 16 Dec: «عاوزها تقيد وتطفي»); still under reduced motion.
  const blink = useBreath(level === 'due');

  if (level === 'none') return null;
  const bg = dark ? AMBER.darkBg : AMBER.bg;
  const ink = dark ? AMBER.darkInk : AMBER.ink;
  const glow = breath.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.55] });
  const scale = breath.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.15] });

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}${comma}${detail}` : title}
      accessibilityHint={action ?? t.azkar.readNow}
      onPress={onPress}
      style={({ pressed }) => [styles.wrap, { backgroundColor: bg, borderColor: AMBER.lamp, opacity: pressed ? 0.8 : 1 }]}
    >
      <View style={styles.mark}>
        {level === 'urgent' ? (
          <>
            <Animated.View style={[styles.glow, { backgroundColor: AMBER.glow, opacity: glow, transform: [{ scale }] }]} />
            <View testID={`${testID}-lamp`} style={[styles.lamp, { backgroundColor: AMBER.lamp }]} />
          </>
        ) : (
          <>
            <Animated.View style={[styles.glow, { backgroundColor: AMBER.glow, opacity: blink.interpolate({ inputRange: [0, 1], outputRange: [0, 0.45] }), transform: [{ scale: blink.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.25] }) }] }]} />
            <Animated.View testID={`${testID}-bang`} style={[styles.bang, { backgroundColor: AMBER.lamp, opacity: blink.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] }) }]}>
              <Text style={styles.bangText}>!</Text>
            </Animated.View>
          </>
        )}
      </View>
      <View style={styles.texts}>
        <Text style={[styles.title, { color: ink }]}>{title}</Text>
        {detail ? (
          <Animated.Text testID={`${testID}-detail`} style={[styles.detail, { color: ink, opacity: level === 'urgent' ? flashOpacity(breath) : 1 }]}>
            {detail}
          </Animated.Text>
        ) : null}
      </View>
      {/* A clear button, so the banner does not read as a mere flag (Mohamed, 12 Dec). */}
      <View testID={`${testID}-go`} style={[styles.go, { backgroundColor: AMBER.lamp }]}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.goText}>{action ?? t.azkar.readNow}</Text>
        <Icon name={rtl ? 'chevronLeft' : 'chevronRight'} size={14} color={GO_INK} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: RADIUS.card, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 12 },
  go: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 12, minHeight: 34, maxWidth: '45%' },
  goText: { color: GO_INK, fontFamily: FONTS.bold, fontSize: 13 },
  mark: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 30, height: 30, borderRadius: 15 },
  lamp: { width: 14, height: 14, borderRadius: 7 },
  bang: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  // Dark on the amber lamp: white on amber is too faint to read (2.2:1).
  bangText: { color: '#2B1D00', fontFamily: FONTS.bold, fontSize: 15, lineHeight: 20 },
  texts: { flex: 1, gap: 2 },
  title: { fontFamily: FONTS.semibold, fontSize: 14 },
  detail: { fontFamily: FONTS.regular, fontSize: 13 },
});
