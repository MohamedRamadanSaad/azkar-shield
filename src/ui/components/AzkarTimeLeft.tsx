/**
 * Time left for the azkar, shown in the middle of the azkar header while the
 * window is running out (the "before" reminder has started): the closing time
 * in small words over a live amber clock, breathing like the widget countdown.
 */
import { Animated, StyleSheet, View } from 'react-native';
import type { Fmt } from '../../i18n/format';
import { FONTS } from '../theme';
import { flashOpacity, useBreath } from '../useBreath';
import { AMBER } from './AzkarAlertBanner';
import { useCountdown } from './LiveCountdown';

interface Props {
  endsAtMs: number;
  /** "حتى المغرب" / "حتى الشروق". */
  label: string;
  clock: () => Date;
  f: Fmt;
  dark: boolean;
  testID?: string;
}

export function AzkarTimeLeft({ endsAtMs, label, clock, f, dark, testID = 'azkar-time-left' }: Props) {
  const left = useCountdown(endsAtMs, clock, f);
  const opacity = flashOpacity(useBreath(true));
  const ink = dark ? AMBER.darkInk : AMBER.ink;
  return (
    <View testID={testID} accessible accessibilityRole="timer" accessibilityLabel={`${left.phrase} ${label}`} style={[styles.pill, { backgroundColor: dark ? AMBER.darkBg : AMBER.bg }]}>
      <Animated.Text numberOfLines={1} style={[styles.label, { color: ink }]}>
        {label}
      </Animated.Text>
      <Animated.Text testID={`${testID}-clock`} numberOfLines={1} adjustsFontSizeToFit style={[styles.clock, { color: AMBER.lamp, opacity }]}>
        {left.clock}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 14, maxWidth: '100%' },
  label: { fontFamily: FONTS.regular, fontSize: 10, lineHeight: 14 },
  clock: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 20, fontVariant: ['tabular-nums'] },
});
