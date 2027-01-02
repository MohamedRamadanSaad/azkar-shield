/**
 * The iPhone's part is small (ios/PrayerVibrationModule.swift): sounds inside the app, PDF pages, and AlarmKit.
 * Android's native helper: vibrates at prayer times when the ringer is
 * muted (notification vibration is off in that mode), and gives the vibrating
 * azkar reminder (a light tap every second until the azkar are opened). Absent
 * in tests, where every call is a no-op.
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
  scheduleAdhanScreens(json: string): void;
  scheduleSilence?(froms: number[], tos: number[]): void;
  canSilence?(): boolean;
  openSilenceSettings?(): boolean;
  setGuard?(json: string): void;
  guardUntil?(): number;
  lastAdhan?(): string | null;
  serviceRunning?(): boolean;
  canFullScreen(): boolean;
  testAdhanScreen?(json: string): void;
  openFullScreenSettings(): boolean;
  adhanScreenShown(shown: boolean): boolean;
  pickRingtone(current: string | null): Promise<{ uri: string; title: string } | null>;
  dismissNudges(until: number): void;
  activeNudge?(): number;
  setNudgeTexts?(json: string): void;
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
  keepScreenOn(on: boolean): boolean;
  darkBars?(): boolean;
  availableUpdate(): Promise<number>;
  buzz(kind: string): void;
  buildNumber(): number;
  pdfCount?(path: string): Promise<number>;
  pdfPage?(path: string, page: number, width: number, out: string): Promise<boolean>;
  showCup?(json: string): boolean;
  dismissCup?(id: string): void;
  /** iPhone only. */
  makeClip?(uri: string, whole: boolean): Promise<string | null>;
  alarmsState?(): string;
  askAlarms?(): Promise<boolean>;
  setAlarms?(json: string): Promise<number>;
}

/** A winner's notification as CupNotice.kt draws it. */
export interface CupNote {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  /** «المركز الأول», under the cup; `number`: what stands in it. */
  readonly place: string;
  readonly number: string;
  readonly link: string;
  readonly channel: string;
  readonly channelName: string;
  readonly cup: Readonly<Record<string, string>>;
  readonly metal: { readonly light: string; readonly main: string; readonly deep: string; readonly ink: string };
}

const native = requireOptionalNativeModule<Native>('PrayerVibration');

/** An alert as the guard keeps it (AdhanGuard.kt). */
export interface GuardItem {
  readonly id: string;
  /** Epoch milliseconds. */
  readonly at: number;
  /** The schedule holds it too: the guard only watches that it came. */
  readonly kept: boolean;
  /** The notification channel; '' for a sound with no notification of its own. */
  readonly channel: string;
  readonly title: string;
  readonly body: string;
  /** What a tap opens; '' for the app. */
  readonly link: string;
  readonly buzz: boolean;
  readonly sound?: AlarmItem;
  readonly screen?: AdhanScreenItem;
  /** «العصر، ٣:١٢ م», of a prayer. */
  readonly line?: string;
}
export interface AdhanGuardList {
  readonly items: readonly GuardItem[];
  /** «خدمة الأذان» is on. */
  readonly service: boolean;
  /** Its name, in the app's language. */
  readonly title: string;
  /** The next prayer is said once, midway between two prayers. */
  readonly note: boolean;
  /** What that is put together from: «الصلاة القادمة: {name}», «عند {time}»; and its name in the phone's settings. */
  readonly words: { readonly next: string; readonly at: string; readonly channel: string };
  readonly prayers: readonly { readonly at: number; readonly name: string; readonly clock: string }[];
}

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
  readonly open?: 'adhan' | 'azkar';
  readonly prayer?: string;
  /** The iqama: on a silent phone it vibrates strongly instead of sounding. */
  readonly quiet?: 'buzz';
  /** A sound of res/raw to play when the source cannot be (a clip whose file is gone). */
  readonly fallback?: string;
  /** As quiet as a notification: its volume, and silent with the phone. */
  readonly soft?: true;
  /** The word on the button that stops it. */
  readonly stop?: string;
}

/** One adhan at which the adhan screen comes up by itself. */
export interface AdhanScreenItem {
  readonly at: number;
  readonly prayer: string;
  readonly title: string;
  readonly body: string;
  /** The name of its notification channel in the app's language. */
  readonly channel: string;
}

/** What AdhanGuard.kt notes at each prayer's alert: the channel and its sound, and how the phone was then. */
export interface LastAdhan {
  readonly line: string;
  readonly at: number;
  readonly seen: number;
  /** Given by the guard, the phone's own schedule having missed it. */
  readonly given: boolean;
  readonly channel: string;
  readonly sound?: string;
  readonly importance?: number;
  /** AudioManager: 0 silent, 1 vibrating, 2 ringing. */
  readonly ringer: number;
  /** NotificationManager: 1 is «عدم الإزعاج» off. */
  readonly quiet: number;
  readonly volume: number;
  readonly most: number;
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
  /** The words of the vibrating reminder's own notification, in the app's language (20 Dec). */
  nudgeTexts(texts: { readonly title: string; readonly body: string; readonly stop: string }): void {
    try {
      native?.setNudgeTexts?.(JSON.stringify(texts));
    } catch {
      // An older native module: its Arabic words stay.
    }
  },

