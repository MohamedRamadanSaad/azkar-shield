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
  crashReport(): string | null;
  clearCrash(): void;
  batteryUnrestricted(): boolean;
  openSystemPage(page: 'notifications' | 'channel' | 'battery' | 'app', channel: string | null): boolean;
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
  /** False when Android's battery saver may hold the app back (alarms can then come late or not at all). */
  batteryUnrestricted(): boolean {
    try {
      return native?.batteryUnrestricted() ?? true;
    } catch {
      return true;
    }
  },
  /** Opens a system settings page for this app: its notifications, one channel, or its battery page. */
  openSystemPage(page: 'notifications' | 'channel' | 'battery' | 'app', channel: string | null = null): boolean {
    try {
      return native?.openSystemPage(page, channel) ?? false;
    } catch {
      return false;
    }
  },
  /** Why the app closed by itself last time (not offered yet), or null. */
  crashReport(): string | null {
    try {
      return native?.crashReport() ?? null;
    } catch {
      return null;
    }
  },
  /** The crash report was offered: do not offer it again. */
  clearCrash(): void {
    try {
      native?.clearCrash();
    } catch {
      // nothing to clear
    }
  },
};
