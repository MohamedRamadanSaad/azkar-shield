/**
 * Android-only native helper: vibrates at prayer times when the ringer is
 * muted (notification vibration is off in that mode), and gives the vibrating
 * azkar reminder (a light tap every second until the azkar are opened). Absent
 * on iOS and in tests, where every call is a no-op.
 */
import { requireOptionalNativeModule } from 'expo';

interface Native {
  schedule(times: number[]): void;
  cancel(): void;
  isMuted(): boolean;
  scheduleNudges(ats: number[], untils: number[]): void;
  dismissNudges(until: number): void;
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
  /** Arms the vibrating azkar reminders (replacing the previous ones). */
  scheduleNudges(nudges: readonly { at: number; until: number }[]): void {
    native?.scheduleNudges(
      nudges.map((n) => n.at),
      nudges.map((n) => n.until),
    );
  },
  /** The azkar were opened: stop vibrating, and drop every reminder ending by `until`. */
  dismissNudges(until: number): void {
    native?.dismissNudges(until);
  },
};