  /** False where this build or this phone cannot draw it: a plain notification goes instead. */
  showCup(x: CupNote): boolean {
    try {
      return native?.showCup?.(JSON.stringify(x)) ?? false;
    } catch {
      return false;
    }
  },
  dismissCup(id: string): void {
    try {
      native?.dismissCup?.(id);
    } catch {
      // not available on this build
    }
  },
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
  /** «إظهار شاشة الأذان»: the moments the adhan screen comes up by itself ([] when the setting is off). */
  scheduleAdhanScreens(items: readonly AdhanScreenItem[]): void {
    try {
      native?.scheduleAdhanScreens?.(JSON.stringify(items));
    } catch {
      // not available on this build
    }
  },
  /** The coming two months of alerts, written at once, and «خدمة الأذان» on or off (AdhanGuard.kt). */
  setGuard(guard: AdhanGuardList): void {
    try {
      native?.setGuard?.(JSON.stringify(guard));
    } catch {
      // not available on this build
    }
  },
  /** The last moment the phone holds an adhan for (epoch ms); 0 when it holds none, or on an older build. */
  guardUntil(): number {
    try {
      return native?.guardUntil?.() ?? 0;
    } catch {
      return 0;
    }
  },
  /** How the last adhan came on this phone; null before the first, or on an older build. */
  lastAdhan(): LastAdhan | null {
    try {
      const json = native?.lastAdhan?.();
      return json ? (JSON.parse(json) as LastAdhan) : null;
    } catch {
      return null;
    }
  },
  /** Whether «خدمة الأذان» is awake now. */
  serviceRunning(): boolean {
    try {
      return native?.serviceRunning?.() ?? false;
    } catch {
      return false;
    }
  },
  /** «صامت وقت الصلاة»: when the phone is silent (epoch ms); [] when it is off, and the phone is given back at once. */
  scheduleSilence(windows: readonly { from: number; to: number }[]): void {
    try {
      native?.scheduleSilence?.(
        windows.map((w) => w.from),
        windows.map((w) => w.to),
      );
    } catch {
      // not available on this build
    }
  },
  /** Whether the user let the app silence the phone («عدم الإزعاج»). */
  canSilence(): boolean {
    try {
      return native?.canSilence?.() ?? true;
    } catch {
      return true;
    }
  },
  openSilenceSettings(): boolean {
    try {
      return native?.openSilenceSettings?.() ?? false;
    } catch {
      return false;
    }
  },
  /** «جرّب الأذان الآن» with the setting on: the adhan screen's alarm, once, a few seconds from now. */
  testAdhanScreen(item: AdhanScreenItem): void {
    try {
      native?.testAdhanScreen?.(JSON.stringify(item));
    } catch {
      // not available on this build
    }
  },
  /** Android 14+: whether the user lets the app open a screen over the lock screen. */
  canFullScreen(): boolean {
    try {
      return native?.canFullScreen?.() ?? true;
    } catch {
      return true;
    }
  },
  openFullScreenSettings(): boolean {
    try {
      return native?.openFullScreenSettings?.() ?? false;
    } catch {
      return false;
    }
  },
  /** The adhan screen is up (over the lock screen, its notification removed) or closed. */
  adhanScreenShown(shown: boolean): void {
    try {
      native?.adhanScreenShown?.(shown);
    } catch {
      // not available on this build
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
  /**
   * iPhone: the sound at `uri` as a notification can play it (30 seconds at most), by its name; null when it cannot be
   * read, or with `whole` when it is longer.
   */
  async makeClip(uri: string, whole: boolean): Promise<string | null> {
    return (await native?.makeClip?.(uri, whole).catch(() => null)) ?? null;
  },
  /** iPhone: whether the app may set real alarms. 'none' before iOS 26 and on Android. */
  alarmsState(): 'none' | 'ask' | 'on' | 'off' {
    try {
      return (native?.alarmsState?.() as 'ask' | 'on' | 'off' | undefined) ?? 'none';
    } catch {
      return 'none';
    }
  },
  async askAlarms(): Promise<boolean> {
    return (await native?.askAlarms?.().catch(() => false)) ?? false;
  },
  /** iPhone: these alarms and no others. The moment they reach (epoch ms); 0 when none could be set. */
  async setAlarms(items: readonly { id: string; at: number; title: string; stop: string; sound: string }[]): Promise<number> {
    return (await native?.setAlarms?.(JSON.stringify(items)).catch(() => 0)) ?? 0;
  },
  /** The azkar were opened: stop vibrating, and drop every reminder ending by `until`. */
  dismissNudges(until: number): void {
    native?.dismissNudges(until);
  },
  /**
   * The end (epoch ms) of the session whose vibrating reminder is under way now, or 0 when none is
   * (not started, over, or its azkar opened). While it runs the app opens on that session's azkar
   * (Mohamed, 20 Dec).
   */
  activeNudge(): number {
    try {
      return native?.activeNudge?.() ?? 0;
    } catch {
      return 0;
    }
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
  /** How many pages a PDF file on the phone has; 0 where it cannot be read. */
  async pdfCount(path: string): Promise<number> {
    return (await native?.pdfCount?.(path).catch(() => 0)) ?? 0;
  },
  /** Draws one page of it into a picture; false where it cannot. */
  async pdfPage(path: string, page: number, width: number, out: string): Promise<boolean> {
    return (await native?.pdfPage?.(path, page, width, out).catch(() => false)) ?? false;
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
  /** Keeps the screen awake (the adhan screen while the adhan sounds); off again with false. */
  keepScreenOn(on: boolean): void {
    try {
      native?.keepScreenOn(on);
    } catch {
      // No native module (tests, web): nothing to keep awake.
    }
  },
  /** The dark of the page on top goes under the phone's own bars too, and their icons are not seen in it. It goes with the page. */
  darkBars(): void {
    try {
      native?.darkBars?.();
    } catch {
      // An older native part, tests or the web: the bars stay as they are.
    }
  },
  /** The versionCode Play offers this install; 0 when none (or not from Play, or no native module). */
  async availableUpdate(): Promise<number> {
    try {
      const n = await native?.availableUpdate();
      return typeof n === 'number' && n > 0 ? n : 0;
    } catch {
      return 0;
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
