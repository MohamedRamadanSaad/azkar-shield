/**
 * «إظهار شاشة الأذان» is on, but Android does not let the app show it over the lock screen
 * (Android 14+ asks the user for «full-screen notifications»). Mohamed (15 Dec): the adhan
 * screen only came up when he tapped the notification. A card on the home page says so, and
 * one tap opens the system page; coming back re-checks.
 */
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { prayerVibration } from '../../../modules/prayer-vibration';
import { useApp } from '../../state/AppState';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

type Probe = Pick<typeof prayerVibration, 'canFullScreen' | 'openFullScreenSettings'>;

export function FullScreenWarning({ probe = prayerVibration, testID = 'full-screen-warning' }: { probe?: Probe; testID?: string }) {
  const { settings } = useApp();
  const { t } = useUi();
  const [ok, setOk] = useState(() => probe.canFullScreen());
  useEffect(() => {
    // Some tests mock AppState without a subscription; the screen still works without one.
    const sub = AppState.addEventListener?.('change', (st) => st === 'active' && setOk(probe.canFullScreen()));
    return () => sub?.remove();
  }, [probe]);
  if (!settings.adhanScreen || ok) return null;
  return (
    <View style={styles.warn} testID={testID}>
      <Text style={styles.title}>{t.settings.adhanScreenShow}</Text>
      <Text style={styles.text}>{t.settings.adhanScreenAllow}</Text>
      <Pressable testID={`${testID}-allow`} accessibilityRole="button" onPress={() => probe.openFullScreenSettings()} style={styles.btn}>
        <Text style={styles.btnText}>{t.settings.adhanScreenAllowButton}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  warn: { backgroundColor: '#FFF4E0', borderColor: '#E7B65C', borderWidth: 1, borderRadius: 16, padding: 14, gap: 6, marginBottom: 6 },
  title: { fontFamily: FONTS.bold, fontSize: 15, color: '#7A4B00' },
  text: { fontFamily: FONTS.regular, fontSize: 13, color: '#7A4B00', lineHeight: 21 },
  btn: { minHeight: MIN_TOUCH, borderRadius: 12, backgroundColor: '#B9801A', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  btnText: { fontFamily: FONTS.semibold, fontSize: 14, color: '#FFFFFF' },
});
