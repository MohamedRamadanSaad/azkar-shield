/**
 * «الإقامة» (Mohamed, 27 Dec): for each prayer, how many minutes after its adhan it begins in his mosque. The time
 * left is counted from the adhan, then «قد قامت الصلاة» is heard, or the phone vibrates strongly when it is silent.
 * Friday's Dhuhr has none: the khutbah comes after its adhan, and nothing sounds over it.
 */
import { PRAYER_IDS, computeDayTimes } from './prayerTimes';
import type { PrayerId, Settings } from './types';

export const IQAMA_STEPS = [5, 10, 15, 20] as const;
export const IQAMA_MAX = 90;
export const NO_IQAMA: Readonly<Record<PrayerId, number>> = { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 };
/** The recording's name in res/raw (assets/sounds). */
export const IQAMA_SOUND = 'iqama_makkah';

export function cleanIqama(v: Partial<Record<PrayerId, unknown>> | undefined): Record<PrayerId, number> {
  const of = (n: unknown) => (typeof n === 'number' && Number.isInteger(n) && n > 0 && n <= IQAMA_MAX ? n : 0);
  return Object.fromEntries(PRAYER_IDS.map((id) => [id, of(v?.[id])])) as Record<PrayerId, number>;
}

/** When the iqama of a prayer whose adhan is at `adhan` begins; null when he set none for it. */
export function iqamaAt(id: PrayerId, adhan: Date, settings: Pick<Settings, 'iqama'>): Date | null {
  const n = settings.iqama[id];
  if (!n || (id === 'dhuhr' && adhan.getDay() === 5)) return null;
  return new Date(adhan.getTime() + n * 60_000);
}

/** Between an adhan and its iqama: whose, and when it begins. */
export function iqamaNow(now: Date, settings: Settings): { id: PrayerId; at: Date } | null {
  const times = computeDayTimes(now, settings.location, settings.offsets, settings.method, settings.asr);
  for (const id of PRAYER_IDS) {
    const at = iqamaAt(id, times[id], settings);
    if (at && times[id] <= now && now < at) return { id, at };
  }
  return null;
}
