import type { Discovery } from './tour';
import type { LibrarySettings } from './library';
import type { RiyadhSettings } from './riyadh';
/** Shared domain types. Pure TypeScript — no React Native imports here. */

/** m = morning (الصباح), e = evening (المساء). */
export type SessionKind = 'm' | 'e';

/** Icon per reward (ثواب). Azkar with the same reward share an icon. */
export type IconKey =
  | 'house' | 'guardian' | 'treasure' | 'third' | 'muawwidhat' | 'dawn' | 'hourglass'
  | 'gate' | 'chain' | 'gift' | 'curtain' | 'relief' | 'anchor' | 'pulse' | 'mountain'
  | 'umbrella' | 'unseen' | 'bolt' | 'crescent' | 'lifebuoy' | 'seedling' | 'key'
  | 'fortress' | 'nightshield' | 'eyeshield' | 'lamp' | 'quill' | 'scale' | 'dome'
  | 'waves' | 'unity' | 'opening';

/** 'opening': the line that opens the session (z00), not a narrated dhikr: no counter, never owed. */
export type ZikrKind = 'quran' | 'zikr' | 'dua' | 'salawat' | 'tasbih' | 'tahlil' | 'opening' | 'own';

export interface Variant {
  /** Morning wording (also used in the evening when `e` is absent). */
  readonly m: string;
  /** Evening wording, when it differs. */
  readonly e?: string;
}

export interface Virtue {
  /** The reward as narrated, in short. */
  readonly text: string;
  /** Who narrated it, with a grading note when the chain is disputed. */
  readonly source: string;
}

export interface Zikr {
  readonly id: string;
  readonly icon: IconKey;
  /** Core azkar marked with the blue sapphire and shown by the quick filter. */
  readonly essential: boolean;
  readonly kind: ZikrKind;
  /** How many times it is said. */
  readonly repeat: number;
  readonly title: Variant;
  readonly text: Variant;
  /** The reward as narrated; absent for the opening line (z00), which carries none. */
  readonly virtue?: Virtue;
  /**
   * The strongest evidence for this dhikr from the Quran and the authentic Sunnah, shown first under
   * «الفضل» in every language, when its own virtue rests on a disputed report (Mohamed, 20 Dec: z16).
   */
  readonly proof?: Virtue;
  /**
   * The note printed under the dhikr in حصن المسلم (reward and takhrij), verbatim, for the
   * azkar the book lists in its morning and evening chapters (Mohamed, 5 Dec). Shown in
   * place of `virtue` in Arabic; the other languages show it under their translated virtue.
   */
  readonly hisn?: string;
  /** A short line under the text saying what this is, when it is not a narrated morning or evening dhikr. */
  readonly notice?: string;
  /** Another wording shown under the text, e.g. the fuller Ibrahimi salah after the short one. */
  readonly alternative?: { readonly label: string; readonly text: string };
  /** Switched off by the user (Mohamed, 4 Dec): kept in the list with repeat 0, never shown or counted. */
  readonly hidden?: boolean;
  /** Its text is an ayah as the mushaf writes it: drawn in the mushaf's font. */
  readonly ayah?: boolean;
}

/** A dhikr the user added himself (see domain/own). */
export interface OwnDhikr {
  /** u1, u2, …: its slot, for good. */
  readonly id: string;
  readonly name: string;
  readonly text: string;
  readonly count: number;
  readonly when: SessionKind | 'both';
  readonly essential: boolean;
  /** Switched off for now. */
  readonly off: boolean;
  /** Where its words were found, said under it. */
  readonly source?: string;
  readonly ayah?: boolean;
}

export type PrayerId = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type TimeId = PrayerId | 'sunrise';

export type DayTimes = Record<TimeId, Date>;

export type AlertMode = 'adhan' | 'notify' | 'silent';

export type AdhanSource = 'muezzin' | 'file';
/** A sound of the phone: its uri and a name to show. */
export interface PickedSound {
  readonly uri: string;
  readonly name: string;
}
/** One of the chosen clips (domain/clips): the app's own (data/alertSounds), or one from the site. */
export type AlertSoundId = string;
export type PreAlarmSound = 'adhan' | 'takbir' | 'suggested' | 'ringtone' | 'file';
export interface PreAlarm {
  readonly on: boolean;
  /** 5, 10, 15 or 20 minutes before the prayer. */
  readonly minutes: number;
  readonly sound: PreAlarmSound;
  /** The ringtone or file, when the sound is one of those. */
  readonly pick: PickedSound | null;
  /** Which suggested sound, when the sound is one of the app's own suggestions. */
  readonly suggested?: AlertSoundId;
  /** Stop after this many seconds; 0 plays it whole. */
  readonly seconds: number;
}
/** One prayer's own adhan (Settings.prayerAdhan): one of the muezzins, or a sound file of the phone. */
export type PrayerAdhan =
  | { readonly source: 'muezzin'; readonly muezzin: MuezzinId }
  | { readonly source: 'file'; readonly file: PickedSound };
