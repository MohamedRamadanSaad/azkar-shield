/** Shared domain types. Pure TypeScript — no React Native imports here. */

/** m = morning (الصباح), e = evening (المساء). */
export type SessionKind = 'm' | 'e';

/** Icon per reward (ثواب). Azkar with the same reward share an icon. */
export type IconKey =
  | 'house' | 'guardian' | 'treasure' | 'third' | 'muawwidhat' | 'dawn' | 'hourglass'
  | 'gate' | 'chain' | 'gift' | 'curtain' | 'relief' | 'anchor' | 'pulse' | 'mountain'
  | 'umbrella' | 'unseen' | 'bolt' | 'crescent' | 'lifebuoy' | 'seedling' | 'key'
  | 'fortress' | 'nightshield' | 'eyeshield' | 'lamp' | 'quill' | 'scale' | 'dome'
  | 'waves' | 'unity';

export type ZikrKind = 'quran' | 'zikr' | 'dua' | 'salawat' | 'tasbih' | 'tahlil';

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
  readonly virtue: Virtue;
}

export type PrayerId = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type TimeId = PrayerId | 'sunrise';

export type DayTimes = Record<TimeId, Date>;

export type AlertMode = 'adhan' | 'notify' | 'silent';

export type MuezzinId = 'mulla' | 'surayhi' | 'qassas' | 'abdulbasit' | 'tobar';

export type Lang = 'ar' | 'en';
export type Appearance = 'light' | 'dark';

export interface Coordinates {
  readonly latitude: number;
  readonly longitude: number;
}

export type CalcMethod = 'ummalqura' | 'egyptian';

export interface AppLocation extends Coordinates {
  readonly label: string;
  /** Id from the places list when picked manually; absent for GPS. */
  readonly placeId?: string;
}

/** A GPS fix plus the calculation method suggested by its country. */
export interface DeviceLocation extends AppLocation {
  readonly method?: CalcMethod;
}

export interface Settings {
  /** Bumped when a default changes, so old stored defaults can be migrated. */
  readonly settingsVersion: number;
  readonly alerts: Record<PrayerId, AlertMode>;
  readonly morningReminder: boolean;
  readonly eveningReminder: boolean;
  /** Minutes after Fajr / Asr for the azkar reminder. */
  readonly reminderOffsetMin: number;
  /** Manual per-prayer adjustment in minutes (can be negative). */
  readonly offsets: Record<PrayerId, number>;
  readonly location: AppLocation;
  /** Calculation method: Umm al-Qura (Saudi) or the Egyptian authority. */
  readonly method: CalcMethod;
  readonly fontSize: number;
  /** Selected muezzin for the adhan sound. */
  readonly muezzin: MuezzinId;
  /** Interface language; Arabic is right-to-left, English left-to-right. */
  readonly language: Lang;
  /** Light or dark appearance for the whole app. */
  readonly appearance: Appearance;
  /** Colour theme id (see ui/themes). */
  readonly themeId: string;
  /** Home-screen widget look. */
  readonly widgetTheme: WidgetTheme;
  /** Vibrate at prayer times (with the alert, and on its own when the phone is muted). */
  readonly vibrate: boolean;
}

export type WidgetTheme = 'dark' | 'light';

/** `${kind}:${YYYY-MM-DD}` — one bucket of progress per session. */
export type SessionKey = `${SessionKind}:${string}`;

/** Times each zikr has been said, indexed like AZKAR. */
export type Counts = readonly number[];

export interface ProgressState {
  readonly buckets: Readonly<Record<SessionKey, Counts>>;
}
