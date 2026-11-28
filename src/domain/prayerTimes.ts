/**
 * Prayer times, computed on the device with the chosen convention.
 * No network and no server: only the coordinates are needed.
 */
import { CalculationMethod, CalculationParameters, Coordinates as AdhanCoordinates, PrayerTimes } from 'adhan';
import { toHijri } from './hijri';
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

/**
 * The conventions offered. `fajr`/`isha` are the sun's depth below the horizon;
 * `ishaMinutes` is a fixed time after Maghrib instead (Umm al-Qura, Qatar).
 */
export interface MethodInfo {
  readonly id: CalcMethod;
  readonly fajr: number;
  readonly isha: number | null;
  readonly ishaMinutes: number | null;
}

const ADHAN: Record<CalcMethod, () => CalculationParameters> = {
  ummalqura: () => CalculationMethod.UmmAlQura(),
  egyptian: () => CalculationMethod.Egyptian(),
  mwl: () => CalculationMethod.MuslimWorldLeague(),
  // France: the UOIF (Musulmans de France) 12°, the 15° many mosques use, and 18° (Grande Mosquée de Paris).
  uoif: () => angles(12, 12),
  france15: () => angles(15, 15),
  paris18: () => angles(18, 18),
  turkey: () => CalculationMethod.Turkey(),
  karachi: () => CalculationMethod.Karachi(),
  isna: () => CalculationMethod.NorthAmerica(),
  dubai: () => CalculationMethod.Dubai(),
  kuwait: () => CalculationMethod.Kuwait(),
  qatar: () => CalculationMethod.Qatar(),
  singapore: () => CalculationMethod.Singapore(),
  moonsighting: () => CalculationMethod.MoonsightingCommittee(),
};

function angles(fajr: number, isha: number): CalculationParameters {
  const p = CalculationMethod.Other();
  p.fajrAngle = fajr;
  p.ishaAngle = isha;
  return p;
}

/** In the order shown in settings: the Gulf and Egypt, then Europe, then the rest. */
export const METHODS: readonly MethodInfo[] = (Object.keys(ADHAN) as CalcMethod[]).map((id) => {
  const p = ADHAN[id]();
  return { id, fajr: p.fajrAngle, isha: p.ishaInterval ? null : p.ishaAngle, ishaMinutes: p.ishaInterval || null };
});

export function isCalcMethod(x: unknown): x is CalcMethod {
  return typeof x === 'string' && Object.prototype.hasOwnProperty.call(ADHAN, x);
}

/**
 * Parameters for a day. Umm al-Qura sets Isha two hours after Maghrib in
 * Ramadan instead of an hour and a half.
 *
 * High latitudes keep adhan's default (middle of the night when the sun never
 * reaches the angle, as in Germany in June): the "seventh of the night" rule
 * would also move Fajr when the angle is reached, so Paris at 12° would show
 * 04:40 in June where French calendars show about 03:50.
 */
function paramsFor(method: CalcMethod, date: Date): CalculationParameters {
  const p = ADHAN[method]();
  if (method === 'ummalqura' && toHijri(date).month === 9) p.ishaInterval = 120;
  return p;
}

/** Times for the local calendar day containing `date`, with manual minute offsets applied. */
export function computeDayTimes(date: Date, coords: Coordinates, offsets: Offsets = {}, method: CalcMethod = 'ummalqura'): DayTimes {
  const at = new AdhanCoordinates(coords.latitude, coords.longitude);
  const day = middayOf(date);
  const pt = new PrayerTimes(at, day, paramsFor(method, day));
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
