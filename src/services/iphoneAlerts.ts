/**
 * The alerts on an iPhone: Apple's own notifications with up to 30 seconds of sound, written for the days ahead, and, for
 * whoever asks, real alarms (AlarmKit, iOS 26 and later) that sound in silent mode too. The rules are in
 * domain/iphoneAlerts; notifications.reschedule comes here on an iPhone.
 */
import type * as Notifications from 'expo-notifications';
import { iosSoundFile, soundBase } from '../data/muezzins';
import { adhanOf, muezzinOf } from '../domain/adhanSound';
import { clipSound } from '../domain/clips';
import { iphonePlan, renewAt, RENEW_ID } from '../domain/iphoneAlerts';
import { planNotifications, type PlannedNotification } from '../domain/notificationPlan';
import type { Settings } from '../domain/types';
import { IPHONE_TEXT } from '../i18n/iphone';
import { prayerVibration } from '../../modules/prayer-vibration';
import { isPrayerAlert, toRequest } from './notifications';

/** How far ahead the plan is made; the phone's limit then says what is kept of it. */
const DAYS = 14;

/** What the system's alarms and the phone's own sounds ask of the native part (a fake in tests). */
export interface IphoneNative {
  makeClip(uri: string, whole: boolean): Promise<string | null>;
  setAlarms(items: readonly IphoneAlarm[]): Promise<number>;
}
export interface IphoneAlarm {
  readonly id: string;
  readonly at: number;
  readonly title: string;
  readonly stop: string;
  readonly sound: string;
}

/** A sound that is not of the app's own: where it is, and whether it may be cut (an adhan may, as the app's are; a recitation never). */
interface Other {
  readonly uri: string;
  readonly whole: boolean;
}

/** What an alert sounds with: a sound of the app's by name, one of the phone's, the system's own, or nothing. */
export function iphoneSound(p: PlannedNotification, settings: Settings): { readonly name: string; readonly other?: Other } | 'default' | false {
  const adhan = () => {
    const a = adhanOf(settings, p.prayer);
    const name = iosSoundFile(soundBase(muezzinOf(settings, p.prayer), p.prayer, 'adhan'));
    return a.kind === 'file' ? { name, other: { uri: a.file.uri, whole: false } } : { name };
  };
  const takbir = (prayer = p.prayer) => iosSoundFile(soundBase(muezzinOf(settings, prayer), prayer, 'short'));
  switch (p.kind) {
    case 'adhan':
      return adhan();
    case 'notify':
    case 'sunrise-notify':
      return { name: takbir() };
    case 'pre': {
      const pre = settings.preAlarms[p.prayer!];
      if (pre.sound === 'adhan') return adhan();
      const clip = pre.sound === 'suggested' ? clipSound(pre.suggested, settings.clips) : null;
      const uri = clip ? (clip.kind === 'uri' ? clip.source : null) : pre.sound === 'file' || pre.sound === 'ringtone' ? pre.pick?.uri : null;
      return uri ? { name: takbir(), other: { uri, whole: pre.sound === 'suggested' } } : { name: takbir() };
    }
    case 'azkar-m':
    case 'azkar-e': {
      const clip = clipSound(settings.reminders[p.kind === 'azkar-m' ? 'm' : 'e'].sound, settings.clips);
      return clip?.kind === 'uri' ? { name: 'default', other: { uri: clip.source, whole: true } } : 'default';
    }
    case 'sunrise-vibrate':
    case 'talib':
    case 'talib-quiz':
    case 'rawatib':
      return false;
    default:
      return 'default';
  }
}

/** How long the alarms reach, and whether any could be set: for «فحص الأذان» and the settings. */
export const alarmsNow: { until: number; failed: boolean } = { until: 0, failed: false };

/** The moments that must not wait for a summary or a Focus: a prayer, the alarm before it, its iqama. */
const URGENT: readonly PlannedNotification['kind'][] = ['adhan', 'notify', 'pre', 'iqama'];

/** What is to be written, the soonest first. */
export async function iphoneRequests(settings: Settings, now: Date, native: IphoneNative): Promise<Notifications.NotificationRequestInput[]> {
  const ahead = planNotifications(now, settings, DAYS, Infinity);
  const kept = iphonePlan(ahead);
  const made = new Map<string, string | null>();
  const nameOf = async (p: PlannedNotification): Promise<string | false> => {
    const s = iphoneSound(p, settings);
    if (!s || s === 'default') return s;
    if (!s.other) return s.name;
    const { uri, whole } = s.other;
    if (!made.has(uri)) made.set(uri, await native.makeClip(uri, whole).catch(() => null));
    return made.get(uri) ?? s.name;
  };
  const sounds = new Map<string, string | false>();
  for (const p of kept) sounds.set(p.id, await nameOf(p));

  const words = IPHONE_TEXT[settings.language];
  const adhans = kept.filter((p) => p.kind === 'adhan');
  // Off, the alarms set before are taken away: none is left to ring by itself.
  const until = await native
    .setAlarms(settings.adhanAwake ? adhans.map((p) => ({ id: p.id, at: p.at.getTime(), title: p.title, stop: words.alarm.stop, sound: String(sounds.get(p.id)) })) : [])
    .catch(() => 0);
  alarmsNow.until = until;
  alarmsNow.failed = settings.adhanAwake && adhans.length > 0 && until === 0;

  const out = kept.map((p): Notifications.NotificationRequestInput => {
    const r = toRequest(p, settings, 'ios');
    // An alarm is ringing at that moment: its notification is there to open the adhan, and says nothing.
    const rung = p.kind === 'adhan' && p.at.getTime() <= until;
    return { ...r, content: { ...r.content, sound: rung ? false : sounds.get(p.id)!, ...(URGENT.includes(p.kind) ? { interruptionLevel: 'timeSensitive' as const } : {}) } };
  });
  const renew = renewAt(kept, ahead);
  if (renew)
    out.push({
      identifier: RENEW_ID,
      content: { title: words.renewTitle, body: words.renewBody, sound: 'default', data: { kind: RENEW_ID } },
      trigger: { type: 'date' as Notifications.SchedulableTriggerInputTypes.DATE, date: renew },
    });
  return out;
}

/** The last prayer the phone holds an alert for, from what it says it holds. */
export function iphoneUntil(settings: Settings, now: Date, scheduled: readonly { identifier: string }[]): Date | null {
  const held = new Set(scheduled.map((r) => r.identifier));
  const mine = planNotifications(now, settings, DAYS, Infinity).filter((p) => isPrayerAlert(p) && held.has(p.id));
  return mine.length ? mine[mine.length - 1].at : null;
}

export const iphoneNative: IphoneNative = {
  makeClip: (uri, whole) => prayerVibration.makeClip(uri, whole),
  setAlarms: (items) => prayerVibration.setAlarms(items),
};

/** The coming days written again while the app is closed, whenever the phone gives it a moment; it promises none. */
export const REPLAN_TASK = 'iphone-replan';
export async function keepReplanning(): Promise<void> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Tasks = require('expo-task-manager') as typeof import('expo-task-manager');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Background = require('expo-background-task') as typeof import('expo-background-task');
    if (!(await Tasks.isTaskRegisteredAsync(REPLAN_TASK))) await Background.registerTaskAsync(REPLAN_TASK, { minimumInterval: 12 * 60 });
  } catch {
    // It is written again when the app is opened.
  }
}
