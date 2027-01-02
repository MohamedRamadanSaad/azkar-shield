/**
 * Turns the pure notification plan into OS notifications.
 * Android: one channel per adhan sound (channel sounds cannot change after
 * creation), plus "prayer" (default sound) and "azkar" reminders.
 * Each sound channel exists twice, with and without vibration, because a
 * channel's vibration cannot change after creation either.
 * iOS: the custom sound must be at most 30 seconds, so a 30 s clip is used.
 *
 * Notification vibration is easy to miss (muted ringer, weak or switched off on some phones, fixed
 * once a channel exists), so on Android the notifications never vibrate: the moments that should
 * are handed to a small native helper that vibrates strongly, like an alarm (modules/prayer-vibration,
 * Buzz.ALERT; Mohamed 13 Dec).
 * The same helper gives the optional vibrating azkar reminder: a light tap every
 * second from the reminder until the azkar are opened or their time ends.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { ANDROID_SOUND_FILES, androidSoundFile, iosSoundFile, soundBase } from '../data/muezzins';
import { muezzinOf } from '../domain/adhanSound';
import { adhanScreenItems, alarmItems, appPlays, byApp, nudgesAt, planNotifications, reminderSound, type AlarmPlan, type Nudge, type PlannedNotification } from '../domain/notificationPlan';
import { SUNNAH_HADITH, type SunnahKey } from '../domain/sunnah';
import { LETTER_ALERT } from '../domain/letters';
import { silentWindows, type SilentWindow } from '../domain/silence';
import type { PrayerId, SessionKind, Settings } from '../domain/types';
import { adhanPrayerOf } from '../domain/adhanScreen';
import { iphoneNative, iphoneRequests, type IphoneNative } from './iphoneAlerts';
import { IPHONE } from '../phone';
import { prayerVibration, type AdhanGuardList, type AdhanScreenItem } from '../../modules/prayer-vibration';
import { computeDayTimes, addDays } from '../domain/prayerTimes';
import { fmt, type Fmt } from '../i18n/format';
import { STRINGS } from '../i18n/strings';

const PRAYER_IDS: readonly PrayerId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export const CHANNELS = {
  prayer: 'prayer',
  /** Azkar reminders, with and without vibration (channel settings are fixed once created). */
  azkar: 'azkar_v2',
  azkarStill: 'azkar_still',
  /** An azkar reminder whose sound the app plays itself (a suggested sound). */
  azkarQuiet: 'azkar_quiet',
  /** Sunrise as a vibration only: the notification is silent and still, the helper vibrates. */
  vibrateOnly: 'sunrise_quiet',
  /** The adhan, whose sound the app plays itself (notificationPlan appPlays): the notification stays quiet. */
  adhanQuiet: 'adhan_quiet',
  adhanQuietStill: 'adhan_quiet_still',
  /** «طالب العلم»: a quiet reminder, no sound and no vibration (islamic-reviewer: it may come during a prayer). */
  // A new id: a channel's importance can never change once made (talib_quiet was DEFAULT, so the
  // lesson only sat as an icon in the status bar; Mohamed, 16 Dec, from the test tools).
  talib: 'talib_v2',
  /** The regular sunnah after the adhan: quiet like «طالب العلم», it may come during the prayer. */
  rawatib: 'rawatib',
} as const;

/** Suffix of the sound channels that do not vibrate. */
export const STILL = '_still';
export const VIBRATION_PATTERN = [0, 500, 300, 500];

/** Sink for the muted-phone vibration times (the native helper; a fake in tests). */
export interface VibrationSink {
  schedule(times: number[]): void;
  scheduleNudges(nudges: readonly Nudge[]): void;
  scheduleAlarms(items: readonly AlarmPlan[]): void;
  scheduleAdhanScreens?(items: readonly AdhanScreenItem[]): void;
  scheduleSilence?(windows: readonly SilentWindow[]): void;
  setGuard?(guard: AdhanGuardList): void;
  /** The vibrating reminder's notification words, in the app's language. */
  nudgeTexts?(texts: { readonly title: string; readonly body: string; readonly stop: string }): void;
}

