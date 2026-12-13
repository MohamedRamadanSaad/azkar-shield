/**
 * The regular sunnah prayers (السنن الرواتب) around each obligatory prayer, said in a toast after
 * each adhan (Mohamed, 13 Dec). Twelve rak'ahs a day, from the hadith of Umm Habiba رضي الله عنها:
 * «من صلى اثنتي عشرة ركعة في يوم وليلة بُني له بهن بيت في الجنة» (Muslim 728), detailed by
 * al-Tirmidhi (415): four before Dhuhr and two after it, two after Maghrib, two after Isha and
 * two before Fajr. Asr has no regular sunnah.
 */
import type { PrayerId } from './types';

export interface Sunnah {
  /** Rak'ahs before the prayer and after it (0: none). */
  readonly before: number;
  readonly after: number;
}

export const RAWATIB: Record<PrayerId, Sunnah> = {
  fajr: { before: 2, after: 0 },
  dhuhr: { before: 4, after: 2 },
  asr: { before: 0, after: 0 },
  maghrib: { before: 0, after: 2 },
  isha: { before: 0, after: 2 },
};

/** The source line shown with it. */
export const RAWATIB_SOURCE = 'حديث أم حبيبة رضي الله عنها، رواه مسلم والترمذي';
