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
 *
 * The Fajr file kept for Qassas (adhan_qassas_fajr) is that same supplied recording, with the knock at its start: his Fajr is
 * adhan_mulla_fajr like the others' (1 Jan). The file itself is still shipped: a phone updated without opening the app has
 * two months of alarms set with its name, and without it their Fajr would come in silence. It may go in a later release.
 *
 * «أذان فجر يوم نصر أكتوبر» (adhan_october_fajr, Mohamed, 1 Jan): the sound of a reel of the Egyptian Ministry of Awqaf's page
 * (facebook.com/reel/1808802039758177: «من أذان فجر السادس من أكتوبر… صوت الشيخ عمران»), cleaned and given the hall by the
 * recipe of Al-Minshawi's («October with hall», the version he approved), 64 kbps mono. Its short alert is its first takbirs.
 * Whether it is the recording of that dawn, and who holds its rights, the page does not say.
 */
import type { Lang, MuezzinId, PrayerId } from '../domain/types';

export interface Muezzin {
  readonly id: MuezzinId;
  readonly name: Readonly<Record<Lang, string>>;
  readonly place: Readonly<Record<Lang, string>>;
  /** No recording with «الصلاة خير من النوم» of his own: Fajr is called with the Haram's (FAJR_MUEZZIN's file). */
  readonly noFajr?: true;
  /**
   * A Fajr adhan by itself (Mohamed, 1 Jan: a section of its own in the list, under a line): it is offered for Fajr alone,
   * beside the chosen voice, and kept as that prayer's own adhan (Settings.prayerAdhan.fajr).
   */
  readonly fajrOnly?: true;
}