type NotificationsApi = Pick<
  typeof Notifications,
  | 'setNotificationHandler'
  | 'setNotificationChannelAsync'
  | 'getPermissionsAsync'
  | 'requestPermissionsAsync'
  | 'cancelScheduledNotificationAsync'
  | 'getAllScheduledNotificationsAsync'
  | 'scheduleNotificationAsync'
> &
  Partial<Pick<typeof Notifications, 'setNotificationCategoryAsync' | 'deleteNotificationChannelAsync' | 'getExactAlarmPermissionsAsync'>>;

type ExactAlarmApi = Pick<typeof Notifications, 'getExactAlarmPermissionsAsync' | 'requestExactAlarmPermissionsAsync'>;

type OS = typeof Platform.OS;

export function configureNotificationHandler(api: NotificationsApi = Notifications): void {
  api.setNotificationHandler({
    handleNotification: async (n) => ({
      shouldShowBanner: true,
      shouldShowList: true,
      // On an iPhone with the app open, the app plays the whole adhan itself (services/adhanPlayback).
      shouldPlaySound: !(IPHONE && (n.request.content.data as { kind?: unknown } | undefined)?.kind === 'adhan'),
      shouldSetBadge: false,
    }),
  });
}

/** Channel id for an adhan sound file, e.g. "adhan_tobar_fajr". */
export function adhanChannelId(soundFile: string): string {
  return soundFile.replace(/\.(mp3|wav)$/, '');
}

export async function ensureChannels(api: NotificationsApi = Notifications, os: OS = Platform.OS): Promise<void> {
  if (os !== 'android') return;
  for (const file of ANDROID_SOUND_FILES) {
    await api.setNotificationChannelAsync(adhanChannelId(file), {
      name: `الأذان — ${adhanChannelId(file)}`,
      importance: Notifications.AndroidImportance.MAX,
      sound: file,
      enableVibrate: true,
      vibrationPattern: VIBRATION_PATTERN,
    });
    await api.setNotificationChannelAsync(adhanChannelId(file) + STILL, {
      name: `الأذان بلا اهتزاز — ${adhanChannelId(file)}`,
      importance: Notifications.AndroidImportance.MAX,
      sound: file,
      enableVibrate: false,
    });
  }
  await api.setNotificationChannelAsync(CHANNELS.prayer, {
    name: 'تنبيه الصلاة',
    importance: Notifications.AndroidImportance.HIGH,
  });
  await api.setNotificationChannelAsync(CHANNELS.azkar, {
    name: 'تذكير الأذكار',
    importance: Notifications.AndroidImportance.HIGH,
    enableVibrate: true,
    vibrationPattern: VIBRATION_PATTERN,
  });
  await api.setNotificationChannelAsync(CHANNELS.azkarStill, {
    name: 'تذكير الأذكار بلا اهتزاز',
    importance: Notifications.AndroidImportance.HIGH,
    enableVibrate: false,
  });
  await api.setNotificationChannelAsync(CHANNELS.azkarQuiet, {
    name: 'تذكير الأذكار بصوت مقترح',
    importance: Notifications.AndroidImportance.HIGH,
    sound: null,
    enableVibrate: false,
  });
  await api.setNotificationChannelAsync(CHANNELS.adhanQuiet, {
    name: 'الأذان باهتزاز',
    importance: Notifications.AndroidImportance.MAX,
    sound: null,
    enableVibrate: true,
    vibrationPattern: VIBRATION_PATTERN,
  });
  await api.setNotificationChannelAsync(CHANNELS.adhanQuietStill, {
    name: 'الأذان',
    importance: Notifications.AndroidImportance.MAX,
    sound: null,
    enableVibrate: false,
  });
  // It pops up over the screen and shows in full on the lock screen, still without a sound.
  await api.setNotificationChannelAsync(CHANNELS.talib, {
    name: 'طالب العلم: الدرس والسؤال',
    importance: Notifications.AndroidImportance.HIGH,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    sound: null,
    enableVibrate: false,
  });
  await api.deleteNotificationChannelAsync?.('talib_quiet');
  await api.setNotificationChannelAsync(CHANNELS.rawatib, {
    name: 'السنن الرواتب بعد الأذان',
    importance: Notifications.AndroidImportance.HIGH,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    sound: null,
    enableVibrate: false,
  });
  await api.setNotificationChannelAsync(CHANNELS.vibrateOnly, {
    name: 'الشروق: اهتزاز فقط',
    importance: Notifications.AndroidImportance.HIGH,
    sound: null,
    enableVibrate: false,
  });
}

