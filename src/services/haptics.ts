/**
 * The app's own vibrations, strong (Mohamed, 13 Dec): on Android through the native helper at full
 * strength (Buzz.kt); elsewhere the system haptics. Silently skipped where there is no vibrator.
 */
import * as Haptics from 'expo-haptics';
import { prayerVibration } from '../../modules/prayer-vibration';

/** tap: a tasbih count; light: a dhikr count (soft); done: a dhikr completed (one firm pulse). */
export type BuzzKind = 'tap' | 'light' | 'done' | 'interval' | 'round';

export function buzz(kind: BuzzKind): void {
  if (prayerVibration.buzz(kind)) return;
  const fallback =
    kind === 'light'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : kind === 'tap'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)
      : Haptics.notificationAsync(kind === 'interval' ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success);
  fallback.catch(() => undefined);
}

export function zikrDoneHaptic(): void {
  buzz('done');
}

export function zikrCountHaptic(): void {
  buzz('light');
}