/** Sunrise is not a prayer: no adhan, but a takbir, a vibration, or nothing. */
export type SunriseAlert = 'notify' | 'vibrate' | 'silent';

/** When an azkar reminder fires: after Fajr/Asr, or before sunrise/Maghrib (the end of the time). */
export type ReminderAnchor = 'after' | 'before';

export interface AzkarReminder {
  readonly on: boolean;
  readonly anchor: ReminderAnchor;
  /** Minutes after the start (Fajr/Asr) or before the end (sunrise/Maghrib). */
  readonly minutes: number;
  /** A suggested sound in place of the phone's own notification sound. */
  readonly sound?: AlertSoundId;
}

/** «صامت وقت الصلاة»: minutes after the adhan it starts, and how many it lasts (domain/silence.ts). */
export interface PrayerSilence {
  readonly on: boolean;
  readonly after: number;
  readonly lasts: number;
}

export interface VibrationSettings {
  /** Vibrate at prayer times, also when the phone is muted. */
  readonly adhan: boolean;
  /** Vibrate with the azkar reminders and the sunrise takbir. */
  readonly notifications: boolean;
  /** One firm pulse when a dhikr's count is complete. */
  readonly zikrDone: boolean;
  /** A light tick on every count of a dhikr. */
  readonly zikrCount: boolean;
}

export type MuezzinId = 'mulla' | 'fajr' | 'october' | 'surayhi' | 'qassas' | 'abdulbasit' | 'tobar' | 'ramadan' | 'qatami' | 'rifaat' | 'minshawi';

export type Lang = 'ar' | 'en' | 'fr' | 'de' | 'pt' | 'ur';

/** Languages written from the right: the layout, not the words. */
export const isRtl = (lang: Lang): boolean => lang === 'ar' || lang === 'ur';
export type Appearance = 'light' | 'dark';

export interface Coordinates {
  readonly latitude: number;
  readonly longitude: number;
}

/** Fajr/Isha conventions; see METHODS in prayerTimes.ts for the angles of each. */
export type CalcMethod =
  | 'ummalqura'
  | 'egyptian'
  | 'mwl'
  | 'france12'
  | 'france15'
  | 'france18'
  | 'germany'
  | 'portugal'
  | 'turkey'
  | 'karachi'
  | 'isna'
  | 'dubai'
  | 'kuwait'
  | 'qatar'
  | 'singapore'
  | 'moonsighting';

export interface AppLocation extends Coordinates {
  readonly label: string;
  /** Id from the places list when picked manually; absent for GPS. */
  readonly placeId?: string;
  /** GPS only: the region the place lies in (e.g. the emirate), shown after its name in the widget. */
  readonly area?: string;
}

export type AsrSchool = 'standard' | 'hanafi';

/** A GPS fix plus the calculation method suggested by its country. */
export interface DeviceLocation extends AppLocation {
  readonly method?: CalcMethod;
}

