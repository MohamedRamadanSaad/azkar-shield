/**
 * Number, time and date formatting for each language. Arabic uses Arabic-Indic
 * digits and no « · » separators (the dot reads like the digit zero «٠»).
 */
import { toHijri } from '../domain/hijri';
import { isRtl, type Lang } from '../domain/types';
import { toArabicDigits, toWesternDigits } from '../domain/arabic';

/**
 * A typed count shown in the app's digits: the keypad sends Western digits,
 * so the text is kept as digits only and shown the way the language writes them.
 */
/** Joins two parts of a line: Arabic and Urdu use their comma, since «·» reads like the digit zero there. */
export const listSep = (lang: Lang): string => (isRtl(lang) ? '، ' : ' · ');
/** The comma of the language, with its space. */
export const comma = (lang: Lang): string => (isRtl(lang) ? '، ' : ', ');

export function inLangDigits(typed: string, num: (n: string) => string): string {
  const western = toWesternDigits(typed).replace(/\D/g, '');
  return western === '' ? '' : num(western);
}

const arDigits = toArabicDigits;

export const HIJRI_MONTHS: Record<Lang, readonly string[]> = {
  ar: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
  en: ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Akhir', 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhu al-Qadah', 'Dhu al-Hijjah'],
  fr: ['Mouharram', 'Safar', 'Rabi’ al-Awwal', 'Rabi’ al-Akhir', 'Joumada al-Oula', 'Joumada al-Akhira', 'Rajab', 'Chaabane', 'Ramadan', 'Chawwal', 'Dhou al-Qi’da', 'Dhou al-Hijja'],
  de: ['Muharram', 'Safar', 'Rabi’ al-Awwal', 'Rabi’ al-Achir', 'Dschumada al-Ula', 'Dschumada al-Achira', 'Radschab', 'Scha’ban', 'Ramadan', 'Schawwal', 'Dhul-Qa’da', 'Dhul-Hiddscha'],
  pt: ['Muharram', 'Safar', 'Rabi’ al-Awwal', 'Rabi’ al-Akhir', 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', 'Sha’ban', 'Ramadão', 'Shawwal', 'Dhul-Qa’dah', 'Dhul-Hijjah'],
  ur: ['محرم', 'صفر', 'ربیع الاول', 'ربیع الثانی', 'جمادی الاولیٰ', 'جمادی الثانیہ', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذوالقعدہ', 'ذوالحجہ'],
};

export const GREG_MONTHS: Record<Lang, readonly string[]> = {
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  pt: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
  ur: ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'],
};

/** Sunday-first, matching Date.getDay(). */
export const WEEKDAYS: Record<Lang, readonly string[]> = {
  ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  fr: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
  de: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
  pt: ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'],
  ur: ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'],
};
export const WEEKDAYS_SHORT: Record<Lang, readonly string[]> = {
  ar: ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  fr: ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'],
  de: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  pt: ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'],
  ur: ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'],
};

/** Era suffixes shown beside day numbers: «هـ» for Hijri, «م» for Gregorian. */
export const ERA: Record<Lang, { hijri: string; greg: string }> = {
  ar: { hijri: 'هـ', greg: 'م' },
  en: { hijri: 'AH', greg: 'AD' },
  fr: { hijri: 'H', greg: 'apr. J.-C.' },
  de: { hijri: 'n. H.', greg: 'n. Chr.' },
  pt: { hijri: 'H', greg: 'd.C.' },
  ur: { hijri: 'ھ', greg: 'ء' },
};

/** Era marks short enough for a calendar day cell (H = Hijri, G = Gregorian beside the calendar switch). */
export const ERA_SHORT: Record<Lang, { hijri: string; greg: string }> = {
  ar: ERA.ar,
  en: ERA.en,
  fr: { hijri: 'H', greg: 'G' },
  de: { hijri: 'H', greg: 'G' },
  pt: { hijri: 'H', greg: 'G' },
  ur: { hijri: 'ھ', greg: 'ء' },
};

export interface Fmt {
  readonly lang: Lang;
  num(n: number | string): string;
  percent(n: number): string;
  /** 12-hour clock: «٤:٥١ ص» / "4:51 AM". */
  clock(d: Date): string;
  /** Remaining time in words, floored to the minute so it agrees with the h:mm:ss clock. */
  countdown(fromMs: number, toMs: number): string;
  /** Remaining time as h:mm:ss (mm:ss in the last hour). */
  countdownClock(fromMs: number, toMs: number): string;
  /** «٣ مرات» / "3 times". */
  times(n: number): string;
  /** «يومين» / "2 days". */
  days(n: number): string;
  weekday(d: Date): string;
  /** «الاثنين، ٢٣ نوفمبر» / "Monday, 23 November". */
  gregorian(d: Date): string;
  /** «٢٣ نوفمبر ٢٠٢٦ م». */
  gregorianFull(d: Date): string;
  /** «٢٣ نوفمبر», the day and month alone (the widgets' short date). */
  dayMonth(d: Date): string;
  /** «السبت، ١٢ ديسمبر ٢٠٢٦ م» (the home screen, Mohamed 12 Dec). */
  gregorianYear(d: Date): string;
  /** «١٣ جمادى الآخرة ١٤٤٨ هـ». */
  hijri(d: Date): string;
  /** «١٣ جمادى الآخرة». */
  hijriShort(d: Date): string;
  /** «٥ من ١٥». */
  outOf(done: number, total: number): string;
  /** A length of time: «١٢ د ٣٠ ث», «١ س ٥ د» / "12 min 30 s", "1 h 5 min". */
  duration(ms: number): string;
}

function durationParts(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function clockParts(fromMs: number, toMs: number) {
  const total = Math.max(0, Math.floor((toMs - fromMs) / 1000));
  return { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: total % 60, totalMin: Math.floor(total / 60) };
}

const arabic: Fmt = {
  lang: 'ar',
  num: arDigits,
  percent: (n) => `${arDigits(Math.round(n))}٪`,
  clock(d) {
    const h = d.getHours();
    return `${arDigits(h % 12 === 0 ? 12 : h % 12)}:${arDigits(pad2(d.getMinutes()))} ${h < 12 ? 'ص' : 'م'}`;
  },
  countdown(fromMs, toMs) {
    const { h, m, totalMin } = clockParts(fromMs, toMs);
    if (totalMin === 0) return toMs > fromMs ? 'بعد أقل من دقيقة' : 'الآن';
    const parts: string[] = [];
    if (h > 0) parts.push(h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h <= 10 ? `${arDigits(h)} ساعات` : `${arDigits(h)} ساعة`);
    if (m > 0) parts.push(m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : m <= 10 ? `${arDigits(m)} دقائق` : `${arDigits(m)} دقيقة`);
    return `بعد ${parts.join(' و')}`;
  },
  countdownClock(fromMs, toMs) {
    const { h, m, s } = clockParts(fromMs, toMs);
    // No leading «٠:» in the last hour: the Arabic zero reads like a dot.
    return arDigits(h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`);
  },
  times: (n) => (n === 1 ? 'مرة' : n === 2 ? 'مرتين' : n <= 10 ? `${arDigits(n)} مرات` : `${arDigits(n)} مرة`),
  days: (n) => (n === 0 ? 'اليوم' : n === 1 ? 'يوم' : n === 2 ? 'يومين' : n <= 10 ? `${arDigits(n)} أيام` : `${arDigits(n)} يومًا`),
  weekday: (d) => WEEKDAYS.ar[d.getDay()],
  gregorian: (d) => `${WEEKDAYS.ar[d.getDay()]}، ${arDigits(d.getDate())} ${GREG_MONTHS.ar[d.getMonth()]}`,
  gregorianFull: (d) => `${arDigits(d.getDate())} ${GREG_MONTHS.ar[d.getMonth()]} ${arDigits(d.getFullYear())} م`,
  dayMonth: (d) => `${arDigits(d.getDate())} ${GREG_MONTHS.ar[d.getMonth()]}`,
  gregorianYear: (d) => `${WEEKDAYS.ar[d.getDay()]}، ${arDigits(d.getDate())} ${GREG_MONTHS.ar[d.getMonth()]} ${arDigits(d.getFullYear())} م`,
  hijri(d) {
    const h = toHijri(d);
    return `${arDigits(h.day)} ${HIJRI_MONTHS.ar[h.month - 1]} ${arDigits(h.year)} هـ`;
  },
  hijriShort(d) {
    const h = toHijri(d);
    return `${arDigits(h.day)} ${HIJRI_MONTHS.ar[h.month - 1]}`;
  },
  outOf: (a, b) => `${arDigits(a)} من ${arDigits(b)}`,
  duration(ms) {
    const { h, m, s } = durationParts(ms);
    if (h > 0) return m > 0 ? `${arDigits(h)} س ${arDigits(m)} د` : `${arDigits(h)} س`;
    if (m > 0) return s > 0 ? `${arDigits(m)} د ${arDigits(s)} ث` : `${arDigits(m)} د`;
    return `${arDigits(s)} ث`;
  },
};

const english: Fmt = {
  lang: 'en',
  num: (n) => String(n),
  percent: (n) => `${Math.round(n)}%`,
  clock(d) {
    const h = d.getHours();
    return `${h % 12 === 0 ? 12 : h % 12}:${pad2(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
  },
  countdown(fromMs, toMs) {
    const { h, m, totalMin } = clockParts(fromMs, toMs);
    if (totalMin === 0) return toMs > fromMs ? 'in under a minute' : 'now';
    const parts: string[] = [];
    if (h > 0) parts.push(`${h} h`);
    if (m > 0) parts.push(`${m} min`);
    return `in ${parts.join(' ')}`;
  },
  countdownClock(fromMs, toMs) {
    const { h, m, s } = clockParts(fromMs, toMs);
    return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
  },
  times: (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`),
  days: (n) => (n === 0 ? 'today' : n === 1 ? '1 day' : `${n} days`),
  weekday: (d) => WEEKDAYS.en[d.getDay()],
  gregorian: (d) => `${WEEKDAYS.en[d.getDay()]}, ${d.getDate()} ${GREG_MONTHS.en[d.getMonth()]}`,
  gregorianFull: (d) => `${d.getDate()} ${GREG_MONTHS.en[d.getMonth()]} ${d.getFullYear()} AD`,
  dayMonth: (d) => `${d.getDate()} ${GREG_MONTHS.en[d.getMonth()]}`,
  gregorianYear: (d) => `${WEEKDAYS.en[d.getDay()]}, ${d.getDate()} ${GREG_MONTHS.en[d.getMonth()]} ${d.getFullYear()}`,
  hijri(d) {
    const h = toHijri(d);
    return `${h.day} ${HIJRI_MONTHS.en[h.month - 1]} ${h.year} AH`;
  },
  hijriShort(d) {
    const h = toHijri(d);
    return `${h.day} ${HIJRI_MONTHS.en[h.month - 1]}`;
  },
  outOf: (a, b) => `${a} of ${b}`,
  duration(ms) {
    const { h, m, s } = durationParts(ms);
    if (h > 0) return m > 0 ? `${h} h ${m} min` : `${h} h`;
    if (m > 0) return s > 0 ? `${m} min ${s} s` : `${m} min`;
    return `${s} s`;
  },
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const clock24 = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const plainClock = (fromMs: number, toMs: number) => {
  const { h, m, s } = clockParts(fromMs, toMs);
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
};

/** French: 24-hour clock, «samedi 28 novembre», non-breaking spaces before %. */
const french: Fmt = {
  lang: 'fr',
  num: (n) => String(n),
  percent: (n) => `${Math.round(n)}\u00A0%`,
  clock: clock24,
  countdown(fromMs, toMs) {
    const { h, m, totalMin } = clockParts(fromMs, toMs);
    if (totalMin === 0) return toMs > fromMs ? 'dans moins d’une minute' : 'maintenant';
    const parts: string[] = [];
    if (h > 0) parts.push(`${h} h`);
    if (m > 0) parts.push(`${m} min`);
    return `dans ${parts.join(' ')}`;
  },
  countdownClock: plainClock,
  times: (n) => (n === 1 ? 'une fois' : `${n} fois`),
  days: (n) => (n === 0 ? 'aujourd’hui' : n === 1 ? '1 jour' : `${n} jours`),
  weekday: (d) => WEEKDAYS.fr[d.getDay()],
  gregorian: (d) => `${cap(WEEKDAYS.fr[d.getDay()])} ${d.getDate() === 1 ? '1er' : d.getDate()} ${GREG_MONTHS.fr[d.getMonth()]}`,
  gregorianFull: (d) => `${d.getDate() === 1 ? '1er' : d.getDate()} ${GREG_MONTHS.fr[d.getMonth()]} ${d.getFullYear()}`,
  dayMonth: (d) => `${d.getDate() === 1 ? '1er' : d.getDate()} ${GREG_MONTHS.fr[d.getMonth()]}`,
  gregorianYear: (d) => `${cap(WEEKDAYS.fr[d.getDay()])} ${d.getDate() === 1 ? '1er' : d.getDate()} ${GREG_MONTHS.fr[d.getMonth()]} ${d.getFullYear()}`,
  hijri(d) {
    const h = toHijri(d);
    return `${h.day} ${HIJRI_MONTHS.fr[h.month - 1]} ${h.year} H`;
  },
  hijriShort(d) {
    const h = toHijri(d);
    return `${h.day} ${HIJRI_MONTHS.fr[h.month - 1]}`;
  },
  outOf: (a, b) => `${a} sur ${b}`,
  duration(ms) {
    const { h, m, s } = durationParts(ms);
    if (h > 0) return m > 0 ? `${h} h ${m} min` : `${h} h`;
    if (m > 0) return s > 0 ? `${m} min ${s} s` : `${m} min`;
    return `${s} s`;
  },
};

/** German: 24-hour clock, «Samstag, 28. November». */
const german: Fmt = {
  lang: 'de',
  num: (n) => String(n),
  percent: (n) => `${Math.round(n)}\u00A0%`,
  clock: clock24,
  countdown(fromMs, toMs) {
    const { h, m, totalMin } = clockParts(fromMs, toMs);
    if (totalMin === 0) return toMs > fromMs ? 'in weniger als einer Minute' : 'jetzt';
    const parts: string[] = [];
    if (h > 0) parts.push(`${h} Std.`);
    if (m > 0) parts.push(`${m} Min.`);
    return `in ${parts.join(' ')}`;
  },
  countdownClock: plainClock,
  times: (n) => (n === 1 ? 'einmal' : `${n}-mal`),
  days: (n) => (n === 0 ? 'heute' : n === 1 ? '1 Tag' : `${n} Tage`),
  weekday: (d) => WEEKDAYS.de[d.getDay()],
  gregorian: (d) => `${WEEKDAYS.de[d.getDay()]}, ${d.getDate()}. ${GREG_MONTHS.de[d.getMonth()]}`,
  gregorianFull: (d) => `${d.getDate()}. ${GREG_MONTHS.de[d.getMonth()]} ${d.getFullYear()}`,
  dayMonth: (d) => `${d.getDate()}. ${GREG_MONTHS.de[d.getMonth()]}`,
  gregorianYear: (d) => `${WEEKDAYS.de[d.getDay()]}, ${d.getDate()}. ${GREG_MONTHS.de[d.getMonth()]} ${d.getFullYear()}`,
  hijri(d) {
    const h = toHijri(d);
    return `${h.day}. ${HIJRI_MONTHS.de[h.month - 1]} ${h.year} n. H.`;
  },
  hijriShort(d) {
    const h = toHijri(d);
    return `${h.day}. ${HIJRI_MONTHS.de[h.month - 1]}`;
  },
  outOf: (a, b) => `${a} von ${b}`,
  duration(ms) {
    const { h, m, s } = durationParts(ms);
    if (h > 0) return m > 0 ? `${h} Std. ${m} Min.` : `${h} Std.`;
    if (m > 0) return s > 0 ? `${m} Min. ${s} Sek.` : `${m} Min.`;
    return `${s} Sek.`;
  },
};

/** European Portuguese: 24-hour clock, «sábado, 28 de novembro». */
const portuguese: Fmt = {
  lang: 'pt',
  num: (n) => String(n),
  percent: (n) => `${Math.round(n)}%`,
  clock: clock24,
  countdown(fromMs, toMs) {
    const { h, m, totalMin } = clockParts(fromMs, toMs);
    if (totalMin === 0) return toMs > fromMs ? 'daqui a menos de um minuto' : 'agora';
    const parts: string[] = [];
    if (h > 0) parts.push(`${h} h`);
    if (m > 0) parts.push(`${m} min`);
    return `daqui a ${parts.join(' ')}`;
  },
  countdownClock: plainClock,
  times: (n) => (n === 1 ? 'uma vez' : `${n} vezes`),
  days: (n) => (n === 0 ? 'hoje' : n === 1 ? '1 dia' : `${n} dias`),
  weekday: (d) => WEEKDAYS.pt[d.getDay()],
  gregorian: (d) => `${cap(WEEKDAYS.pt[d.getDay()])}, ${d.getDate()} de ${GREG_MONTHS.pt[d.getMonth()]}`,
  gregorianFull: (d) => `${d.getDate()} de ${GREG_MONTHS.pt[d.getMonth()]} de ${d.getFullYear()}`,
  dayMonth: (d) => `${d.getDate()} de ${GREG_MONTHS.pt[d.getMonth()]}`,
  gregorianYear: (d) => `${cap(WEEKDAYS.pt[d.getDay()])}, ${d.getDate()} de ${GREG_MONTHS.pt[d.getMonth()]} de ${d.getFullYear()}`,
  hijri(d) {
    const h = toHijri(d);
    return `${h.day} de ${HIJRI_MONTHS.pt[h.month - 1]} de ${h.year} H`;
  },
  hijriShort(d) {
    const h = toHijri(d);
    return `${h.day} de ${HIJRI_MONTHS.pt[h.month - 1]}`;
  },
  outOf: (a, b) => `${a} de ${b}`,
  duration(ms) {
    const { h, m, s } = durationParts(ms);
    if (h > 0) return m > 0 ? `${h} h ${m} min` : `${h} h`;
    if (m > 0) return s > 0 ? `${m} min ${s} s` : `${m} min`;
    return `${s} s`;
  },
};

/** Urdu: Western digits, as most phones in Pakistan and India show them; «پیر، 23 نومبر», «13 جمادی الثانیہ 1448ھ». */
const urdu: Fmt = {
  lang: 'ur',
  num: (n) => String(n),
  percent: (n) => `${Math.round(n)}%`,
  clock: english.clock,
  countdown(fromMs, toMs) {
    const { h, m, totalMin } = clockParts(fromMs, toMs);
    if (totalMin === 0) return toMs > fromMs ? 'ایک منٹ سے کم میں' : 'ابھی';
    const parts: string[] = [];
    if (h > 0) parts.push(h === 1 ? '1 گھنٹہ' : `${h} گھنٹے`);
    if (m > 0) parts.push(`${m} منٹ`);
    return `${parts.join(' ')} بعد`;
  },
  countdownClock: plainClock,
  times: (n) => (n === 1 ? 'ایک بار' : `${n} بار`),
  days: (n) => (n === 0 ? 'آج' : `${n} دن`),
  weekday: (d) => WEEKDAYS.ur[d.getDay()],
  gregorian: (d) => `${WEEKDAYS.ur[d.getDay()]}، ${d.getDate()} ${GREG_MONTHS.ur[d.getMonth()]}`,
  gregorianFull: (d) => `${d.getDate()} ${GREG_MONTHS.ur[d.getMonth()]} ${d.getFullYear()}ء`,
  dayMonth: (d) => `${d.getDate()} ${GREG_MONTHS.ur[d.getMonth()]}`,
  gregorianYear: (d) => `${WEEKDAYS.ur[d.getDay()]}، ${d.getDate()} ${GREG_MONTHS.ur[d.getMonth()]} ${d.getFullYear()}ء`,
  hijri(d) {
    const h = toHijri(d);
    return `${h.day} ${HIJRI_MONTHS.ur[h.month - 1]} ${h.year}ھ`;
  },
  hijriShort(d) {
    const h = toHijri(d);
    return `${h.day} ${HIJRI_MONTHS.ur[h.month - 1]}`;
  },
  outOf: (a, b) => `${b} میں سے ${a}`,
  duration(ms) {
    const { h, m, s } = durationParts(ms);
    if (h > 0) return m > 0 ? `${h} گھنٹے ${m} منٹ` : `${h} گھنٹے`;
    if (m > 0) return s > 0 ? `${m} منٹ ${s} سیکنڈ` : `${m} منٹ`;
    return `${s} سیکنڈ`;
  },
};

export const FORMATTERS: Record<Lang, Fmt> = { ar: arabic, en: english, fr: french, de: german, pt: portuguese, ur: urdu };
export const fmt = (lang: Lang): Fmt => FORMATTERS[lang] ?? arabic;

/** «١:٠٨», and «١:٠٢:٣٠» from an hour on. */
export function minSec(secs: number, num: (n: number) => string): string {
  const all = Math.max(0, Math.floor(secs));
  const two = (n: number) => (n < 10 ? `${num(0)}${num(n)}` : num(n));
  const [h, m, s] = [Math.floor(all / 3600), Math.floor(all / 60) % 60, all % 60];
  return h ? `${num(h)}:${two(m)}:${two(s)}` : `${num(m)}:${two(s)}`;
}
