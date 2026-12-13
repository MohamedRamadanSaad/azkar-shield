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
  scheduleAlarms(json: string): void;
  playSound(json: string): void;
  stopSound(): void;
  playingAlarm(): string | null;
  pickRingtone(current: string | null): Promise<{ uri: string; title: string } | null>;
  dismissNudges(until: number): void;
  crashReport(): string | null;
  clearCrash(): void;
  batteryUnrestricted(): boolean;
  openSystemPage(page: 'notifications' | 'channel' | 'battery' | 'app', channel: string | null): boolean;
  deviceMaker(): string;
  openAutostart(): boolean;
  openBatteryList(): boolean;
  stoppedAt(): number;
  ackStopped(at: number): void;
  startUpdate(): Promise<boolean>;
  buzz(kind: string): void;
  buildNumber(): number;
}

const native = requireOptionalNativeModule<Native>('PrayerVibration');

/** One sound the app plays itself at a moment (AlarmSound.kt). */
export interface AlarmItem {
  readonly id: string;
  /** Epoch milliseconds. */
  readonly at: number;
  /** "raw": a sound shipped in res/raw, by name; "uri": a ringtone or a file of the phone. */
  readonly kind: 'raw' | 'uri';
  readonly source: string;
  /** Stop after this many seconds; 0 plays it whole. */
  readonly seconds: number;
  readonly title: string;
  readonly body: string;
  /** An adhan: the app opens the adhan screen for this prayer while it plays. */
  readonly open?: 'adhan';
  readonly prayer?: string;
}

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
  /** Arms the pre-prayer alarms and custom adhan playbacks (replacing the previous ones). */
  scheduleAlarms(items: readonly AlarmItem[]): void {
    native?.scheduleAlarms(JSON.stringify(items));
  },
  /** Plays one sound now, as the alarm would (a preview); `stopSound` ends it. */
  playSound(item: Omit<AlarmItem, 'id' | 'at'>): void {
    native?.playSound(JSON.stringify({ ...item, id: 'preview', at: 0 }));
  },
  stopSound(): void {
    try {
      native?.stopSound();
    } catch {
      // nothing playing
    }
  },
  /** The alarm item playing now (an adhan, a pre-alarm, a preview), or null. */
  playingAlarm(): Record<string, unknown> | null {
    try {
      const json = native?.playingAlarm?.();
      return json ? (JSON.parse(json) as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  },
  /** The phone's ringtone picker; null when there is none or the user backed out. */
  async pickRingtone(current: string | null = null): Promise<{ uri: string; title: string } | null> {
    try {
      return (await native?.pickRingtone(current)) ?? null;
    } catch {
      return null;
    }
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
  /** The phone's maker, lower case («xiaomi», «samsung»…); '' when unknown. */
  deviceMaker(): string {
    try {
      return native?.deviceMaker() ?? '';
    } catch {
      return '';
    }
  },
  /** Opens the maker's «auto start» page; false when this phone has none the app knows. */
  openAutostart(): boolean {
    try {
      return native?.openAutostart() ?? false;
    } catch {
      return false;
    }
  },
  /** Opens the list of apps and their battery optimisation (or the app's page). */
  openBatteryList(): boolean {
    try {
      return native?.openBatteryList() ?? false;
    } catch {
      return false;
    }
  },
  /** When the app was force-stopped (which clears its alarms) since last acknowledged; 0 when not. */
  stoppedAt(): number {
    try {
      return native?.stoppedAt() ?? 0;
    } catch {
      return 0;
    }
  },
  ackStopped(at: number): void {
    try {
      native?.ackStopped(at);
    } catch {
      // nothing to keep
    }
  },
  /** A strong vibration (Buzz.kt); false where there is no native module, so the caller falls back. */
  buzz(kind: 'tap' | 'light' | 'done' | 'interval' | 'round'): boolean {
    try {
      if (!native) return false;
      native.buzz(kind);
      return true;
    } catch {
      return false;
    }
  },
  /** This install's versionCode; null where there is no native module (iOS, tests, web). */
  buildNumber(): number | null {
    try {
      const n = native?.buildNumber();
      return typeof n === 'number' && n > 0 ? n : null;
    } catch {
      return null;
    }
  },
  /** Play's full-screen update; false when Play has no newer version for this install. */
  async startUpdate(): Promise<boolean> {
    try {
      return (await native?.startUpdate()) ?? false;
    } catch {
      return false;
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
