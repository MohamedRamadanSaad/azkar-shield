/**
 * Islamic occasions and recommended fasting days, computed from the Umm
 * al-Qura date of each day. Works offline; announced moon sightings that differ
 * from Umm al-Qura are not reflected.
 */
import { EVENT_NAMES_DE } from '../i18n/extra.de';
import { EVENT_NAMES_FR } from '../i18n/extra.fr';
import { EVENT_NAMES_PT } from '../i18n/extra.pt';
import { EVENT_NAMES_UR } from '../i18n/extra.ur';
import { addDays, toHijri, type HijriDate } from './hijri';
import type { Lang } from './types';

/** Colour family: occasion (gold), recommended fast (accent), the white days (sapphire), a weekly sunnah (green). */
export type EventKind = 'occasion' | 'fast' | 'white' | 'sunnah';

export interface IslamicEvent {
  readonly id: string;
  readonly kind: EventKind;
  readonly name: Readonly<Record<Lang, string>>;
}

const E = (id: string, kind: EventKind, ar: string, en: string): IslamicEvent => ({ id, kind, name: { ar, en, fr: EVENT_NAMES_FR[id] ?? en, de: EVENT_NAMES_DE[id] ?? en, pt: EVENT_NAMES_PT[id] ?? en, ur: EVENT_NAMES_UR[id] ?? ar } });

const MUHARRAM = 1;
const RAMADAN = 9;
const SHAWWAL = 10;
const DHUL_HIJJAH = 12;

/** Days on which fasting is forbidden: both Eids and the days of Tashreeq. */
export function isForbiddenFast(h: HijriDate): boolean {
  return (h.month === SHAWWAL && h.day === 1) || (h.month === DHUL_HIJJAH && h.day >= 10 && h.day <= 13);
}

/** Occasions and fasting days for one Gregorian day. */
export function eventsOn(date: Date): IslamicEvent[] {
  const h = toHijri(date);
  const out: IslamicEvent[] = [];
  const forbidden = isForbiddenFast(h);

  // Occasions.
  if (h.month === MUHARRAM && h.day === 1) out.push(E('new-year', 'occasion', 'رأس السنة الهجرية', 'Islamic New Year'));
  if (h.month === RAMADAN && h.day === 1) out.push(E('ramadan', 'occasion', 'أول رمضان', 'First day of Ramadan'));
  if (h.month === RAMADAN && h.day >= 21) out.push(E('last-ten', 'occasion', 'العشر الأواخر من رمضان', 'Last ten nights of Ramadan'));
  if (h.month === SHAWWAL && h.day === 1) out.push(E('eid-fitr', 'occasion', 'عيد الفطر', 'Eid al-Fitr'));
  if (h.month === DHUL_HIJJAH && h.day <= 7) out.push(E('first-ten', 'occasion', 'العشر من ذي الحجة', 'First ten days of Dhul Hijjah'));
  if (h.month === DHUL_HIJJAH && h.day === 8) out.push(E('tarwiyah', 'occasion', 'يوم التروية', 'Day of Tarwiyah'));
  if (h.month === DHUL_HIJJAH && h.day === 9) out.push(E('arafah', 'occasion', 'يوم عرفة', 'Day of Arafah'));
  if (h.month === DHUL_HIJJAH && h.day === 10) out.push(E('eid-adha', 'occasion', 'عيد الأضحى', 'Eid al-Adha'));
  if (h.month === DHUL_HIJJAH && h.day >= 11 && h.day <= 13) out.push(E('tashreeq', 'occasion', 'أيام التشريق', 'Days of Tashreeq'));

  // Friday: reading Surat al-Kahf (Mohamed, 12 Dec).
  if (date.getDay() === 5) out.push(E('kahf', 'sunnah', 'قراءة سورة الكهف', 'Reading Surat al-Kahf'));

  // Recommended fasts (never on forbidden days, and Ramadan is already obligatory).
  if (!forbidden && h.month !== RAMADAN) {
    if (h.month === DHUL_HIJJAH && h.day === 9) out.push(E('fast-arafah', 'fast', 'صيام يوم عرفة', 'Fasting the Day of Arafah'));
    if (h.month === MUHARRAM && h.day === 9) out.push(E('tasua', 'fast', 'صيام تاسوعاء', 'Fasting Tasua'));
    if (h.month === MUHARRAM && h.day === 10) out.push(E('ashura', 'fast', 'صيام عاشوراء', 'Fasting Ashura'));
    if (h.month === SHAWWAL && h.day >= 2 && h.day <= 7) out.push(E('six-shawwal', 'fast', 'ست من شوال', 'Six days of Shawwal'));
    const wd = date.getDay();
    if (wd === 1) out.push(E('monday', 'fast', 'صيام يوم الاثنين', 'Monday fast'));
    if (wd === 4) out.push(E('thursday', 'fast', 'صيام يوم الخميس', 'Thursday fast'));
    if (h.day >= 13 && h.day <= 15) {
      const n = h.day - 12;
      const ar = ['الأول', 'الثاني', 'الثالث'][n - 1];
      out.push(E(`white-${n}`, 'white', `صيام أيام البيض (اليوم ${ar})`, `White days fast (day ${n})`));
    }
  }
  return out;
}

export interface DatedEvent {
  readonly date: Date;
  readonly event: IslamicEvent;
}

/** Events in [from, from + days), in date order. */
export function eventsBetween(from: Date, days: number): DatedEvent[] {
  const out: DatedEvent[] = [];
  for (let i = 0; i < days; i += 1) {
    const d = addDays(from, i);
    for (const event of eventsOn(d)) out.push({ date: d, event });
  }
  return out;
}

/**
 * The next notable occasion (not the weekly or monthly fasts) on or after
 * `from`, with the number of days until it. Looks up to a year ahead.
 */
export function nextOccasion(from: Date): { date: Date; event: IslamicEvent; daysUntil: number } | null {
  for (let i = 0; i <= 360; i += 1) {
    const d = addDays(from, i);
    const occ = eventsOn(d).find((e) => e.kind === 'occasion' || e.id === 'ashura' || e.id === 'fast-arafah');
    if (occ) return { date: d, event: occ, daysUntil: i };
  }
  return null;
}
