/**
 * Shown on the home page when the phone force-stopped the app and an adhan fell in that time
 * (Mohamed, 8 Dec). A force stop clears every alarm of the app until it is opened again; the
 * plan is rebuilt on opening, and this says what happened and how to stop it happening again.
 */
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { prayerVibration } from '../../../modules/prayer-vibration';
import { planNotifications } from '../../domain/notificationPlan';
import { useApp } from '../../state/AppState';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';
import { KeepAliveTips, type KeepAliveDeps } from './KeepAliveTips';

export interface StopProbe {
  /** When the app was force-stopped since last acknowledged (epoch ms), or 0. */
  readonly stoppedAt: () => number;
  readonly ack: (at: number) => void;
  readonly keep?: KeepAliveDeps;
}

const NATIVE: StopProbe = {
  stoppedAt: () => prayerVibration.stoppedAt(),
  ack: (at) => prayerVibration.ackStopped(at),
};

/** Whether an adhan or prayer notification was due between the stop and now. */
export function adhanMissed(stoppedAt: number, now: Date, settings: Parameters<typeof planNotifications>[1]): boolean {
  if (!stoppedAt || stoppedAt >= now.getTime()) return false;
  const days = Math.min(10, Math.ceil((now.getTime() - stoppedAt) / 86_400_000) + 1);
  return planNotifications(new Date(stoppedAt), settings, days).some((p) => (p.kind === 'adhan' || p.kind === 'notify') && p.at.getTime() > stoppedAt && p.at.getTime() <= now.getTime());
}

export function StoppedWarning({ probe = NATIVE, onFix }: { probe?: StopProbe; onFix?: () => void }) {
  const { settings, now } = useApp();
  const { t, tokens: c } = useUi();
  const k = t.settings.adhanCheck.keep;
  const [at, setAt] = useState(0);
  useEffect(() => {
    const stopped = probe.stoppedAt();
    if (!stopped) return;
    if (adhanMissed(stopped, now, settings)) setAt(stopped);
    else probe.ack(stopped);
    // Only on opening: later re-renders keep what was found.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!at || now.getTime() < at) return null;
  const done = () => {
    probe.ack(at);
    setAt(0);
  };
  return (
    <View testID="home-stopped" style={[styles.card, { backgroundColor: c.card, borderColor: '#E5484D' }]}>
      <Text style={[styles.title, { color: '#E5484D' }]}>{k.stoppedTitle}</Text>
      <Text style={[styles.body, { color: c.ink }]}>{k.stoppedBody}</Text>
      <KeepAliveTips deps={probe.keep} withTitle={false} testID="home-stopped-keep" />
      <View style={styles.row}>
        {onFix ? (
          <Pressable
            testID="home-stopped-fix"
            accessibilityRole="button"
            onPress={() => {
              done();
              onFix();
            }}
            style={[styles.primary, { backgroundColor: c.accent }]}
          >
            <Text style={[styles.primaryText, { color: c.onAccent }]}>{k.fixNow}</Text>
          </Pressable>
        ) : null}
        <Pressable testID="home-stopped-ok" accessibilityRole="button" onPress={done} style={[styles.secondary, { borderColor: c.line }]}>
          <Text style={[styles.secondaryText, { color: c.ink }]}>{k.gotIt}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1.5, padding: 14, gap: 10, marginBottom: 14 },
  title: { fontFamily: FONTS.bold, fontSize: 16 },
  body: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 22, writingDirection: 'auto' },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  primary: { minHeight: MIN_TOUCH, paddingHorizontal: 18, borderRadius: 14, justifyContent: 'center' },
  primaryText: { fontFamily: FONTS.bold, fontSize: 14.5 },
  secondary: { minHeight: MIN_TOUCH, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1.5, justifyContent: 'center' },
  secondaryText: { fontFamily: FONTS.semibold, fontSize: 14.5 },
});
