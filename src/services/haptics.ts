/** A light confirmation tap; silently skipped where haptics are unavailable. */
import * as Haptics from 'expo-haptics';

export function zikrDoneHaptic(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
