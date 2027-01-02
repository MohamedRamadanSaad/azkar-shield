/**
 * «فحص الأذان» (Mohamed, 2 Dec: another adhan app's notification showed and ours did not).
 * Everything on the phone that can stop the adhan notification, checked in one go, and a
 * test that gives the next adhan in a few seconds the way the real one comes.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { prayerVibration } from '../../modules/prayer-vibration';
import { IPHONE } from '../phone';
import { iphoneUntil } from './iphoneAlerts';
import { adhanScreenItems, alarmItems, byApp, planNotifications, type PlannedNotification } from '../domain/notificationPlan';
import { STRINGS } from '../i18n/strings';
import type { PrayerId, Settings } from '../domain/types';
import { channelFor, exactAlarmsAllowed, isPrayerAlert, toRequest } from './notifications';

export interface AdhanCheck {
  /** Notifications allowed for the app. */
  readonly notifications: boolean;
  /** «المنبّهات والتذكيرات»: on time, not minutes late. */
  readonly exact: boolean;
  /** The next adhan's channel exists and is not turned down or off. */
  readonly channel: { readonly id: string; readonly ok: boolean } | null;
  /** Not held back by the battery saver. */
  readonly battery: boolean;
  /** The next prayer alert as planned, and whether it is actually scheduled. */
  readonly next: { readonly at: Date; readonly prayer: PrayerId; readonly scheduled: boolean } | null;
  /** The last day the phone holds an adhan for, whether or not the app is opened (AdhanGuard.kt). */
  readonly until?: Date | null;
  /** All prayer alerts are switched to «صامت» in the settings. */
  readonly allSilent: boolean;
}

/** Android's NotificationManager.IMPORTANCE_HIGH. */
const IMPORTANCE_HIGH = 4;

type Api = Pick<typeof Notifications, 'getPermissionsAsync' | 'getNotificationChannelAsync' | 'getAllScheduledNotificationsAsync' | 'getExactAlarmPermissionsAsync' | 'requestExactAlarmPermissionsAsync'>;
type Battery = { batteryUnrestricted(): boolean; guardUntil?(): number };

const nextAlert = (settings: Settings, now: Date): PlannedNotification | undefined => planNotifications(now, settings, 2).find(isPrayerAlert);

export async function checkAdhan(settings: Settings, now: Date = new Date(), api: Api = Notifications, battery: Battery = prayerVibration): Promise<AdhanCheck> {
  const next = nextAlert(settings, now);
  const [perm, exact, channel, scheduled] = await Promise.all([
    api.getPermissionsAsync().catch(() => ({ granted: true })),
    exactAlarmsAllowed(api),
    next ? api.getNotificationChannelAsync(channelFor(next, settings)).catch(() => null) : Promise.resolve(null),
    api.getAllScheduledNotificationsAsync().catch(() => []),
  ]);
  return {
    notifications: !!perm.granted,
    exact,
    // HIGH (4) or MAX (5): turned down to medium or lower, it no longer pops up or sounds.
    // An iPhone has no channels: what it lets sound is in its own page for the app.
    channel: next && !IPHONE ? { id: channelFor(next, settings), ok: !!channel && (channel.importance ?? 0) >= IMPORTANCE_HIGH } : null,
    battery: battery.batteryUnrestricted(),
    next: next ? { at: next.at, prayer: next.prayer ?? 'fajr', scheduled: scheduled.some((r) => r.identifier === next.id) } : null,
    until: IPHONE ? iphoneUntil(settings, now, scheduled) : battery.guardUntil?.() ? new Date(battery.guardUntil()) : null,
    allSilent: !next,
  };
}

/** Everything that can stop the adhan is fine. */
export const adhanOk = (c: AdhanCheck) => c.notifications && c.exact && (IPHONE || !!c.channel?.ok) && c.battery && !!c.next?.scheduled;

/** Posts the next adhan a few seconds from now, with its own channel, sound and vibration. Returns false when every prayer is silent. */
export async function testAdhan(
  settings: Settings,
  now: Date = new Date(),
  api: Pick<typeof Notifications, 'scheduleNotificationAsync' | 'getExactAlarmPermissionsAsync'> = Notifications,
  seconds = 5,
  native: Pick<typeof prayerVibration, 'testAdhanScreen' | 'scheduleAlarms'> = prayerVibration,
  os: typeof Platform.OS = Platform.OS,
): Promise<boolean> {
  const next = nextAlert(settings, now);
  if (!next) return false;
  const at = new Date(now.getTime() + seconds * 1000);
  const own = os === 'android' && (await exactAlarmsAllowed(api));
  const given = (plan: PlannedNotification[]) => (own ? byApp(plan) : plan);
  const [test] = given([{ ...next, id: 'adhan-test', at }]);
  await api.scheduleNotificationAsync(toRequest(test, settings, os));
  // With the alarms already set, which the phone takes as one list.
  if (os === 'android') native.scheduleAlarms(alarmItems([test, ...given(planNotifications(now, settings))], settings));
  // «إظهار شاشة الأذان» on: the test brings the adhan screen up too, the way the real adhan does
  // (Mohamed, 14 Dec: the test showed only the notification).
  const [item] = adhanScreenItems([{ ...next, at }], settings, STRINGS[settings.language].settings.adhanScreen);
  if (item) native.testAdhanScreen(item);
  return true;
}
