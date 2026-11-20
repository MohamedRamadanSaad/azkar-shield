/**
 * Prayer times, computed on the device with the Umm al-Qura method.
 * No network and no server: only the coordinates are needed.
 */
import { CalculationMethod, Coordinates as AdhanCoordinates, PrayerTimes } from 'adhan';
import type { CalcMethod, Coordinates, DayTimes, PrayerId, TimeId } from './types';

export const PRAYER_IDS: readonly PrayerId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const TIME_IDS: readonly TimeId[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

export const PRAYER_NAMES: Record<TimeId, string> = {
  fajr: 'الفجر',
  sunrise: 'الشروق',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

export type Offsets = Partial<Record<PrayerId, number>>;

/** Local calendar date at 12:00, to avoid edge effects around midnight/DST. */
export function middayOf(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

/** Times for the local calendar day containing `date`, with manual minute offsets applied. */
export const METHOD_NAMES: Record<CalcMethod, string> = {
  ummalqura: 'أم القرى',
  egyptian: 'الهيئة المصرية العامة للمساحة',
};

function paramsFor(method: CalcMethod) {
  return method === 'egyptian' ? CalculationMethod.Egyptian() : CalculationMethod.UmmAlQura();
}

export function computeDayTimes(date: Date, coords: Coordinates, offsets: Offsets = {}, method: CalcMethod = 'ummalqura'): DayTimes {
  const params = paramsFor(method);
  const pt = new PrayerTimes(
    new AdhanCoordinates(coords.latitude, coords.longitude),
    middayOf(date),
    params,
  );
  const shift = (d: Date, id: PrayerId) => new Date(d.getTime() + (offsets[id] ?? 0) * 60000);
  return {
    fajr: shift(pt.fajr, 'fajr'),
    sunrise: new Date(pt.sunrise.getTime()),
    dhuhr: shift(pt.dhuhr, 'dhuhr'),
    asr: shift(pt.asr, 'asr'),
    maghrib: shift(pt.maghrib, 'maghrib'),
    isha: shift(pt.isha, 'isha'),
  };
}

export interface NextPrayer {
  readonly id: PrayerId;
  readonly at: Date;
}

/** The next of the five prayers strictly after `now` (rolls over to tomorrow's Fajr). */
export function nextPrayer(now: Date, coords: Coordinates, offsets: Offsets = {}, method: CalcMethod = 'ummalqura'): NextPrayer {
  const today = computeDayTimes(now, coords, offsets, method);
  for (const id of PRAYER_IDS) {
    if (today[id].getTime() > now.getTime()) return { id, at: today[id] };
  }
  const tomorrow = computeDayTimes(addDays(now, 1), coords, offsets, method);
  return { id: 'fajr', at: tomorrow.fajr };
}