export async function ensurePermission(api: NotificationsApi = Notifications): Promise<boolean> {
  const current = await api.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await api.requestPermissionsAsync();
  return asked.granted;
}

/** Whether this notification should vibrate, per the three vibration settings. */
export function vibrates(p: PlannedNotification, settings: Settings): boolean {
  if (p.kind === 'sunrise-vibrate') return true;
  if (p.kind === 'talib' || p.kind === 'talib-quiz' || p.kind === 'rawatib') return false;
  // Sunrise with the takbir vibrates like the prayers.
  if (isPrayerAlert(p) || p.kind === 'sunrise-notify') return settings.vibration.adhan;
  // «الاهتزاز حتى الفتح» is a vibration the user asked for: its first one comes whatever the general setting.
  if (settings.azkarNudge && (p.kind === 'azkar-m' || p.kind === 'azkar-e')) return true;
  return settings.vibration.notifications;
}

/**
 * The notification channel. On Android every channel used is a still one: the helper vibrates
 * (vibrationTimes). The vibrating channels stay defined for phones that still hold them.
 */
export function channelFor(p: PlannedNotification, settings: Settings): string {
  if (appPlays(p, settings)) return CHANNELS.adhanQuietStill;
  if (p.kind === 'adhan') return soundBase(muezzinOf(settings, p.prayer), p.prayer, 'adhan') + STILL;
  if (p.kind === 'notify') return soundBase(muezzinOf(settings, p.prayer), p.prayer, 'short') + STILL;
  if (p.kind === 'sunrise-notify') return soundBase(settings.muezzin, undefined, 'short') + STILL;
  if (p.kind === 'sunrise-vibrate') return CHANNELS.vibrateOnly;
  if (p.kind === 'talib' || p.kind === 'talib-quiz') return CHANNELS.talib;
  if (p.kind === 'rawatib') return CHANNELS.rawatib;
  if (reminderSound(p, settings)) return CHANNELS.azkarQuiet;
  return CHANNELS.azkarStill;
}

/**
 * The moments the phone vibrates, strongly: prayer alerts when "vibrate at adhan" is on (sunrise with
 * the takbir too), sunrise when it was chosen as a vibration, and the other notifications when
 * "vibrate with notifications" is on.
 */
export function vibrationTimes(plan: readonly PlannedNotification[], settings: Settings): number[] {
  // The azkar reminder keeps its own strong vibration even with «الاهتزاز حتى الفتح» (Mohamed, 17 Dec:
  // 15 minutes before sunrise nothing vibrated): leaving it to the taps alone meant silence whenever
  // they did not run. Buzz.play hands back to the taps afterwards (AzkarNudge.resumeAfter).
  return plan
    .filter((p) => !SOUND_ALONE.includes(p.kind) && vibrates(p, settings))
    .map((p) => p.at.getTime());
}

export function soundFor(p: PlannedNotification, settings: Settings, os: OS): string | false {
  if (p.kind === 'sunrise-vibrate' || p.kind === 'talib' || p.kind === 'talib-quiz' || p.kind === 'rawatib') return false;
  if (appPlays(p, settings)) return false;
  if (os === 'android' && reminderSound(p, settings)) return false;
  if (p.kind !== 'adhan' && p.kind !== 'notify' && p.kind !== 'sunrise-notify') return 'default';
  const base = soundBase(muezzinOf(settings, p.prayer), p.prayer, p.kind === 'adhan' ? 'adhan' : 'short');
  return os === 'ios' ? iosSoundFile(base) : androidSoundFile(base);
}

