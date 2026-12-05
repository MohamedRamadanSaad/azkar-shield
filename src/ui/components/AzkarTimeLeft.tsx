/**
 * Time left for the azkar while the window is running out (the "before"
 * reminder has started): the closing time in words with a live amber clock,
 * breathing like the widget countdown.
 *
 * Two shapes, picked by the room the screen has:
 * - 'pill': two lines in the middle of the azkar header (wide phones);
 * - 'row': one line under the header (narrow phones, large text).
 * The clock ticks on its own timer (see useNowMs): taps and re-renders of the
 * screen never touch it.
 */
import { memo } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import type { Fmt } from '../../i18n/format';
import { FONTS } from '../theme';
import { flashOpacity, useBreath } from '../useBreath';
import { AMBER } from './AzkarAlertBanner';
import { useCountdown } from './LiveCountdown';

/** Narrowest screen (dp, at normal text size) whose azkar header fits the pill
 * (since 5 Dec the header also holds the «إعدادات الأذكار» button, 52 dp more). */
export const TIME_LEFT_HEADER_MIN_WIDTH = 452;

/** Whether the countdown fits in the azkar header (else it gets its own row). */
export const timeLeftInHeader = (screenWidth: number, fontScale: number) => screenWidth >= TIME_LEFT_HEADER_MIN_WIDTH * Math.max(1, fontScale);

interface Props {
  endsAtMs: number;
  /** "حتى المغرب" / "حتى الشروق". */
  label: string;
  clock: () => Date;
  f: Fmt;
  dark: boolean;
  shape?: 'pill' | 'row';
  testID?: string;
}

export const AzkarTimeLeft = memo(function AzkarTimeLeft({ endsAtMs, label, clock, f, dark, shape = 'pill', testID = 'azkar-time-left' }: Props) {
  const left = useCountdown(endsAtMs, clock, f);
  const opacity = flashOpacity(useBreath(true));
  const ink = dark ? AMBER.darkInk : AMBER.ink;
  const row = shape === 'row';
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="timer"
      accessibilityLabel={`${left.phrase} ${label}`}
      style={[row ? styles.row : styles.pill, { backgroundColor: dark ? AMBER.darkBg : AMBER.bg }]}
    >
      <Animated.Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[row ? styles.rowLabel : styles.label, { color: ink }]}>
        {label}
      </Animated.Text>
      <Animated.Text testID={`${testID}-clock`} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[row ? styles.rowClock : styles.clock, { color: dark ? AMBER.lamp : AMBER.ink, opacity }]}>
        {left.clock}
      </Animated.Text>
    </View>
  );
});

const styles = StyleSheet.create({
  pill: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 14, maxWidth: '100%' },
  label: { fontFamily: FONTS.medium, fontSize: 11, lineHeight: 15 },
  clock: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 20, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 4, borderRadius: 999 },
  rowLabel: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 18, flexShrink: 1 },
  rowClock: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 20, fontVariant: ['tabular-nums'] },
});