export const MUEZZINS: readonly Muezzin[] = [
  { id: 'mulla', name: { ar: 'علي أحمد ملا', en: 'Ali Ahmed Mulla', fr: 'Ali Ahmed Mulla', de: 'Ali Ahmed Mulla', pt: 'Ali Ahmed Mulla', ur: 'علی احمد ملا' }, place: { ar: 'المسجد الحرام، مكة المكرمة', en: 'Al-Masjid al-Haram, Makkah', fr: "Al-Masjid al-Haram, La Mecque", de: "Al-Masjid al-Haram, Mekka", pt: "Al-Masjid al-Haram, Meca", ur: 'مسجد حرام، مکہ مکرمہ' } },
  { id: 'ramadan', noFajr: true, name: { ar: 'محمد رمضان', en: 'Mohamed Ramadan', fr: 'Mohamed Ramadan', de: 'Mohamed Ramadan', pt: 'Mohamed Ramadan', ur: 'محمد رمضان' }, place: { ar: 'درع المسلم', en: 'Muslim Shield', fr: 'Muslim Shield', de: 'Muslim Shield', pt: 'Muslim Shield', ur: 'درع المسلم' } },
  { id: 'surayhi', name: { ar: 'عبدالمجيد السريحي', en: 'Abdulmajeed Al-Surayhi', fr: 'Abdulmajeed Al-Surayhi', de: 'Abdulmajeed Al-Surayhi', pt: 'Abdulmajeed Al-Surayhi', ur: 'عبدالمجید السریحی' }, place: { ar: 'المسجد النبوي، المدينة المنورة', en: "The Prophet's Mosque, Madinah", fr: "Mosquée du Prophète, Médine", de: "Moschee des Propheten, Medina", pt: "Mesquita do Profeta, Medina", ur: 'مسجد نبوی، مدینہ منورہ' } },
  { id: 'qassas', noFajr: true, name: { ar: 'محمد مروان قصاص', en: 'Mohammed Marwan Qassas', fr: 'Mohammed Marwan Qassas', de: 'Mohammed Marwan Qassas', pt: 'Mohammed Marwan Qassas', ur: 'محمد مروان قصاص' }, place: { ar: 'المسجد النبوي، المدينة المنورة', en: "The Prophet's Mosque, Madinah", fr: "Mosquée du Prophète, Médine", de: "Moschee des Propheten, Medina", pt: "Mesquita do Profeta, Medina", ur: 'مسجد نبوی، مدینہ منورہ' } },
  { id: 'abdulbasit', name: { ar: 'عبد الباسط عبد الصمد', en: 'Abdulbasit Abdussamad', fr: 'Abdulbasit Abdussamad', de: 'Abdulbasit Abdussamad', pt: 'Abdulbasit Abdussamad', ur: 'عبدالباسط عبدالصمد' }, place: { ar: 'مصر', en: 'Egypt', fr: "Égypte", de: "Ägypten", pt: "Egito", ur: 'مصر' } },
  { id: 'tobar', name: { ar: 'نصر الدين طوبار', en: 'Nasreddin Tobar', fr: 'Nasreddin Tobar', de: 'Nasreddin Tobar', pt: 'Nasreddin Tobar', ur: 'نصر الدین طوبار' }, place: { ar: 'مصر', en: 'Egypt', fr: "Égypte", de: "Ägypten", pt: "Egito", ur: 'مصر' } },
  { id: 'rifaat', noFajr: true, name: { ar: 'محمد رفعت', en: 'Mohamed Rifaat', fr: 'Mohamed Rifaat', de: 'Mohamed Rifaat', pt: 'Mohamed Rifaat', ur: 'محمد رفعت' }, place: { ar: 'مصر', en: 'Egypt', fr: "Égypte", de: "Ägypten", pt: "Egito", ur: 'مصر' } },
  { id: 'minshawi', noFajr: true, name: { ar: 'محمد صديق المنشاوي', en: 'Mohamed Siddiq Al-Minshawi', fr: 'Mohamed Siddiq Al-Minshawi', de: 'Mohamed Siddiq Al-Minshawi', pt: 'Mohamed Siddiq Al-Minshawi', ur: 'محمد صدیق المنشاوی' }, place: { ar: 'مصر', en: 'Egypt', fr: "Égypte", de: "Ägypten", pt: "Egito", ur: 'مصر' } },
  { id: 'qatami', noFajr: true, name: { ar: 'ناصر القطامي', en: 'Nasser Al-Qatami', fr: 'Nasser Al-Qatami', de: 'Nasser Al-Qatami', pt: 'Nasser Al-Qatami', ur: 'ناصر القطامی' }, place: { ar: 'الرياض', en: 'Riyadh', fr: 'Riyad', de: 'Riad', pt: 'Riade', ur: 'ریاض' } },
  // «أذان الفجر»: the October one first, as Mohamed named it; its voice is Sheikh Mohamed Omran's as he says, and the page it
  // came from (the Egyptian Ministry of Awqaf) calls him «الشيخ عمران».
  { id: 'october', fajrOnly: true, name: { ar: 'أذان فجر يوم نصر أكتوبر', en: 'Fajr adhan, October victory', fr: 'Adhan du Fajr, victoire d’octobre', de: 'Fajr-Adhan, Oktobersieg', pt: 'Adhan do Fajr, vitória de outubro', ur: 'یومِ فتحِ اکتوبر کی فجر کی اذان' }, place: { ar: 'الشيخ محمد عمران، مصر', en: 'Sheikh Mohamed Omran, Egypt', fr: 'Cheikh Mohamed Omran, Égypte', de: 'Scheich Mohamed Omran, Ägypten', pt: 'Xeque Mohamed Omran, Egito', ur: 'شیخ محمد عمران، مصر' } },
  { id: 'fajr', fajrOnly: true, name: { ar: 'أذان للفجر', en: 'Fajr adhan', fr: 'Adhan du Fajr', de: 'Fajr-Adhan', pt: 'Adhan do Fajr', ur: 'اذانِ فجر' }, place: { ar: 'المسجد الحرام، مكة المكرمة', en: 'Al-Masjid al-Haram, Makkah', fr: 'Al-Masjid al-Haram, La Mecque', de: 'Al-Masjid al-Haram, Mekka', pt: 'Al-Masjid al-Haram, Meca', ur: 'مسجد حرام، مکہ مکرمہ' } },
];

/** The words of the Fajr adhans' own section in the list. */
export const FAJR_SECTION: { readonly title: Readonly<Record<Lang, string>>; readonly same: Readonly<Record<Lang, string>> } = {
  title: { ar: 'أذان الفجر', en: 'The Fajr adhan', fr: 'L’adhan du Fajr', de: 'Der Fajr-Adhan', pt: 'O adhan do Fajr', ur: 'فجر کی اذان' },
  same: { ar: 'كالمؤذن المختار', en: 'As the chosen muezzin', fr: 'Comme le muezzin choisi', de: 'Wie der gewählte Muezzin', pt: 'Como o muezim escolhido', ur: 'منتخب مؤذن کے مطابق' },
};

