/**
 * Whether the adhan is sounding, and stopping it, for the adhan screen. It sounds in one of two
 * ways: played by the app's alarm service (a file of the user's, or an adhan cut short), or as
 * the sound of its notification. The notification's sound ends when the notification is removed.
 */
import * as Notifications from 'expo-notifications';
import { ADHAN_SOUND_MS, adhanPrayerOf } from '../domain/adhanScreen';
import type { PrayerId, Settings } from '../domain/types';
import { soundBase } from '../data/muezzins';
import { adhanOf } from '../domain/adhanSound';
import { adhanCame } from './notifications';
import { prayerVibration } from '../../modules/prayer-vibration';

export interface AdhanSound {
  /** Whether the adhan of `prayer` still sounds. */
  playing(prayer: PrayerId, now?: number): Promise<boolean>;
  /** Silences it, whichever way it plays. */
  stop(prayer: PrayerId): Promise<void>;
}

type PresentedApi = Pick<typeof Notifications, 'getPresentedNotificationsAsync' | 'dismissNotificationAsync'>;
type AlarmApi = Pick<typeof prayerVibration, 'playingAlarm' | 'stopSound'>;

export function adhanSound(api: PresentedApi = Notifications, alarm: AlarmApi = prayerVibration): AdhanSound {
  const presented = async (prayer: PrayerId) => {
    try {
      const all = await api.getPresentedNotificationsAsync();
      return all.filter((n) => adhanPrayerOf(n.request.content.data) === prayer);
    } catch {
      return [];
    }
  };
  const fromAlarm = (prayer: PrayerId) => adhanPrayerOf(alarm.playingAlarm()) === prayer;
  return {
    async playing(prayer, now = Date.now()) {
      if (fromAlarm(prayer)) return true;
      const shown = await presented(prayer);
      return shown.some((n) => now - n.date < ADHAN_SOUND_MS);
    },
    async stop(prayer) {
      if (fromAlarm(prayer)) alarm.stopSound();
      for (const n of await presented(prayer)) {
        await api.dismissNotificationAsync(n.request.identifier).catch(() => undefined);
      }
    },
  };
}

/**
 * iPhone: a notification carries thirty seconds of the adhan at most, and it stops when it is pressed. So the app goes on
 * with the whole adhan itself when its screen opens from it, as Android's sounds to its end.
 */
export function continueAdhan(prayer: PrayerId, settings: Settings, now = Date.now(), alarm: Pick<typeof prayerVibration, 'playSound' | 'playingAlarm'> = prayerVibration): boolean {
  if (now - adhanCame.at > ADHAN_SOUND_MS || adhanPrayerOf(alarm.playingAlarm()) === prayer) return false;
  adhanCame.at = 0;
  const a = adhanOf(settings, prayer);
  const source = a.kind === 'file' ? { kind: 'uri' as const, source: a.file.uri } : { kind: 'raw' as const, source: soundBase(a.muezzin, prayer, 'adhan') };
  // Its words are for Android's notification; here `open` and the prayer tell the adhan screen what is sounding.
  alarm.playSound({ ...source, seconds: 0, title: '', body: '', open: 'adhan', prayer });
  return true;
}

/** The adhan the alarm service is playing now, if any: its prayer and the item's id. */
export function playingAdhan(alarm: Pick<AlarmApi, 'playingAlarm'> = prayerVibration): { prayer: PrayerId; id: string } | null {
  const item = alarm.playingAlarm();
  const prayer = adhanPrayerOf(item);
  return prayer ? { prayer, id: String(item?.id ?? prayer) } : null;
}
