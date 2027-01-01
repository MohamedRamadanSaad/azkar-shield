/**
 * Adhan voices. Audio files live in assets/sounds and are bundled by the
 * expo-notifications plugin (Android plays the full adhan, iOS a 30 s clip).
 *
 * Every voice has three recordings:
 *   adhan_<id>.mp3        the adhan for Dhuhr, Asr, Maghrib and Isha
 *   adhan_<id>_fajr.mp3   the Fajr adhan, with «الصلاة خير من النوم»
 *   adhan_<id>_short.mp3  the opening takbeers, used for the short "notify" alert
 *
 * Rifaat, Al-Minshawi and Al-Qatami are from github.com/Kiwifu/adhan-mp3 as well (31 Dec). The last two were cleaned of
 * their noise, their long pauses shortened, and given the hall of the azkar, as Mohamed asked. None of the three has a
 * Fajr adhan. The `_ios.wav` clips are not in app.json: only an iOS build needs them (add them there for it).
 *
 * Mohamed Ramadan's is his own recording for the app (31 Dec), with the hall of his azkar.
 *
 * Sources: github.com/Kiwifu/adhan-mp3 (Mulla, Al-Surayhi, Abdulbasit, Tobar),
 * github.com/kashiif/prayer-reminder-dist (Qassas). That Qassas recording starts at the second
 * takbir, so its first takbir comes from another recording of his adhan
 * (github.com/IslamAlorabI/SalatTimes-MP3Adhan, mohammad_qasas_bayat.mp3: its first 10 s,
 * levelled to match), then 0.4 s of silence, then the recording (Mohamed, 13 Dec). His takbir
 * alert (adhan_qassas_short) is that first takbir alone: the second runs 20 s in this recording.
 * The Fajr adhan of Mulla, and of the voices without one (adhan_mulla_fajr) is the Haram Fajr recording Mohamed supplied on
 * 12 Dec («اذان الفجر الحرم.mp3»), from 1.74 s, where the adhan begins (the knock before it is
 * cut, 13 Dec), re-encoded to 96 kbps mono; the iOS clip is its first 29.5 s. Mulla's takbir
 * (adhan_mulla_short) is its first two takbirs: the old Fajr recording it was cut from is gone
 * from the app, as Mohamed asked. Check usage rights before publishing to a store.
 */
import type { Lang, MuezzinId, PrayerId } from '../domain/types';

export interface Muezzin {
  readonly id: MuezzinId;
  readonly name: Readonly<Record<Lang, string>>;
  readonly place: Readonly<Record<Lang, string>>;
  /** No recording with «الصلاة خير من النوم» yet: Fajr is called with FAJR_MUEZZIN's. */
  readonly noFajr?: true;
}

export const MUEZZINS: readonly Muezzin[] = [
  { id: 'mulla', name: { ar: 'علي أحمد ملا', en: 'Ali Ahmed Mulla', fr: 'Ali Ahmed Mulla', de: 'Ali Ahmed Mulla', pt: 'Ali Ahmed Mulla', ur: 'علی احمد ملا' }, place: { ar: 'المسجد الحرام، مكة المكرمة', en: 'Al-Masjid al-Haram, Makkah', fr: "Al-Masjid al-Haram, La Mecque", de: "Al-Masjid al-Haram, Mekka", pt: "Al-Masjid al-Haram, Meca", ur: 'مسجد حرام، مکہ مکرمہ' } },
  { id: 'ramadan', noFajr: true, name: { ar: 'محمد رمضان', en: 'Mohamed Ramadan', fr: 'Mohamed Ramadan', de: 'Mohamed Ramadan', pt: 'Mohamed Ramadan', ur: 'محمد رمضان' }, place: { ar: 'درع المسلم', en: 'Muslim Shield', fr: 'Muslim Shield', de: 'Muslim Shield', pt: 'Muslim Shield', ur: 'درع المسلم' } },
  { id: 'surayhi', name: { ar: 'عبدالمجيد السريحي', en: 'Abdulmajeed Al-Surayhi', fr: 'Abdulmajeed Al-Surayhi', de: 'Abdulmajeed Al-Surayhi', pt: 'Abdulmajeed Al-Surayhi', ur: 'عبدالمجید السریحی' }, place: { ar: 'المسجد النبوي، المدينة المنورة', en: "The Prophet's Mosque, Madinah", fr: "Mosquée du Prophète, Médine", de: "Moschee des Propheten, Medina", pt: "Mesquita do Profeta, Medina", ur: 'مسجد نبوی، مدینہ منورہ' } },
  { id: 'qassas', name: { ar: 'محمد مروان قصاص', en: 'Mohammed Marwan Qassas', fr: 'Mohammed Marwan Qassas', de: 'Mohammed Marwan Qassas', pt: 'Mohammed Marwan Qassas', ur: 'محمد مروان قصاص' }, place: { ar: 'المسجد النبوي، المدينة المنورة', en: "The Prophet's Mosque, Madinah", fr: "Mosquée du Prophète, Médine", de: "Moschee des Propheten, Medina", pt: "Mesquita do Profeta, Medina", ur: 'مسجد نبوی، مدینہ منورہ' } },
  { id: 'abdulbasit', name: { ar: 'عبد الباسط عبد الصمد', en: 'Abdulbasit Abdussamad', fr: 'Abdulbasit Abdussamad', de: 'Abdulbasit Abdussamad', pt: 'Abdulbasit Abdussamad', ur: 'عبدالباسط عبدالصمد' }, place: { ar: 'مصر', en: 'Egypt', fr: "Égypte", de: "Ägypten", pt: "Egito", ur: 'مصر' } },
  { id: 'tobar', name: { ar: 'نصر الدين طوبار', en: 'Nasreddin Tobar', fr: 'Nasreddin Tobar', de: 'Nasreddin Tobar', pt: 'Nasreddin Tobar', ur: 'نصر الدین طوبار' }, place: { ar: 'مصر', en: 'Egypt', fr: "Égypte", de: "Ägypten", pt: "Egito", ur: 'مصر' } },
  { id: 'rifaat', noFajr: true, name: { ar: 'محمد رفعت', en: 'Mohamed Rifaat', fr: 'Mohamed Rifaat', de: 'Mohamed Rifaat', pt: 'Mohamed Rifaat', ur: 'محمد رفعت' }, place: { ar: 'مصر', en: 'Egypt', fr: "Égypte", de: "Ägypten", pt: "Egito", ur: 'مصر' } },
  { id: 'minshawi', noFajr: true, name: { ar: 'محمد صديق المنشاوي', en: 'Mohamed Siddiq Al-Minshawi', fr: 'Mohamed Siddiq Al-Minshawi', de: 'Mohamed Siddiq Al-Minshawi', pt: 'Mohamed Siddiq Al-Minshawi', ur: 'محمد صدیق المنشاوی' }, place: { ar: 'مصر', en: 'Egypt', fr: "Égypte", de: "Ägypten", pt: "Egito", ur: 'مصر' } },
  { id: 'qatami', noFajr: true, name: { ar: 'ناصر القطامي', en: 'Nasser Al-Qatami', fr: 'Nasser Al-Qatami', de: 'Nasser Al-Qatami', pt: 'Nasser Al-Qatami', ur: 'ناصر القطامی' }, place: { ar: 'الرياض', en: 'Riyadh', fr: 'Riyad', de: 'Riad', pt: 'Riade', ur: 'ریاض' } },
];

