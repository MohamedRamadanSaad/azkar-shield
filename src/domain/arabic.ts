/** Arabic presentation helpers: digits, clock times, durations, Hijri date. */

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Converts Western digits in any value to Arabic-Indic digits. */
export function toArabicDigits(value: number | string): string {
  return String(value).replace(/[0-9]/g, (d) => ARABIC_DIGITS[Number(d)]);
}

/** Converts Arabic-Indic digits (as typed on an Arabic keypad) to Western digits; other characters stay. */
export function toWesternDigits(value: string): string {
  return value.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/** Like toWesternDigits, and Persian digits (۰–۹, as some keyboards type them) too. */
export function toWesternDigitsAny(value: string): string {
  return toWesternDigits(value).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** 12-hour clock in Arabic: "٤:٥١ ص" / "٢:٤٤ م". Uses the device time zone. */
export function formatClock(date: Date): string {
  const h24 = date.getHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${toArabicDigits(h12)}:${toArabicDigits(mm)} ${h24 < 12 ? 'ص' : 'م'}`;
}

/** Remaining time phrase: "بعد ٣٨ دقيقة", "بعد ساعتين و٥ دقائق", "الآن". */
export function formatCountdown(fromMs: number, toMs: number): string {
  const totalMin = Math.max(0, Math.ceil((toMs - fromMs) / 60000));
  if (totalMin === 0) return 'الآن';
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(hoursPhrase(h));
  if (m > 0) parts.push(minutesPhrase(m));
  return `بعد ${parts.join(' و')}`;
}

function hoursPhrase(h: number): string {
  if (h === 1) return 'ساعة';
  if (h === 2) return 'ساعتين';
  if (h <= 10) return `${toArabicDigits(h)} ساعات`;
  return `${toArabicDigits(h)} ساعة`;
}

function minutesPhrase(m: number): string {
  if (m === 1) return 'دقيقة';
  if (m === 2) return 'دقيقتين';
  if (m <= 10) return `${toArabicDigits(m)} دقائق`;
  return `${toArabicDigits(m)} دقيقة`;
}

/** Count phrase for repeats: "مرة", "مرتين", "٣ مرات", "١٠٠ مرة". */
export function timesPhrase(n: number): string {
  if (n === 1) return 'مرة';
  if (n === 2) return 'مرتين';
  if (n <= 10) return `${toArabicDigits(n)} مرات`;
  return `${toArabicDigits(n)} مرة`;
}

/** Hijri (Umm al-Qura) date, e.g. "٩ جمادى الآخرة ١٤٤٨ هـ". Empty string if Intl lacks support. */
export function formatHijri(date: Date): string {
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return '';
  }
}

/** Gregorian weekday and date in Arabic, e.g. "الخميس ١٩ نوفمبر". */
export function formatGregorian(date: Date): string {
  try {
    return new Intl.DateTimeFormat('ar-EG-u-nu-arab', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(date);
  } catch {
    return toArabicDigits(date.toDateString());
  }
}

/** Hijri day and month only, e.g. "١٠ جمادى الآخرة". */
export function formatHijriShort(date: Date): string {
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab', { day: 'numeric', month: 'long' }).format(date);
  } catch {
    return '';
  }
}

/** Remaining time as a clock, e.g. "٢:٠٥:٠٩" (hours:minutes:seconds). */
export function formatCountdownClock(fromMs: number, toMs: number): string {
  const total = Math.max(0, Math.floor((toMs - fromMs) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return toArabicDigits(`${h}:${pad(m)}:${pad(sec)}`);
}