export function toRequest(p: PlannedNotification, settings: Settings, os: OS = Platform.OS): Notifications.NotificationRequestInput {
  return {
    identifier: p.id,
    content: {
      title: p.title,
      body: p.body,
      sound: soundFor(p, settings, os),
      // The highest priority an app can ask for, so the adhan comes first among the notifications
      // (the channel is already MAX importance; this also ranks it on older Android).
      ...(isPrayerAlert(p) ? { priority: Notifications.AndroidNotificationPriority.MAX } : {}),
      // Tapping the adhan opens its screen without silencing it: «إيقاف الأذان» there stops it.
      ...(p.kind === 'adhan' ? { autoDismiss: false } : {}),
      data: { kind: p.kind, prayer: p.prayer ?? null, ...(p.sunnah ? { sunnah: p.sunnah } : {}), ...(p.programme ? { programme: p.programme } : {}) },
      // «سؤال بعد الصلاة»: its three answers as the notification's buttons.
      ...(p.options ? { categoryIdentifier: quizCategory(p) } : {}),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: p.at,
      channelId: channelFor(p, settings),
      // Prayer, sunrise and azkar alerts use AlarmManager.setAlarmClock(): Android
      // (and Samsung's battery saver) never defers these, unlike ordinary exact alarms.
      ...(os === 'android' ? { delivery: 'alarmClock' as const } : {}),
    },
  };
}

/** The question's button set, one per notification (a category's buttons are fixed): no «:» or «-». */
export function quizCategory(p: PlannedNotification): string {
  return `talibquiz_${p.id.replace(/[^0-9A-Za-z]/g, '')}`;
}

/** The button answering with option `i`. */
export const QUIZ_ACTION = (i: number) => `talibopt${i}`;

export function isPrayerAlert(p: PlannedNotification): boolean {
  return p.kind === 'adhan' || p.kind === 'notify';
}

/**
 * Without the exact-alarm permission Android delivers alerts "around" the time,
 * often minutes late. The user allows it under "Alarms & reminders" (Android 14
 * denies it by default to new installs); the home screen and settings ask.
 * USE_EXACT_ALARM is not used: Google Play keeps it for alarm-clock apps.
 */
export async function exactAlarmsAllowed(api: Partial<Pick<ExactAlarmApi, 'getExactAlarmPermissionsAsync'>> = Notifications): Promise<boolean> {
  try {
    return (await api.getExactAlarmPermissionsAsync?.())?.granted ?? true;
  } catch {
    return true;
  }
}

