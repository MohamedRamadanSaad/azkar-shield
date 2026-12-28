/**
 * Text of the four «الصلاة القادمة» widgets (Mohamed, 20 Dec). fr/de/pt reviewed (20 Dec).
 */
import type { Lang, SessionKind } from '../domain/types';

export interface PrayerWidgetText {
  readonly next: string;
  /** The ends of the ground line under the arc. */
  readonly sunrise: string;
  readonly sunset: string;
  readonly session: Record<SessionKind, string>;
  readonly read: string;
  readonly now: string;
  readonly missed: string;
  readonly setPlace: string;
  /** TalkBack for the shield and azkar lines: opens that session's azkar. */
  readonly openAzkar: (session: string, state: string) => string;
  /** Names in the launcher's widget list. */
  readonly names: { readonly wide: string; readonly list: string; readonly arc: string; readonly times: string; readonly line: string; readonly all: string };
  /** «الكل في واحد» (28 Dec): its azkar card, and TalkBack for its two arrows. */
  readonly azkarToday: string;
  readonly prevCard: string;
  readonly nextCard: string;
}

export const PRAYER_WIDGET_TEXT: Record<Lang, PrayerWidgetText> = {
  ar: {
    next: 'الصلاة القادمة',
    sunrise: 'شروق',
    sunset: 'غروب',
    session: { m: 'الصباح', e: 'المساء' },
    read: 'قُرئت',
    now: 'حان وقتها',
    missed: 'لم تُقرأ',
    setPlace: 'حدِّد موقعك',
    openAzkar: (s, st) => `أذكار ${s}، ${st}، فتحها`,
    names: { wide: 'الصلاة القادمة', list: 'الصلاة القادمة: قائمة', arc: 'الصلاة القادمة: القوس', times: 'المواقيت والقوس', line: 'خط اليوم', all: 'الكل في واحد' },
    azkarToday: 'أذكار اليوم',
    prevCard: 'البطاقة السابقة',
    nextCard: 'البطاقة التالية',
  },
  en: {
    next: 'Next prayer',
    sunrise: 'Sunrise',
    sunset: 'Sunset',
    session: { m: 'Morning', e: 'Evening' },
    read: 'Read',
    now: 'Due now',
    missed: 'Not read',
    setPlace: 'Set your location',
    openAzkar: (s, st) => `${s} azkar, ${st}, open`,
    names: { wide: 'Next prayer', list: 'Next prayer: list', arc: 'Next prayer: arc', times: 'Prayer times & arc', line: 'Day line', all: 'All in one' },
    azkarToday: 'Today’s azkar',
    prevCard: 'Previous card',
    nextCard: 'Next card',
  },
  fr: {
    next: 'Prochaine prière',
    sunrise: 'Lever',
    sunset: 'Coucher',
    session: { m: 'Matin', e: 'Soir' },
    read: 'Lus',
    now: 'C’est l’heure',
    missed: 'Non lus',
    setPlace: 'Indiquez votre position',
    openAzkar: (s, st) => `Adhkar du ${s.toLowerCase()}, ${st}, ouvrir`,
    names: { wide: 'Prochaine prière', list: 'Prochaine prière : liste', arc: 'Prochaine prière : arc', times: 'Horaires et arc', line: 'Ligne du jour', all: 'Tout en un' },
    azkarToday: 'Adhkar du jour',
    prevCard: 'Carte précédente',
    nextCard: 'Carte suivante',
  },
  de: {
    next: 'Nächstes Gebet',
    sunrise: 'Aufgang',
    sunset: 'Untergang',
    session: { m: 'Morgen', e: 'Abend' },
    read: 'Gelesen',
    now: 'Es ist Zeit',
    missed: 'Nicht gelesen',
    setPlace: 'Ort festlegen',
    openAzkar: (s, st) => `${s}-Adhkar, ${st}, öffnen`,
    names: { wide: 'Nächstes Gebet', list: 'Nächstes Gebet: Liste', arc: 'Nächstes Gebet: Bogen', times: 'Gebetszeiten und Bogen', line: 'Tageslinie', all: 'Alles in einem' },
    azkarToday: 'Adhkar heute',
    prevCard: 'Vorherige Karte',
    nextCard: 'Nächste Karte',
  },
  pt: {
    next: 'Próxima oração',
    sunrise: 'Nascente',
    sunset: 'Poente',
    session: { m: 'Manhã', e: 'Tarde' },
    read: 'Lidos',
    now: 'Está na hora',
    missed: 'Não lidos',
    setPlace: 'Defina a sua localização',
    openAzkar: (s, st) => `Adhkar da ${s.toLowerCase()}, ${st}, abrir`,
    names: { wide: 'Próxima oração', list: 'Próxima oração: lista', arc: 'Próxima oração: arco', times: 'Horários e arco', line: 'Linha do dia', all: 'Tudo em um' },
    azkarToday: 'Adhkar de hoje',
    prevCard: 'Cartão anterior',
    nextCard: 'Cartão seguinte',
  },
  ur: {
    next: 'اگلی نماز',
    sunrise: 'طلوع',
    sunset: 'غروب',
    session: { m: 'صبح', e: 'شام' },
    read: 'پڑھ لیے',
    now: 'وقت ہو گیا',
    missed: 'نہیں پڑھے',
    setPlace: 'اپنا مقام مقرر کریں',
    openAzkar: (s, st) => `${s} کے اذکار، ${st}، کھولیں`,
    names: { wide: 'اگلی نماز', list: 'اگلی نماز: فہرست', arc: 'اگلی نماز: قوس', times: 'اوقات اور قوس', line: 'دن کی لکیر', all: 'سب ایک میں' },
    azkarToday: 'آج کے اذکار',
    prevCard: 'پچھلا کارڈ',
    nextCard: 'اگلا کارڈ',
  },
};
