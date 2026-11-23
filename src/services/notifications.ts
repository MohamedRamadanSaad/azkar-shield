/**
 * Turns the pure notification plan into OS notifications.
 * Android: one channel per adhan sound (channel sounds cannot change after
 * creation), plus "prayer" (default sound) and "azkar" reminders.
 * iOS: the custom sound must be at most 30 seconds, so a 30 s clip is used.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { ANDROID_SOUND_FILES, androidSoundFile, iosSoundFile, soundBase } from '../data/muezzins';
import { planNotifications, type PlannedNotification } from '../domain/notificationPlan';
import type { Settings } from '../domain/types';

export const CHANNELS = { prayer: 'prayer', azkar: 'azkar' } as const;

type NotificationsApi = Pick<
  typeof Notifications,
  | 'setNotificationHandler'
  | 'setNotificationChannelAsync'
  | 'getPermissionsAsync'
  | 'requestPermissionsAsync'
  | 'cancelAllScheduledNotificationsAsync'
  | 'scheduleNotificationAsync'
>;

type ExactAlarmApi = Pick<typeof Notifications, 'getExactAlarmPermissionsAsync' | 'requestExactAlarmPermissionsAsync'>;

type OS = typeof Platform.OS;

export function configureNotificationHandler(api: NotificationsApi = Notifications): void {
  api.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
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
      vibrationPattern: [0, 250, 250, 250],
    });
  }
  await api.setNotificationChannelAsync(CHANNELS.prayer, {
    name: 'تنبيه الصلاة',
    importance: Notifications.AndroidImportance.HIGH,
  });
  await api.setNotificationChannelAsync(CHANNELS.azkar, {
    name: 'تذكير الأذكار',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export async function ensurePermission(api: NotificationsApi = Notifications): Promise<boolean> {
  const current = await api.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await api.requestPermissionsAsync();
  return asked.granted;
}

export function channelFor(p: PlannedNotification, settings: Settings): string {
  if (p.kind === 'adhan') return soundBase(settings.muezzin, p.prayer, 'adhan');
  if (p.kind === 'notify') return soundBase(settings.muezzin, p.prayer, 'short');
  return CHANNELS.azkar;
}

export function soundFor(p: PlannedNotification, settings: Settings, os: OS): string {
  if (p.kind !== 'adhan' && p.kind !== 'notify') return 'default';
  const base = soundBase(settings.muezzin, p.prayer, p.kind === 'notify' ? 'short' : 'adhan');
  return os === 'ios' ? iosSoundFile(base) : androidSoundFile(base);
}

export function toRequest(p: PlannedNotification, settings: Settings, os: OS = Platform.OS): Notifications.NotificationRequestInput {
  return {
    identifier: p.id,
    content: {
      title: p.title,
      body: p.body,
      sound: soundFor(p, settings, os),
      data: { kind: p.kind, prayer: p.prayer ?? null },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: p.at,
      channelId: channelFor(p, settings),
      // Prayer alerts use AlarmManager.setAlarmClock(): Android (and Samsung's
      // battery saver) never defers these, unlike ordinary exact alarms.
      ...(os === 'android' && isPrayerAlert(p) ? { delivery: 'alarmClock' as const } : {}),
    },
  };
}

export function isPrayerAlert(p: PlannedNotification): boolean {
  return p.kind === 'adhan' || p.kind === 'notify';
}

/**
 * Without the exact-alarm permission Android delivers alerts "around" the time,
 * often minutes late. Android 13+ grants it through USE_EXACT_ALARM; on 12 the
 * user allows it in settings.
 */
export async function exactAlarmsAllowed(api: ExactAlarmApi = Notifications): Promise<boolean> {
  try {
    return (await api.getExactAlarmPermissionsAsync()).granted;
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

/** Replaces every pending notification with a fresh plan. Returns how many were scheduled. */
export async function reschedule(
  settings: Settings,
  now: Date = new Date(),
  api: NotificationsApi = Notifications,
  os: OS = Platform.OS,
): Promise<number> {
  const plan = planNotifications(now, settings);
  await api.cancelAllScheduledNotificationsAsync();
  for (const p of plan) {
    await api.scheduleNotificationAsync(toRequest(p, settings, os));
  }
  return plan.length;
}