/** Opens the system "Alarms & reminders" page; resolves when the user comes back. */
export async function askExactAlarms(api: ExactAlarmApi = Notifications): Promise<boolean> {
  try {
    return (await api.requestExactAlarmPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/**
 * Notifications sent from «أدوات التجربة» (services/testTools), kept here until their time. Every
 * reschedule cancels all pending notifications, and the question test saves the day's question in
 * the settings, which reschedules: it cancelled its own test notification a moment after sending it
 * (Mohamed, 16 Dec: «لم يظهر أبدًا»). A reschedule now sends these again.
 */
export const pendingTests = new Map<string, Notifications.NotificationRequestInput>();

/**
 * The vibration until the azkar are opened, started from «أدوات التجربة» (Mohamed, 17 Dec): kept
 * here so a reschedule hands it to the phone again, and ended when any azkar list is opened.
 */
export const testNudges = new Map<string, Nudge>();

/** The test vibrations still running at `now` (the finished ones are forgotten). */
export function liveTestNudges(now: number = Date.now()): Nudge[] {
  for (const [id, n] of testNudges) if (n.until <= now) testNudges.delete(id);
  return [...testNudges.values()];
}

/** How far ahead the guard holds the alerts: two months without opening the app. */
export const GUARD_DAYS = 60;
const GUARDED: readonly PlannedNotification['kind'][] = ['adhan', 'notify', 'pre', 'azkar-m', 'azkar-e', 'sunrise-notify', 'sunrise-vibrate', 'kahf', 'iqama'];
/** Played by the app itself, with no notification of the schedule's. */
const SOUND_ALONE: readonly PlannedNotification['kind'][] = ['pre', 'iqama'];

/**
 * Every alert of the coming two months, for the guard (AdhanGuard.kt; Mohamed, 26 Dec: «أحيانا الأذان
 * بيأذن وأحيانا لا»): the schedule holds about a week, so whoever did not open the app for longer had
 * no adhan. `kept` are those the schedule holds too; `own`: the app plays the adhans itself.
 */
export function guardList(now: Date, settings: Settings, kept: readonly PlannedNotification[], own = false): AdhanGuardList {
  const t = STRINGS[settings.language];
  const f = fmt(settings.language);
  const held = new Set(kept.map((p) => p.id));
  const all = planNotifications(now, settings, GUARD_DAYS, Infinity).filter((p) => GUARDED.includes(p.kind));
  const plan = own ? byApp(all) : all;
  const sounds = new Map(alarmItems(plan, settings).map((x) => [x.id, x]));
  const screens = new Map(adhanScreenItems(plan, settings, t.settings.adhanScreen).map((x) => [x.at, x]));
  return {
    service: settings.adhanAwake,
    note: settings.nextPrayerNote,
    title: t.settings.adhanService.title,
    words: { next: t.settings.nextPrayer.next, at: t.settings.nextPrayer.at, channel: t.settings.nextPrayer.title },
    prayers: comingPrayers(now, settings, f),
    items: plan.map((p) => {
      const at = p.at.getTime();
      const sound = sounds.get(p.id);
      const screen = p.kind === 'adhan' ? screens.get(at) : undefined;
      return {
        id: p.id,
        at,
        kept: held.has(p.id),
        channel: SOUND_ALONE.includes(p.kind) ? '' : channelFor(p, settings),
        title: p.title,
        body: p.body,
        link: p.kind === 'adhan' ? `muslimshield://adhan/${p.prayer}` : p.kind === 'azkar-m' ? 'muslimshield://azkar/m' : p.kind === 'azkar-e' ? 'muslimshield://azkar/e' : '',
        buzz: !SOUND_ALONE.includes(p.kind) && vibrates(p, settings),
        ...(sound ? { sound } : {}),
        ...(screen ? { screen } : {}),
        ...(isPrayerAlert(p) ? { line: `${t.prayers[p.prayer!]}${t.common.comma}${f.clock(p.at)}` } : {}),
      };
    }),
  };
}

/** Every prayer of the coming two months, silent ones too: the next is said midway between two. */
function comingPrayers(now: Date, settings: Settings, f: Fmt): AdhanGuardList['prayers'] {
  const t = STRINGS[settings.language];
  const out: AdhanGuardList['prayers'][number][] = [];
  for (let i = 0; i < GUARD_DAYS; i += 1) {
    const times = computeDayTimes(addDays(now, i), settings.location, settings.offsets, settings.method, settings.asr);
    for (const id of PRAYER_IDS) {
      out.push({ at: times[id].getTime(), name: t.prayers[id], clock: f.clock(times[id]) });
    }
  }
  return out;
}

/** One at a time: two quick changes of a setting must not write over each other. */
let writing: Promise<unknown> = Promise.resolve();

/** The plan that waits for the one being written, if any. */
interface Waiting {
  args: Parameters<typeof write>;
  done: Promise<number>;
}
let waiting = null as Waiting | null;

/**
 * Replaces every pending notification with a fresh plan. Returns how many were scheduled.
 * One being written is finished; of those asked for meanwhile only the newest is written, for all of them.
 */
export function reschedule(...args: Parameters<typeof write>): Promise<number> {
  if (waiting) {
    waiting.args = args;
    return waiting.done;
  }
  const mine = { args } as Waiting;
  mine.done = writing.catch(() => undefined).then(() => {
    waiting = null;
    return write(...mine.args);
  });
  waiting = mine;
  writing = mine.done;
  return mine.done;
}

async function write(
  settings: Settings,
  now: Date = new Date(),
  api: NotificationsApi = Notifications,
  os: OS = Platform.OS,
  vibration: VibrationSink = prayerVibration,
  iphone: IphoneNative = iphoneNative,
): Promise<number> {
  if (os === 'ios') return writeIphone(settings, now, api, iphone);
  // Without the exact-alarm permission Android 12 and later lets no app begin to play from the background.
  const own = os === 'android' && (await exactAlarmsAllowed(api));
  const plan = own ? byApp(planNotifications(now, settings)) : planNotifications(now, settings);
  // First, and in one step: whatever cuts the rest short, no adhan is lost.
  if (os === 'android') vibration.setGuard?.(guardList(now, settings, plan, own));
  if (os === 'android') {
    vibration.schedule(vibrationTimes(plan, settings));
    vibration.nudgeTexts?.(STRINGS[settings.language].settings.azkarNudgeRunning);
    vibration.scheduleNudges([...nudgesAt(now, settings), ...liveTestNudges()]);
    vibration.scheduleAlarms(alarmItems(plan, settings));
    vibration.scheduleSilence?.(silentWindows(now, settings));
    vibration.scheduleAdhanScreens?.(adhanScreenItems(plan, settings, STRINGS[settings.language].settings.adhanScreen));
  }
  // Pre-prayer alarms are played by the app itself (above), not by a notification.
  const notified = plan.filter((p) => !SOUND_ALONE.includes(p.kind));
  for (const p of notified) {
    await setQuizButtons(p, api);
    await api.scheduleNotificationAsync(toRequest(p, settings, os));
  }
  await sendTests(api);
  await dropOld(new Set(notified.map((p) => p.id)), api);
  return notified.length;
}

/** As above, on an iPhone (services/iphoneAlerts). */
async function writeIphone(settings: Settings, now: Date, api: NotificationsApi, iphone: IphoneNative): Promise<number> {
  const requests = await iphoneRequests(settings, now, iphone);
  const quizzes = new Map(planNotifications(now, settings, 2, Infinity).filter((p) => p.options).map((p) => [p.id, p]));
  // The old go first here: the phone keeps the soonest 64 of all it is given, so those left over would take the new ones' places.
  await dropOld(new Set(requests.map((r) => r.identifier!)), api);
  for (const r of requests) {
    const quiz = quizzes.get(r.identifier!);
    if (quiz) await setQuizButtons(quiz, api);
    await api.scheduleNotificationAsync(r);
  }
  await sendTests(api);
  return requests.length;
}

async function setQuizButtons(p: PlannedNotification, api: NotificationsApi): Promise<void> {
    if (p.options && api.setNotificationCategoryAsync) {
      try {
        // Each button opens the app on the answer (Mohamed, 16 Dec: «يفتح التطبيق على النتيجة»).
        await api.setNotificationCategoryAsync(
          quizCategory(p),
          p.options.map((o, i) => ({ identifier: QUIZ_ACTION(i), buttonTitle: o, options: { opensAppToForeground: true } })),
        );
      } catch {
        // Without the buttons the notification still opens the question in the app.
      }
    }
}

async function sendTests(api: NotificationsApi): Promise<void> {
  for (const [id, req] of pendingTests) {
    const at = (req.trigger as { date?: Date } | null)?.date;
    if (at && at.getTime() > Date.now()) await api.scheduleNotificationAsync(req);
    else pendingTests.delete(id);
  }
}

async function dropOld(now: ReadonlySet<string>, api: NotificationsApi): Promise<void> {
  // The new ones took the place of the old under the same names; what is no longer wanted goes last.
  // It used to go first, all of it: closing the app right after opening it left the phone without an
  // adhan (Mohamed, 26 Dec).
  const wanted = new Set([...now, ...pendingTests.keys()]);
  for (const old of await api.getAllScheduledNotificationsAsync()) if (!wanted.has(old.identifier) && !old.identifier.startsWith(LETTER_ALERT)) await api.cancelScheduledNotificationAsync(old.identifier);
}

/** Which azkar a tapped notification asks to open, if any. */
export function azkarKindOf(data: unknown): SessionKind | null {
  const kind = (data as { kind?: unknown } | null)?.kind;
  return kind === 'azkar-m' ? 'm' : kind === 'azkar-e' ? 'e' : null;
}

/** What a tapped notification opens: the morning or evening azkar, the wird, the Kahf, «طالب العلم», or the adhan screen. */
export type OpenTarget = SessionKind | 'wird' | 'kahf' | 'talib' | `talib:${string}` | 'academy' | 'cup' | `academyalert:${string}` | `talibquiz:${number}` | `talibquiz:${number}:${string}` | `adhan:${PrayerId}` | `rawatib:${SunnahKey}` | `letter:${number}`;

export function openTargetOf(data: unknown, action?: string): OpenTarget | null {
  const kind = (data as { kind?: unknown } | null)?.kind;
  // «طالب العلم»: the programme it is about (none in those sent before 26 Dec).
  const said = (data as { programme?: unknown } | null)?.programme;
  const programme = typeof said === 'string' && /^[a-z0-9]{1,16}$/.test(said) ? said : null;
  // The question: the button pressed (0 to 2), or −1 when the notification itself was tapped.
  if (kind === 'talib-quiz') {
    const m = /^talibopt([0-2])$/.exec(action ?? '');
    const pick = m ? Number(m[1]) : -1;
    return programme ? `talibquiz:${pick}:${programme}` : `talibquiz:${pick}`;
  }
  // The regular sunnah: its hadith (Mohamed, 13 Dec: «افتح الحديث»).
  if (kind === 'rawatib') {
    const key = (data as { sunnah?: unknown } | null)?.sunnah;
    return typeof key === 'string' && key in SUNNAH_HADITH ? `rawatib:${key as SunnahKey}` : null;
  }
  // An article of «بريد درع المسلم».
  if (kind === 'letter') {
    const id = (data as { letter?: unknown }).letter;
    return typeof id === 'number' && id > 0 ? `letter:${id}` : null;
  }
  // An academy's word to a student: its page, as the one it is about (Mohamed, 26 Dec).
  if (kind === 'academy-cup') return 'cup';
  if (kind === 'academy-alert') {
    const { alert } = data as { alert?: { id?: unknown } };
    return typeof alert?.id === 'string' && /^[\w-]{1,90}$/.test(alert.id) ? `academyalert:${alert.id}` : 'academy';
  }
  const adhan = adhanPrayerOf(data);
  return adhan ? `adhan:${adhan}` : kind === 'wird' ? 'wird' : kind === 'kahf' ? 'kahf' : kind === 'talib' ? (programme ? `talib:${programme}` : 'talib') : kind === 'class' ? 'academy' : azkarKindOf(data);
}

/** When the adhan's notification that is being opened came (epoch ms). */
export const adhanCame = { at: 0 };

/** Source of "open this" requests from tapped notifications (cold start included). */
export interface AzkarOpenSource {
  subscribe(onOpen: (target: OpenTarget) => void): () => void;
}

type ResponseApi = Pick<typeof Notifications, 'addNotificationResponseReceivedListener' | 'getLastNotificationResponseAsync' | 'clearLastNotificationResponseAsync'>;

export function notificationOpens(api: ResponseApi = Notifications): AzkarOpenSource {
  return {
    subscribe(onOpen) {
      let alive = true;
      const handle = (data: unknown, action?: string, date?: number) => {
        const target = openTargetOf(data, action);
        if (date && target?.startsWith('adhan:')) adhanCame.at = date < 1e11 ? date * 1000 : date;
        if (alive && target) onOpen(target);
      };
      // The app may have been started by the tap itself.
      api
        .getLastNotificationResponseAsync()
        .then((r) => {
          if (!r) return;
          handle(r.notification.request.content.data, r.actionIdentifier, r.notification.date);
          return api.clearLastNotificationResponseAsync?.();
        })
        .catch(() => undefined);
      const sub = api.addNotificationResponseReceivedListener((r) => handle(r.notification.request.content.data, r.actionIdentifier, r.notification.date));
      return () => {
        alive = false;
        sub.remove();
      };
    },
  };
}

/** An adhan notification arriving while the app is open: which prayer. */
export interface AdhanArrivalSource {
  subscribe(onAdhan: (prayer: PrayerId) => void): () => void;
}

/**
 * With the app open, Android shows the full-screen notification only as a banner, so the app opens
 * the adhan screen itself when the adhan's notification arrives (the test's included).
 */
export function adhanArrivals(api: Pick<typeof Notifications, 'addNotificationReceivedListener'> = Notifications): AdhanArrivalSource {
  return {
    subscribe(onAdhan) {
      const sub = api.addNotificationReceivedListener((n) => {
        const data = n.request.content.data as { kind?: unknown; prayer?: unknown } | undefined;
        if (data?.kind === 'adhan' && typeof data.prayer === 'string' && PRAYER_IDS.includes(data.prayer as PrayerId)) { adhanCame.at = Date.now(); onAdhan(data.prayer as PrayerId); }
      });
      return () => sub.remove();
    },
  };
}