export interface Settings {
  /** Bumped when a default changes, so old stored defaults can be migrated. */
  readonly settingsVersion: number;
  readonly alerts: Record<PrayerId, AlertMode>;
  /** Azkar reminders per session: morning (Fajr → sunrise) and evening (Asr → Maghrib). */
  readonly reminders: Record<SessionKind, AzkarReminder>;
  /** Show on the widget (and in the app) that the azkar time has come and they are not done yet. */
  readonly azkarAlertInWidget: boolean;
  /**
   * Android: from each azkar reminder, a light vibration every second until
   * that session's azkar are opened (or its time ends). On by default from settings v7 (Mohamed, 20 Dec).
   */
  readonly azkarNudge: boolean;
  /**
   * «السنن الرواتب بعد الأذان» (Mohamed, 13 Dec, restored 20 Dec): a quiet notification a few
   * minutes after each adhan, once the adhan and its dua are over, with that prayer's regular sunnah.
   */
  readonly rawatib: boolean;
  /** «إظهار شاشة الأذان» (Mohamed, 13 Dec): the adhan screen comes up by itself at each adhan. */
  readonly adhanScreen: boolean;
  /** The next prayer is said once, midway between two prayers, without a sound (Mohamed, 27 Dec). */
  readonly nextPrayerNote: boolean;
  /** «خدمة الأذان»: the app stays awake, for the phones that close it. Off unless chosen: a notification stays with it. */
  readonly adhanAwake: boolean;
  readonly silence: PrayerSilence;
  /** «الإقامة»: minutes after each adhan, 0 for none (domain/iqama.ts). */
  readonly iqama: Readonly<Record<PrayerId, number>>;
  /** A Friday reminder to read Surat al-Kahf (Mohamed, 12 Dec): on, and the minute of the day. */
  readonly kahf: { readonly on: boolean; readonly minute: number };
  /** The academy circles of this phone's students, for the reminder half an hour before each. */
  readonly classes: import('./academyFollow').ClassReminder;
  readonly sunrise: { readonly alert: SunriseAlert; readonly showInWidget: boolean };
  /** Manual per-prayer adjustment in minutes (can be negative). */
  readonly offsets: Record<PrayerId, number>;
  readonly location: AppLocation;
  /** Calculation method: Umm al-Qura (Saudi) or the Egyptian authority. */
  readonly method: CalcMethod;
  /** Asr at a shadow of one length, or of two (the Hanafi school). */
  readonly asr: AsrSchool;
  readonly fontSize: number;
  /** Lock open: a tap anywhere on the zikr card counts, like the counter button. */
  readonly tapAnywhere: boolean;
  /** How the screen goes dark in «وضع التركيز». */
  readonly focusMode: import('./focus').FocusMode;
  /** The «إعدادات الأذكار» callout on the azkar screen was dismissed. */
  readonly azkarSettingsSeen: boolean;
  /** The first-launch tour (location, azkar, Quran, adhan, widgets) was finished or skipped. */
  readonly onboarded: boolean;
  /** How the counter reads: down to zero (default) or up to the target. */
  readonly countDirection: 'down' | 'up';
  /** Epoch ms from which the stats averages count (set by their reset); null counts everything. */
  readonly averagesSince: number | null;
  /** Where counting the missed azkar starts (a day and its session); null: this month's started sessions only. */
  readonly missedSince: { readonly day: string; readonly kind: SessionKind } | null;
  /** The user's repeat counts, by zikr id; only the changed ones (see domain/azkarCounts). */
  readonly counts: Readonly<Record<string, number>>;
  /** The user's reading order, by zikr id; [] keeps the book's order (see domain/essentials). */
  readonly order: readonly string[];
  /** The azkar the user switched off, by id (the red power button in «إعدادات الأذكار»). */
  readonly hidden: readonly string[];
  /** The azkar the user added, each in its slot (see domain/own). */
  readonly own: readonly (OwnDhikr | null)[];
  /** The azkar «مستعجل؟» shows, by zikr id; null keeps the marked ones. */
  readonly essentials: readonly string[] | null;
  /** حصن المسلم: starred chapter ids, oldest first. */
  readonly hisnFavorites: readonly number[];
  /** حصن المسلم: the chapter opened last («أكمل من حيث توقفت»). */
  readonly hisnLast: number | null;
  /** «وصول سريع» on the home page: what he put there, in his order (domain/quick). */
  readonly quick: readonly import('./quick').Quick[];
  /** The azkar of Hisn he keeps on the misbaha's button (domain/beads), in his order. */
  readonly beadsPins: readonly string[];
  /** رياض الصالحين: favourites, notes, last page and reading size. */
  readonly riyadh: RiyadhSettings;
  /** «المكتبة الإسلامية» and «المتون» (domain/library). */
  readonly library: LibrarySettings;
  /** موسوعة الأحاديث: starred hadith ids, oldest first. */
  readonly hadithFavorites: readonly number[];
  /** موسوعة الأحاديث: the hadith opened last («أكمل من حيث توقفت»). */
  readonly hadithLast: number | null;
  /** «مكتبة المواقع الإسلامية»: the saved sites, by address, oldest first (domain/kunuz). */
  readonly kunuzSaved: readonly string[];
  /** «مختارات صوتية»: the clips brought to this phone, for the alarms that use them (domain/clips). */
  readonly clips: readonly import('./clips').KeptClip[];
  /** «الأربعون النووية»: memorisation by hadith id (domain/nawawi). */
  readonly nawawiMemo: import('./nawawi').NawawiMemo;
  /** «طالب العلم»: hadiths memorised in stages, with a test and a certificate each (domain/talib). */
  readonly talib: import('./talib').TalibState;
  /** The other «طالب العلم» programmes, kept while `talib` is the one open (Mohamed, 16 Dec). */
  readonly talibPrograms: readonly import('./talib').TalibState[];
  /** «المهملات» of «برامجي» (Mohamed, 21 Dec): the programmes ended, newest first, to restore. */
  readonly talibTrash: readonly import('./talib').TalibTrashed[];
  /** «ورد الختمة»: the active plan, finished khatmas and the wird's own settings (domain/wird). */
  readonly wird: import('./wird').WirdSettings;
  /** Notes and marks on ayahs (domain/quranNotes). */
  readonly quranNotes: readonly import('./quranNotes').QuranNote[];
  readonly quranMarks: readonly number[];
  /** «القرآن الكريم»: view, last page, night, recitation (domain/quranSettings). */
  readonly quran: import('./quranSettings').QuranSettings;
  /** Selected muezzin for the adhan sound. */
  readonly muezzin: MuezzinId;
  /** The adhan's recording: the muezzin's, or a sound file the user picked from the phone. */
  readonly adhanSource: AdhanSource;
  readonly adhanFile: PickedSound | null;
  /** Stop the adhan after this many seconds; 0 plays it whole (the default). */
  readonly adhanSeconds: number;
  /**
   * Each prayer's own adhan, set from the gear beside it (a user's request, 12 Dec); null follows
   * the unified sound above (muezzin / adhanSource / adhanFile).
   */
  readonly prayerAdhan: Record<PrayerId, PrayerAdhan | null>;
  /** An alarm before each prayer (Mohamed, 4 Dec): minutes before, its sound, and how long. */
  readonly preAlarms: Record<PrayerId, PreAlarm>;
  /** Interface language; Arabic is right-to-left, English left-to-right. */
  readonly language: Lang;
  /** Light or dark appearance for the whole app. */
  readonly appearance: Appearance;
  /** Colour theme id (see ui/themes). */
  readonly themeId: string;
  /** Home-screen widget look. */
  readonly widgetTheme: WidgetTheme;
  /** Widget text size, its own (not the phone's or the app's): 0.8 … 1.4, 1 = as designed. */
  readonly widgetFont: number;
  /** The widgets' colours (Mohamed, 20 Dec 23:14); «الأساسي» is the dark or light look of `widgetTheme`. */
  readonly widgetStyle: WidgetStyle;
  /** How opaque the widgets' background is: 0.4 … 1, 1 = as designed. */
  readonly widgetOpacity: number;
  /** What every widget shows (Settings → الودجتات); the sunrise line is `sunrise.showInWidget`. */
  readonly widgetShow: WidgetShow;
  /** «تحديث متاح» closed for this store build (Play's versionCode); 0 = none closed. */
  readonly updateDismissed: number;
  /** «جولة في التطبيق» was shown (or left) on home; and its one stop at the lamp of the azkar. */
  readonly tourSeen: boolean;
  readonly tourLamp: boolean;
  /** What he opened from «اكتشف درع المسلم». */
  readonly discovered: readonly Discovery[];
  /** The temperature in the next-prayer card (domain/weather); on by default. */
  readonly showWeather: boolean;
  /** The background pattern's colour, or 'off' for a plain background (Mohamed, 16 Dec). */
  readonly backgroundTone: BackgroundTone;
  /** «زينة المناسبات» at the top of the pages, in its days (domain/decor). */
  readonly decor: boolean;
  readonly vibration: VibrationSettings;
}

