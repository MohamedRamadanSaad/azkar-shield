/**
 * Android-only native helper: vibrates at prayer times when the ringer is
 * muted (notification vibration is off in that mode). Absent on iOS and in
 * tests, where every call is a no-op.
 */
import { requireOptionalNativeModule } from 'expo';

interface Native {
  schedule(times: number[]): void;
  cancel(): void;
  isMuted(): boolean;
}

const native = requireOptionalNativeModule<Native>('PrayerVibration');

export const prayerVibration = {
  available: native !== null,
  schedule(times: number[]): void {
    native?.schedule(times);
  },
  cancel(): void {
    native?.cancel();
  },
};
