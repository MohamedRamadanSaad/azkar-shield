/**
 * Hijri (Umm al-Qura) dates, read from the platform's ICU calendar so the app
 * matches the official Saudi calendar without bundling tables. Works offline.
 */

export interface HijriDate {
  readonly year: number;
  /** 1–12 (Muharram = 1). */
  readonly month: number;
  readonly day: number;
}

let formatter: Intl.DateTimeFormat | null = null;
function hijriFormatter(): Intl.DateTimeFormat {
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      timeZone: undefined,
    });
  }
  return formatter;
}

/** Umm al-Qura date of the local calendar day containing `date`. */
export function toHijri(date: Date): HijriDate {
  // Noon avoids any edge where a time-zone transition moves the day.
  const noon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const f = hijriFormatter();
  if (typeof f.formatToParts === 'function') {
    const parts = f.formatToParts(noon);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const year = get('year') || get('relatedYear');
    const month = get('month');
    const day = get('day');
    if (year && month && day) return { year, month, day };
  }
  // Fallback: "6/13/1448 AH" (month/day/year).
  const nums = f.format(noon).match(/\d+/g)?.map(Number) ?? [];
  const [month, day, year] = nums;
  return { year, month, day };
}

export function sameHijri(a: HijriDate, b: HijriDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
}

/** First Gregorian day of the Hijri month that contains `date`. */
export function hijriMonthStart(date: Date): Date {
  const h = toHijri(date);
  return addDays(date, -(h.day - 1));
}

/** Every Gregorian day (at noon) of the Hijri month containing `date`. */
export function hijriMonthDays(date: Date): Date[] {
  const start = hijriMonthStart(date);
  const { month } = toHijri(start);
  const days: Date[] = [];
  for (let d = start; toHijri(d).month === month && days.length < 31; d = addDays(d, 1)) days.push(d);
  return days;
}

/** The same position in the next (+1) or previous (−1) Hijri month. */
export function shiftHijriMonth(date: Date, delta: 1 | -1): Date {
  const start = hijriMonthStart(date);
  return delta === 1 ? addDays(start, hijriMonthDays(start).length) : hijriMonthStart(addDays(start, -1));
}

/** Gregorian date for a Hijri date (searches near an estimate; exact for the Umm al-Qura range). */
export function fromHijri(h: HijriDate): Date {
  // Mean Hijri epoch estimate, then walk to the exact day.
  const epoch = Date.UTC(622, 6, 16);
  const days = (h.year - 1) * 354.36707 + (h.month - 1) * 29.530589 + (h.day - 1);
  const est = new Date(epoch + days * 86400000);
  let d = new Date(est.getUTCFullYear(), est.getUTCMonth(), est.getUTCDate(), 12);
  for (let i = 0; i < 6; i += 1) {
    const cur = toHijri(d);
    const diff = (h.year - cur.year) * 354 + (h.month - cur.month) * 29.5 + (h.day - cur.day);
    if (Math.abs(diff) < 0.5) return d;
    d = addDays(d, Math.round(diff));
  }
  return d;
}