export type WidgetTheme = 'dark' | 'light';

/**
 * One look for all the widgets: «تلقائي» (the sky's colour at the hour), the default (Mohamed, 23 Dec
 * 16:44), «الأساسي», «كحلي», «سماوي», «فجر», «زمردي».
 */
export type WidgetStyle = 'auto' | 'base' | 'navy' | 'sky' | 'dawn' | 'emerald';
export const WIDGET_STYLES: readonly WidgetStyle[] = ['auto', 'base', 'navy', 'sky', 'dawn', 'emerald'];

export interface WidgetShow {
  /** The temperature in the arc. */
  readonly temp: boolean;
  /** Seconds in the countdown (the live one); off, the time left in hours and minutes. */
  readonly seconds: boolean;
  /** The shield and the morning and evening azkar. */
  readonly azkar: boolean;
  /** The short Hijri and Gregorian date at the top. */
  readonly date: boolean;
  /** The next prayer's time beside its name, and the countdown under it. */
  readonly next: boolean;
  /** The weather now as a faint picture behind the content (Mohamed, 21 Dec, art/weatherMark). */
  readonly mark: boolean;
}

export type BackgroundTone = 'gold' | 'green' | 'blue' | 'rose' | 'grey' | 'off';
export const BACKGROUND_TONES: readonly BackgroundTone[] = ['gold', 'green', 'blue', 'rose', 'grey', 'off'];

/** `${kind}:${YYYY-MM-DD}` — one bucket of progress per session. */
export type SessionKey = `${SessionKind}:${string}`;

/** Times each zikr has been said, indexed like AZKAR. */
export type Counts = readonly number[];

export interface ProgressState {
  readonly buckets: Readonly<Record<SessionKey, Counts>>;
}
