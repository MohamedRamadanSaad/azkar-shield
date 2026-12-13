/**
 * The app's own vibrations, strong (Mohamed, 13 Dec): on Android through the native helper at full
 * strength (Buzz.kt); elsewhere the system haptics. Silently skipped where there is no vibrator.
 */
import * as Haptics from 'expo-haptics';
import { prayerVibration } from '../../modules/prayer-vibration';

export type BuzzKind = 'tap' | 'done' | 'interval' | 'round';

export function buzz(kind: BuzzKind): void {
  if (prayerVibration.buzz(kind)) return;
  const fallback =
    kind === 'tap'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)
      : Haptics.notificationAsync(kind === 'interval' ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success);
  fallback.catch(() => undefined);
}

export function zikrDoneHaptic(): void {
  buzz('done');
}
