/**
 * The regular sunnah prayers (السنن الرواتب) around each obligatory prayer, said in a toast after
 * each adhan (Mohamed, 13 Dec), once the adhan and its dua are over (answering the muezzin comes
 * first). From the hadith of Umm Habiba رضي الله عنها: its virtue of twelve rak'ahs is in Muslim
 * (728) and its detail in al-Tirmidhi (415); Ibn Umar's narration in both Sahihs has two before
 * Dhuhr. The wording, Friday's line, Asr's «مؤكدة» and the sources follow the Islamic review of
 * 13 Dec (Muslim 881, al-Bukhari 937 for Friday; Abu Dawud 1271 for Asr; Muslim 725 for Fajr).
 * Two before Maghrib («لمن شاء», al-Bukhari 1183) are left out on purpose.
 */
import type { DayTimes, PrayerId } from './types';

/** Which line is said: Dhuhr on a Friday is the Friday line. */
export type SunnahKey = PrayerId | 'jumuah';

export function sunnahKey(prayer: PrayerId, at: Date): SunnahKey {
  return prayer === 'dhuhr' && at.getDay() === 5 ? 'jumuah' : prayer;
}

/** Rak'ahs before and after (the larger number where two are narrated), for tests and summaries. */
export const RAWATIB: Record<PrayerId, { readonly before: number; readonly after: number }> = {
  fajr: { before: 2, after: 0 },
  dhuhr: { before: 4, after: 2 },
  asr: { before: 0, after: 0 },
  maghrib: { before: 0, after: 2 },
  isha: { before: 0, after: 2 },
};

/** Where the hadith of each line is in the app's encyclopedia, so its source opens it. */
export const SUNNAH_HADITH: Record<SunnahKey, string | null> = {
  fajr: '66400',
  dhuhr: '65715',
  jumuah: null,
  asr: '11252',
  maghrib: '65715',
  isha: '65715',
};

/**
 * The prayer whose regular sunnah the widgets name now (Mohamed, 21 Dec): from its adhan until the
 * next prayer, Fajr's only until sunrise; Asr has none. Before today's Fajr it is last night's Isha.
 */
export function sunnahNow(now: Date, today: DayTimes): SunnahKey | null {
  const t = now.getTime();
  if (t < today.fajr.getTime()) return 'isha';
  if (t < today.sunrise.getTime()) return 'fajr';
  if (t < today.dhuhr.getTime()) return null;
  if (t < today.asr.getTime()) return sunnahKey('dhuhr', now);
  if (t < today.maghrib.getTime()) return null;
  if (t < today.isha.getTime()) return 'maghrib';
  return 'isha';
}
