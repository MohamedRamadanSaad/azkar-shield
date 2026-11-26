/**
 * Warning shown while Android does not let the app alert at the exact minute
 * ("Alarms & reminders" is off, the default for new installs on Android 14+).
 * Without it the adhan can arrive minutes late. One tap opens the system page;
 * coming back re-checks, and a grant re-plans the alerts as exact alarms.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../../state/AppState';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

export interface ExactAlarmControl {
  check: () => Promise<boolean>;
  request: () => Promise<boolean>;
}

export function ExactAlarmWarning({ control, testID = 'exact-alarm-warning' }: { control?: ExactAlarmControl; testID?: string }) {
  const { updateSettings } = useApp();
  const { t } = useUi();
  const [ok, setOk] = useState(true);
  // Re-planning changes settings; keep it out of the effect's dependencies so
  // that does not trigger another check.
  const replan = useRef(() => updateSettings((s) => ({ ...s })));
  replan.current = () => updateSettings((s) => ({ ...s }));

  const recheck = useCallback(() => {
    let alive = true;
    control
      ?.check()
      .then((granted) => {
        if (!alive) return;
        setOk((was) => {
          // Granted while the app was away: re-plan so alerts become exact.
          if (granted && !was) replan.current();
          return granted;
        });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [control]);

  useEffect(() => {
    let cancel = recheck();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      cancel();
      cancel = recheck();
    });
    return () => {
      cancel();
      sub.remove();
    };
  }, [recheck]);

  const allow = async () => {
    if (!control) return;
    const granted = await control.request();
    setOk(granted);
    if (granted) replan.current();
  };

  if (ok || !control) return null;
  return (
    <View style={styles.warn} testID={testID}>
      <Text style={styles.warnTitle}>{t.settings.exactTitle}</Text>
      <Text style={styles.warnText}>{t.settings.exactText}</Text>
      <Pressable testID={`${testID}-allow`} accessibilityRole="button" onPress={allow} style={styles.warnBtn}>
        <Text style={styles.warnBtnText}>{t.settings.exactAllow}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  warn: { backgroundColor: '#FFF4E0', borderColor: '#E7B65C', borderWidth: 1, borderRadius: 16, padding: 14, gap: 6, marginBottom: 6 },
  warnTitle: { fontFamily: FONTS.bold, fontSize: 15, color: '#7A4B00' },
  warnText: { fontFamily: FONTS.regular, fontSize: 13, color: '#7A4B00', lineHeight: 21 },
  warnBtn: { minHeight: MIN_TOUCH, borderRadius: 12, backgroundColor: '#B9801A', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  warnBtnText: { fontFamily: FONTS.semibold, fontSize: 14, color: '#FFFFFF' },
});