/**
 * Of a new install: Ali Mulla's, first in the list, as it always was (Mohamed, 1 Jan: «رجّع أذان علي الملا زي ما كان»; for one
 * day, 31 Dec, it was his own recording). Whoever has the app keeps the voice he has.
 */
export const DEFAULT_MUEZZIN: MuezzinId = 'mulla';
/** The Fajr adhan of the voices that have none with «الصلاة خير من النوم»: the Haram's, kept under Mulla's name in the files. */
export const FAJR_MUEZZIN: MuezzinId = 'mulla';
/**
 * That Fajr recording is the Haram's Fajr adhan Mohamed supplied on 12 Dec, not Ali Mulla's own voice: wherever it is what
 * plays, it is named «أذان للفجر» (Mohamed, 1 Jan).
 */
export const FAJR_CALLER: Muezzin = {
  id: FAJR_MUEZZIN,
  name: { ar: 'أذان للفجر', en: 'Fajr adhan', fr: 'Adhan du Fajr', de: 'Fajr-Adhan', pt: 'Adhan do Fajr', ur: 'فجر کی اذان' },
  place: { ar: 'المسجد الحرام، مكة المكرمة', en: 'Al-Masjid al-Haram, Makkah', fr: 'Al-Masjid al-Haram, La Mecque', de: 'Al-Masjid al-Haram, Mekka', pt: 'Al-Masjid al-Haram, Meca', ur: 'مسجد حرام، مکہ مکرمہ' },
};

export function muezzinById(id: MuezzinId): Muezzin {
  return MUEZZINS.find((m) => m.id === id) ?? MUEZZINS[0];
}

/** What is heard is named for what it is: at Fajr, the Haram's recording is «أذان للفجر» for Mulla and for the voices with no Fajr adhan. */
export const callerAt = (id: MuezzinId, prayer: PrayerId | undefined): Muezzin => {
  const m = muezzinById(id);
  return prayer === 'fajr' && (m.noFajr || m.id === FAJR_MUEZZIN) ? FAJR_CALLER : m;
};

/** Which recording: the full adhan or the short opening takbeers. */
export type SoundKind = 'adhan' | 'short';

/** Base name of the sound for this prayer, e.g. "adhan_tobar_fajr" or "adhan_tobar_short". */
export function soundBase(id: MuezzinId, prayer: PrayerId | undefined, kind: SoundKind = 'adhan'): string {
  const m = muezzinById(id);
  if (kind === 'short') return `adhan_${m.id}_short`;
  if (prayer === 'fajr') return `adhan_${m.noFajr ? FAJR_MUEZZIN : m.id}_fajr`;
  return `adhan_${m.id}`;
}

/** Every Android notification channel's sound file (one channel per sound). */
export const ANDROID_SOUND_FILES: readonly string[] = MUEZZINS.flatMap((m) => [
  `adhan_${m.id}.mp3`,
  ...(m.noFajr ? [] : [`adhan_${m.id}_fajr.mp3`]),
  `adhan_${m.id}_short.mp3`,
]);

export const androidSoundFile = (base: string): string => `${base}.mp3`;
export const iosSoundFile = (base: string): string => `${base}_ios.wav`;
