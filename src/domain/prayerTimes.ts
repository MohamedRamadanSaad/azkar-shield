/**
 * Prayer times, computed on the device with the chosen convention.
 * No network and no server: only the coordinates are needed.
 */
import { CalculationMethod, CalculationParameters, Coordinates as AdhanCoordinates, Madhab, PrayerTimes } from 'adhan';
import { toHijri } from './hijri';
import type { AsrSchool, CalcMethod, Coordinates, DayTimes, PrayerId, TimeId } from './types';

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
  // France: the three angles in use there (12°, 15° and 18°), named by number, not by body.
  france12: () => angles(12, 12),
  france15: () => angles(15, 15),
  france18: () => angles(18, 18),
  // Germany: the Muslim World League's angles, which most mosque calendars there use.
  germany: () => CalculationMethod.MuslimWorldLeague(),
  // Portugal: as the Lisbon Central Mosque's timetables (Comunidade Islâmica de Lisboa):
  // Fajr at 18°, Dhuhr 5 minutes after noon, Maghrib 3 minutes after sunset, Isha 77 minutes after Maghrib.
  portugal: () => {
    const p = angles(18, 0);
    p.ishaInterval = 80;
    p.methodAdjustments = { ...p.methodAdjustments, fajr: 1, dhuhr: 5, maghrib: 3 };
    return p;
  },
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
  // Isha's interval runs from sunset; shown from Maghrib, as people read it.
  return { id, fajr: p.fajrAngle, isha: p.ishaInterval ? null : p.ishaAngle, ishaMinutes: p.ishaInterval ? p.ishaInterval - (p.methodAdjustments.maghrib ?? 0) : null };
});

/** Ids used by earlier versions, kept so a saved choice survives the renaming. */
export const RENAMED_METHODS: Readonly<Record<string, CalcMethod>> = { uoif: 'france12', paris18: 'france18' };

export function isCalcMethod(x: unknown): x is CalcMethod {
  return typeof x === 'string' && Object.prototype.hasOwnProperty.call(ADHAN, x);
}

/**
 * When Asr begins: at a shadow of one length (Malik, ash-Shafi'i, Ahmad) or two (Abu Hanifa). Most mosques
 * of Pakistan, India, Bangladesh and Afghanistan, whose method is Karachi's, call it at two; choosing a
 * place there sets it, and the settings change it.
 */
export const asrOf = (method: CalcMethod): AsrSchool => (method === 'karachi' ? 'hanafi' : 'standard');
/** After a new place: only another method brings its own Asr, so refreshing the place never undoes what the user chose. */
export const asrAfter = (s: { readonly method: CalcMethod; readonly asr: AsrSchool }, method?: CalcMethod): AsrSchool => (method && method !== s.method ? asrOf(method) : s.asr);

/**
 * Parameters for a day. Umm al-Qura sets Isha two hours after Maghrib in
 * Ramadan instead of an hour and a half.
 *
 * High latitudes keep adhan's default (middle of the night when the sun never
 * reaches the angle, as in Germany in June): the "seventh of the night" rule
 * would also move Fajr when the angle is reached, so Paris at 12° would show
 * 04:40 in June where French calendars show about 03:50.
 */
function paramsFor(method: CalcMethod, date: Date, asr: AsrSchool): CalculationParameters {
  const p = ADHAN[method]();
  if (asr === 'hanafi') p.madhab = Madhab.Hanafi;
  if (method === 'ummalqura' && toHijri(date).month === 9) p.ishaInterval = 120;
  return p;
}

/** Times for the local calendar day containing `date`, with manual minute offsets applied. */
export function computeDayTimes(date: Date, coords: Coordinates, offsets: Offsets = {}, method: CalcMethod = 'ummalqura', asr: AsrSchool = 'standard'): DayTimes {
  const at = new AdhanCoordinates(coords.latitude, coords.longitude);
  const day = middayOf(date);
  const pt = new PrayerTimes(at, day, paramsFor(method, day, asr));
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
export function nextPrayer(now: Date, coords: Coordinates, offsets: Offsets = {}, method: CalcMethod = 'ummalqura', asr: AsrSchool = 'standard'): NextPrayer {
  const today = computeDayTimes(now, coords, offsets, method, asr);
  for (const id of PRAYER_IDS) {
    if (today[id].getTime() > now.getTime()) return { id, at: today[id] };
  }
  const tomorrow = computeDayTimes(addDays(now, 1), coords, offsets, method, asr);
  return { id: 'fajr', at: tomorrow.fajr };
}