/** The voices of every prayer, and the adhans that are Fajr's alone. */
export const VOICES: readonly Muezzin[] = MUEZZINS.filter((m) => !m.fajrOnly);
export const FAJR_ADHANS: readonly Muezzin[] = MUEZZINS.filter((m) => m.fajrOnly);

/**
 * Of a new install: Ali Mulla's, first in the list, as it always was (Mohamed, 1 Jan: «رجّع أذان علي الملا زي ما كان»; for one
 * day, 31 Dec, it was his own recording). Whoever has the app keeps the voice he has.
 */
export const DEFAULT_MUEZZIN: MuezzinId = 'mulla';
/** The Fajr adhan of the voices that have none with «الصلاة خير من النوم»: the Haram's, kept under Mulla's name in the files. */
export const FAJR_MUEZZIN: MuezzinId = 'mulla';
/**
 * That Fajr recording is the one Mohamed supplied on 12 Dec as «أذان الفجر الحرم»; whose voice it is is not known (nothing in
 * the file says, and the Fajr file once kept for Qassas was the same recording). Wherever it is what plays, it is named
 * «أذان للفجر» (Mohamed, 1 Jan), and it is one of the Fajr adhans to choose.
 */
export const FAJR_CALLER: Muezzin = MUEZZINS.find((m) => m.id === 'fajr')!;

export function muezzinById(id: MuezzinId): Muezzin {
  return MUEZZINS.find((m) => m.id === id) ?? MUEZZINS[0];
}

/** What is heard is named for what it is: at Fajr, the supplied recording is «أذان للفجر» for every voice that has no Fajr adhan of its own. */
export const callerAt = (id: MuezzinId, prayer: PrayerId | undefined): Muezzin => {
  const m = muezzinById(id);
  // A Fajr adhan is heard at Fajr alone; asked for another prayer, the default voice answers.
  if (m.fajrOnly) return prayer === 'fajr' ? m : muezzinById(DEFAULT_MUEZZIN);
  return prayer === 'fajr' && (m.noFajr || m.id === FAJR_MUEZZIN) ? FAJR_CALLER : m;
};

/** Which recording: the full adhan or the short opening takbeers. */
export type SoundKind = 'adhan' | 'short';

/** The name its files are kept under: «أذان للفجر» is the Fajr recording in Mulla's files. */
const filesOf = (m: Muezzin): string => (m.id === 'fajr' ? FAJR_MUEZZIN : m.id);

/** Base name of the sound for this prayer, e.g. "adhan_tobar_fajr" or "adhan_tobar_short". */
export function soundBase(id: MuezzinId, prayer: PrayerId | undefined, kind: SoundKind = 'adhan'): string {
  const m = muezzinById(id);
  if (m.fajrOnly && prayer !== 'fajr' && prayer !== undefined) return soundBase(DEFAULT_MUEZZIN, prayer, kind);
  if (kind === 'short') return `adhan_${filesOf(m)}_short`;
  if (prayer === 'fajr' || m.fajrOnly) return `adhan_${m.noFajr ? FAJR_MUEZZIN : filesOf(m)}_fajr`;
  return `adhan_${m.id}`;
}

/** Every Android notification channel's sound file (one channel per sound). */
export const ANDROID_SOUND_FILES: readonly string[] = [
  ...VOICES.flatMap((m) => [`adhan_${m.id}.mp3`, ...(m.noFajr ? [] : [`adhan_${m.id}_fajr.mp3`]), `adhan_${m.id}_short.mp3`]),
  // A Fajr adhan with files of its own has two: the adhan, and its opening for the short alert.
  ...FAJR_ADHANS.filter((m) => filesOf(m) === m.id).flatMap((m) => [`adhan_${m.id}_fajr.mp3`, `adhan_${m.id}_short.mp3`]),
];

export const androidSoundFile = (base: string): string => `${base}.mp3`;
export const iosSoundFile = (base: string): string => `${base}_ios.wav`;
