/** Default settings and a defensive merge for stored settings. */
import { cleanClassReminder, NO_CLASSES } from './academyFollow';
import { DESIGN } from './design';
import { DEFAULT_QURAN, cleanQuran } from './quranSettings';
import { DEFAULT_HIDDEN, cleanCounts, cleanHidden, wasDefaultHidden } from './azkarCounts';
import { cleanEssentials, cleanOrder } from './essentials';
import { cleanOwn } from './own';
import { cleanHadithIds } from './hadith';
import { cleanKept, clipSound, type KeptClip } from './clips';
import { cleanKunuz } from './kunuz';
import { cleanNawawiMemo } from './nawawi';
import { cleanIqama, NO_IQAMA } from './iqama';
import { cleanSilence, DEFAULT_SILENCE } from './silence';
import { DEFAULT_TALIB, cleanPrograms, cleanTalib, cleanTrash } from './talib';
import { cleanMarks, cleanNotes } from './quranNotes';
import { cleanWird, DEFAULT_WIRD } from './wird';
import { cleanChapterIds } from './hisn';
import { cleanFocus } from './focus';
import { cleanRiyadh, DEFAULT_RIYADH } from './riyadh';
import { cleanLibrary, DEFAULT_LIBRARY } from './library';
import { cleanPins } from './beads';
import { cleanQuick } from './quick';
import { HISN } from '../data/hisn';
import { DEFAULT_MUEZZIN, MUEZZINS, VOICES } from '../data/muezzins';
import { cleanDiscovered } from './tour';
import type { AlertMode, Appearance, AzkarReminder, BackgroundTone, Lang, MuezzinId, PickedSound, PrayerAdhan, PrayerId, PreAlarm, PreAlarmSound, SessionKind, Settings, SunriseAlert, WidgetShow, WidgetStyle, WidgetTheme } from './types';
import { BACKGROUND_TONES, WIDGET_STYLES } from './types';
import { isCalcMethod, PRAYER_IDS, RENAMED_METHODS } from './prayerTimes';

export const RIYADH = { latitude: 24.7136, longitude: 46.6753, label: 'الرياض' } as const;

export const WIDGET_THEMES: readonly WidgetTheme[] = ['dark', 'light'];

export const SETTINGS_VERSION = 11;
/** Saved by a version before this one (none at all counts as before). */
const before = (s: Partial<Settings>, version: number): boolean => typeof s.settingsVersion !== 'number' || s.settingsVersion < version;
export const DEFAULT_FAJR_ADHAN: PrayerAdhan = { source: 'muezzin', muezzin: 'october' };
export const SUNRISE_ALERTS: readonly SunriseAlert[] = ['notify', 'vibrate', 'silent'];
export const REMINDER_MINUTES = { min: 0, max: 120 } as const;
export const LANGS: readonly Lang[] = ['ar', 'en', 'fr', 'de', 'pt', 'ur'];
/** The app in another language: in Urdu an ayah's sheet opens on its Urdu translation, and leaves it with the language. */
export const inLanguage = (s: Settings, language: Lang): Settings => ({
  ...s,
  language,
  quran: language === 'ur' && s.language !== 'ur' ? { ...s.quran, tafsir: 'junagarhi' } : s.quran.tafsir === 'junagarhi' && language !== 'ur' ? { ...s.quran, tafsir: 'muyassar' } : s.quran,
});
export const APPEARANCES: readonly Appearance[] = ['light', 'dark'];
export const DEFAULT_THEME_ID = DESIGN.theme;
/** Voices removed in v3 and what replaces them. */
const MUEZZIN_MOVES: Record<string, MuezzinId> = { added: 'qassas', chime: 'mulla' };
/** Reading size for the azkar text. */
export const DEFAULT_FONT_SIZE = 23;
/** How small and how large the azkar's text goes, and one press of − or +. */
export const FONT_SIZE = { min: 16, max: 34, step: 2 } as const;
export const stepFontSize = (size: number, by: -1 | 1): number => Math.max(FONT_SIZE.min, Math.min(FONT_SIZE.max, size + by * FONT_SIZE.step));
const V1_DEFAULT_FONT_SIZE = 22;
/** The default until version 9 (Mohamed, 31 Dec: «خلي الخط بتاع الأذكار الديفولت ٢٣»): who never changed it moves with it. */
const V8_DEFAULT_FONT_SIZE = 19;

/** The quick choices for the alarm before a prayer; any other minute count is typed (Mohamed, 13 Dec). */
export const PRE_ALARM_MINUTES: readonly number[] = [10, 15];
export const PRE_ALARM_RANGE = { min: 1, max: 120 } as const;

/** A typed minute count, kept whole and inside PRE_ALARM_RANGE. */
export function clampPreMinutes(n: number): number {
  return Number.isFinite(n) ? Math.min(PRE_ALARM_RANGE.max, Math.max(PRE_ALARM_RANGE.min, Math.round(n))) : DEFAULT_PRE_ALARM.minutes;
}
export const PRE_ALARM_SECONDS: readonly number[] = [30, 60, 120, 0];
export const ADHAN_SECONDS: readonly number[] = [120, 180, 240, 0];
export const PRE_ALARM_SOUNDS: readonly PreAlarmSound[] = ['adhan', 'takbir', 'suggested', 'ringtone', 'file'];
export const DEFAULT_PRE_ALARM: PreAlarm = { on: false, minutes: 10, sound: 'takbir', pick: null, seconds: 60 };
const NO_PRE_ALARMS: Record<PrayerId, PreAlarm> = { fajr: DEFAULT_PRE_ALARM, dhuhr: DEFAULT_PRE_ALARM, asr: DEFAULT_PRE_ALARM, maghrib: DEFAULT_PRE_ALARM, isha: DEFAULT_PRE_ALARM };

/**
 * The times offered for the Friday Kahf reminder (minutes of the day): 7, 9 and 11 in the morning, or
 * KAHF_AFTER_ASR, 20 minutes after that Friday's Asr. A fixed afternoon hour was dropped: in a northern
 * winter it falls after Maghrib, when Friday has ended (Islamic review, 12 Dec).
 */
export const KAHF_AFTER_ASR = -1;
export const KAHF_MINUTES: readonly number[] = [7 * 60, 9 * 60, 11 * 60, KAHF_AFTER_ASR];
export const DEFAULT_KAHF: Settings['kahf'] = { on: true, minute: 9 * 60 };

function cleanKahf(raw: unknown): Settings['kahf'] {
  const o = (raw && typeof raw === 'object' ? raw : {}) as { on?: unknown; minute?: unknown };
  return {
    on: typeof o.on === 'boolean' ? o.on : DEFAULT_KAHF.on,
    minute: KAHF_MINUTES.includes(o.minute as number) ? (o.minute as number) : DEFAULT_KAHF.minute,
  };
}

export const DEFAULT_SETTINGS: Settings = {
  settingsVersion: SETTINGS_VERSION,
  alerts: { fajr: 'adhan', dhuhr: 'adhan', asr: 'adhan', maghrib: 'adhan', isha: 'adhan' },
  adhanSource: 'muezzin',
  adhanFile: null,
  adhanSeconds: 0,
  // Fajr has an adhan of its own from the start: Sheikh Mohamed Omran's (Mohamed, 1 Jan).
  prayerAdhan: { fajr: DEFAULT_FAJR_ADHAN, dhuhr: null, asr: null, maghrib: null, isha: null },
  preAlarms: NO_PRE_ALARMS,
  // Twenty minutes before sunrise and before Maghrib, for everyone (Mohamed, 2 Jan 2027).
  reminders: {
    m: { on: true, anchor: 'before', minutes: 20 },
    e: { on: true, anchor: 'before', minutes: 20 },
  },
  azkarAlertInWidget: true,
  // Mohamed, 20 Dec: the vibration until the azkar are opened is on by default.
  azkarNudge: true,
  rawatib: true,
  adhanScreen: false,
  nextPrayerNote: true,
  adhanAwake: false,
  silence: DEFAULT_SILENCE,
  iqama: NO_IQAMA,
  kahf: DEFAULT_KAHF,
  classes: NO_CLASSES,
  sunrise: { alert: 'notify', showInWidget: false },
  offsets: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  location: RIYADH,
  method: 'ummalqura',
  asr: 'standard',
  fontSize: DEFAULT_FONT_SIZE,
  tapAnywhere: false,
  focusMode: 'light',
  azkarSettingsSeen: false,
  onboarded: false,
  countDirection: 'down',
  averagesSince: null,
  missedSince: null,
  counts: {},
  order: [],
  hidden: DEFAULT_HIDDEN,
  essentials: null,
  own: [],
  hisnFavorites: [],
  hisnLast: null,
  quick: [],
  beadsPins: [],
  riyadh: DEFAULT_RIYADH,
  library: DEFAULT_LIBRARY,
  hadithFavorites: [],
  kunuzSaved: [],
  clips: [],
  hadithLast: null,
  nawawiMemo: {},
  talib: DEFAULT_TALIB,
  talibPrograms: [],
  talibTrash: [],
  wird: DEFAULT_WIRD,
  quranNotes: [],
  quranMarks: [],
  quran: DEFAULT_QURAN,
  vibration: { adhan: true, notifications: true, zikrDone: true, zikrCount: true },
  muezzin: DEFAULT_MUEZZIN,
  widgetTheme: 'dark',
  widgetFont: 1,
  widgetStyle: 'auto',
  widgetOpacity: 1,
  widgetShow: { temp: true, seconds: true, azkar: true, date: true, next: true, mark: true },
  updateDismissed: 0,
  tourSeen: false,
  tourLamp: false,
  discovered: [],
  showWeather: true,
  backgroundTone: 'gold',
  decor: true,
  language: 'ar',
  appearance: 'light',
  themeId: DEFAULT_THEME_ID,
};

/** Widget text size steps (Settings → Widget). */
export const WIDGET_FONT = { min: 0.8, max: 1.4, step: 0.1 } as const;

const ALERT_MODES: readonly AlertMode[] = ['adhan', 'notify', 'silent'];

const clamp = (n: unknown, min: number, max: number, fallback: number): number => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : fallback;
};

/** Widget background opacity steps (Settings → الودجتات). */
export const WIDGET_OPACITY = { min: 0.4, max: 1, step: 0.1 } as const;

/** The background opacity, on its 0.1 steps, within its range (1 when unset or broken). */
export function cleanWidgetOpacity(n: unknown): number {
  const v = Number(n);
  if (n === undefined || n === null || !Number.isFinite(v)) return 1;
  return Math.round(Math.max(WIDGET_OPACITY.min, Math.min(WIDGET_OPACITY.max, v)) * 10) / 10;
}

/**
 * The background transparency shown in Settings (Mohamed, 21 Dec 07:33: «شفافية الخلفية» must rise as the
 * background gets more see-through): the stored value stays the opacity, the control shows and steps the
 * transparency, 0% (solid) to 60% (the most see-through the widgets allow).
 */
export function widgetTransparency(opacity: number): number {
  return Math.round((1 - cleanWidgetOpacity(opacity)) * 100);
}

/** One step of the transparency control: `more` makes the background more see-through. */
export function stepWidgetTransparency(opacity: number, more: boolean): number {
  return cleanWidgetOpacity(cleanWidgetOpacity(opacity) + (more ? -WIDGET_OPACITY.step : WIDGET_OPACITY.step));
}

/** What the widgets show; the temperature follows the older «showWeather» for settings saved before it. */
function cleanWidgetShow(raw: unknown, showWeather: boolean): WidgetShow {
  const w = (raw ?? {}) as Partial<WidgetShow>;
  const on = (v: unknown, fallback = true) => (typeof v === 'boolean' ? v : fallback);
  return { temp: on(w.temp, showWeather), seconds: on(w.seconds), azkar: on(w.azkar), date: on(w.date), next: on(w.next), mark: on(w.mark) };
}

/** The widget text size, on its 0.1 steps, within its range (1 when unset or broken). */
export function cleanWidgetFont(n: unknown): number {
  const v = Number(n);
  if (n === undefined || n === null || !Number.isFinite(v)) return 1;
  return Math.round(Math.max(WIDGET_FONT.min, Math.min(WIDGET_FONT.max, v)) * 10) / 10;
}

export function mergeSettings(raw: unknown): Settings {
  const s = (raw ?? {}) as Partial<Settings>;
  const alerts = { ...DEFAULT_SETTINGS.alerts };
  const offsets = { ...DEFAULT_SETTINGS.offsets };
  for (const id of PRAYER_IDS) {
    const mode = s.alerts?.[id];
    if (mode && ALERT_MODES.includes(mode)) alerts[id] = mode;
    offsets[id] = clamp(s.offsets?.[id], -30, 30, 0);
  }
  const loc = s.location;
  const validLoc =
    loc &&
    Number.isFinite(loc.latitude) && Math.abs(loc.latitude) <= 90 &&
    Number.isFinite(loc.longitude) && Math.abs(loc.longitude) <= 180;
  return {
    settingsVersion: SETTINGS_VERSION,
    alerts,
    offsets,
    reminders: { m: mergeReminder(raw, 'm'), e: mergeReminder(raw, 'e') },
    azkarAlertInWidget: typeof s.azkarAlertInWidget === 'boolean' ? s.azkarAlertInWidget : true,
    azkarNudge: mergeNudge(s),
    rawatib: s.rawatib !== false,
    adhanScreen: s.adhanScreen === true,
    nextPrayerNote: s.nextPrayerNote !== false,
    // Not the old «adhanService»: that one was on for everyone.
    adhanAwake: s.adhanAwake === true,
    silence: cleanSilence(s.silence),
    iqama: cleanIqama(s.iqama),
    kahf: cleanKahf(s.kahf),
    classes: cleanClassReminder(s.classes),
    sunrise: {
      alert: migrateSunrise(s),
      showInWidget: s.sunrise?.showInWidget === true,
    },
    vibration: mergeVibration(raw),
    location: validLoc
      ? {
          latitude: loc.latitude,
          longitude: loc.longitude,
          label: String(loc.label || 'موقعي'),
          ...(typeof loc.placeId === 'string' ? { placeId: loc.placeId } : {}),
          ...(typeof loc.area === 'string' && loc.area ? { area: loc.area } : {}),
        }
      : DEFAULT_SETTINGS.location,
    method: isCalcMethod(s.method) ? s.method : (RENAMED_METHODS[String(s.method)] ?? 'ummalqura'),
    asr: s.asr === 'hanafi' ? 'hanafi' : 'standard',
    fontSize: migrateFontSize(s),
    tapAnywhere: s.tapAnywhere === true,
    focusMode: cleanFocus(s.focusMode),
    azkarSettingsSeen: s.azkarSettingsSeen === true,
    // Settings saved by an earlier version (before the tour existed) belong to someone already using the app.
    onboarded: s.onboarded === true || (s.onboarded === undefined && typeof s.settingsVersion === 'number'),
    countDirection: s.countDirection === 'up' ? 'up' : 'down',
    averagesSince: typeof s.averagesSince === 'number' && Number.isFinite(s.averagesSince) ? s.averagesSince : null,
    missedSince:
      s.missedSince && typeof s.missedSince.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.missedSince.day) && (s.missedSince.kind === 'm' || s.missedSince.kind === 'e')
        ? { day: s.missedSince.day, kind: s.missedSince.kind }
        : null,
    counts: cleanCounts(s.counts),
    order: cleanOrder(s.order),
    hidden: mergeHidden(s),
    essentials: cleanEssentials(s.essentials),
    own: cleanOwn(s.own),
    hisnFavorites: cleanChapterIds(s.hisnFavorites, HISN.length),
    hisnLast: cleanChapterIds([s.hisnLast], HISN.length)[0] ?? null,
    quick: cleanQuick(s.quick),
    beadsPins: cleanPins(s.beadsPins),
    riyadh: cleanRiyadh(s.riyadh),
    library: cleanLibrary(s.library),
    hadithFavorites: cleanHadithIds(s.hadithFavorites),
    kunuzSaved: cleanKunuz(s.kunuzSaved),
    clips: cleanKept(s.clips),
    hadithLast: cleanHadithIds([s.hadithLast])[0] ?? null,
    nawawiMemo: cleanNawawiMemo(s.nawawiMemo),
    talib: cleanTalib(s.talib),
    talibPrograms: cleanPrograms(s.talibPrograms, cleanTalib(s.talib)),
    talibTrash: cleanTrash(s.talibTrash),
    wird: cleanWird(s.wird),
    quranNotes: cleanNotes(s.quranNotes),
    quranMarks: cleanMarks(s.quranMarks),
    quran: cleanQuran(s.quran),
    muezzin: migrateMuezzin(s.muezzin),
    adhanSource: s.adhanSource === 'file' && cleanPick(s.adhanFile) ? 'file' : 'muezzin',
    adhanFile: cleanPick(s.adhanFile),
    adhanSeconds: ADHAN_SECONDS.includes(s.adhanSeconds as number) ? (s.adhanSeconds as number) : 0,
    prayerAdhan: migrateFajrAdhan(s),
    preAlarms: cleanPreAlarms(s.preAlarms, cleanKept(s.clips)),
    widgetTheme: s.widgetTheme && WIDGET_THEMES.includes(s.widgetTheme) ? s.widgetTheme : 'dark',
    widgetFont: cleanWidgetFont(s.widgetFont),
    // «الافتراضي» until a look is chosen in Settings (fresh install and upgrade alike).
    widgetStyle: s.widgetStyle && WIDGET_STYLES.includes(s.widgetStyle as WidgetStyle) ? (s.widgetStyle as WidgetStyle) : 'auto',
    widgetOpacity: cleanWidgetOpacity(s.widgetOpacity),
    widgetShow: cleanWidgetShow(s.widgetShow, s.showWeather !== false),
    showWeather: s.showWeather !== false,
    backgroundTone: BACKGROUND_TONES.includes(s.backgroundTone as BackgroundTone) ? (s.backgroundTone as BackgroundTone) : 'gold',
    decor: s.decor !== false,
    updateDismissed: typeof s.updateDismissed === 'number' && Number.isInteger(s.updateDismissed) && s.updateDismissed > 0 ? s.updateDismissed : 0,
    tourSeen: s.tourSeen === true,
    tourLamp: s.tourLamp === true,
    discovered: cleanDiscovered(s.discovered),
    language: s.language && LANGS.includes(s.language) ? s.language : 'ar',
    appearance: s.appearance && APPEARANCES.includes(s.appearance) ? s.appearance : 'light',
    themeId: typeof s.themeId === 'string' && /^[a-z-]{2,32}$/.test(s.themeId) ? s.themeId : DEFAULT_THEME_ID,
  };
}

function cleanPick(p: unknown): PickedSound | null {
  const o = p as { uri?: unknown; name?: unknown } | null | undefined;
  return o && typeof o.uri === 'string' && o.uri.length > 0 ? { uri: o.uri, name: typeof o.name === 'string' ? o.name : '' } : null;
}

export function cleanPrayerAdhan(raw: unknown): PrayerAdhan | null {
  const o = raw as { source?: unknown; muezzin?: unknown; file?: unknown } | null | undefined;
  if (!o || typeof o !== 'object') return null;
  if (o.source === 'muezzin' && MUEZZINS.some((m) => m.id === o.muezzin)) return { source: 'muezzin', muezzin: o.muezzin as MuezzinId };
  const file = o.source === 'file' ? cleanPick(o.file) : null;
  return file ? { source: 'file', file } : null;
}

/**
 * Sheikh Mohamed Omran's adhan becomes Fajr's on every phone, once, with the update to version 10 (Mohamed, 1 Jan: «المرة
 * الجاية بس»), and once more with version 11 (2 Jan: «تخليه ديفولت بالقوة»: on his own phone it was not heard). It is kept with
 * the new version, so whoever changes it afterwards keeps his choice for good.
 */
function migrateFajrAdhan(s: Partial<Settings>): Record<PrayerId, PrayerAdhan | null> {
  const kept = cleanPrayerAdhans(s.prayerAdhan);
  return before(s, 11) ? { ...kept, fajr: DEFAULT_FAJR_ADHAN } : kept;
}

function cleanPrayerAdhans(raw: unknown): Record<PrayerId, PrayerAdhan | null> {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  // A Fajr adhan is kept for Fajr alone.
  const fits = (id: PrayerId, a: PrayerAdhan | null) => (a?.source === 'muezzin' && id !== 'fajr' && !VOICES.some((m) => m.id === a.muezzin) ? null : a);
  return Object.fromEntries(PRAYER_IDS.map((id) => [id, fits(id, cleanPrayerAdhan(o[id]))])) as Record<PrayerId, PrayerAdhan | null>;
}

export function cleanPreAlarm(p: unknown, clips: readonly KeptClip[] = []): PreAlarm {
  const o = (p ?? {}) as Partial<PreAlarm>;
  const sound = PRE_ALARM_SOUNDS.includes(o.sound as PreAlarmSound) ? (o.sound as PreAlarmSound) : DEFAULT_PRE_ALARM.sound;
  const pick = cleanPick(o.pick);
  const suggested = clipSound(o.suggested, clips) ? o.suggested : undefined;
  return {
    on: o.on === true,
    minutes: typeof o.minutes === 'number' && Number.isFinite(o.minutes) ? clampPreMinutes(o.minutes) : DEFAULT_PRE_ALARM.minutes,
    // A ringtone or file that was never picked, or a suggestion no longer offered, falls back to the takbir.
    sound: ((sound === 'ringtone' || sound === 'file') && !pick) || (sound === 'suggested' && !suggested) ? 'takbir' : sound,
    pick,
    ...(suggested ? { suggested } : {}),
    seconds: PRE_ALARM_SECONDS.includes(o.seconds as number) ? (o.seconds as number) : DEFAULT_PRE_ALARM.seconds,
  };
}

function cleanPreAlarms(p: unknown, clips: readonly KeptClip[]): Record<PrayerId, PreAlarm> {
  const o = (p ?? {}) as Partial<Record<PrayerId, unknown>>;
  return { fajr: cleanPreAlarm(o.fajr, clips), dhuhr: cleanPreAlarm(o.dhuhr, clips), asr: cleanPreAlarm(o.asr, clips), maghrib: cleanPreAlarm(o.maghrib, clips), isha: cleanPreAlarm(o.isha, clips) };
}

/** Settings before v4 had one switch per reminder and one shared "minutes after". */
type LegacyFields = { morningReminder?: unknown; eveningReminder?: unknown; reminderOffsetMin?: unknown; vibrate?: unknown };


/**
 * Settings saved before version 6 that still hold the old evening default (on, 15 minutes after Asr)
 * never changed it: they move to the new default, 20 minutes before Maghrib (Mohamed, 20 Dec). A
 * reminder someone switched off or set to another time is kept as it is.
 */
/**
 * «تنبيه باهتزاز حتى فتح الأذكار» is on by default from version 7 (Mohamed, 20 Dec). Settings
 * saved before it held the old default (off) unless switched on, so they turn on once; from
 * version 7 a saved choice is kept, and a switched-off one stays off.
 */
function mergeNudge(s: Partial<Settings>): boolean {
  // And once more with version 11 (Mohamed, 2 Jan 2027: «مفتوح ديفولت عند كل الناس، اللي قبل واللي هينزلوا»).
  if (before(s, 11)) return true;
  return typeof s.azkarNudge === 'boolean' ? s.azkarNudge : DEFAULT_SETTINGS.azkarNudge;
}

/**
 * Every dhikr is on from version 8 (Mohamed, 31 Dec), for those who already use the app too: a list the app itself had
 * switched off turns on once. A list the user made is kept, and from version 8 so is any list.
 */
function mergeHidden(s: Partial<Settings>): readonly string[] {
  if (s.hidden === undefined) return DEFAULT_HIDDEN;
  const hidden = cleanHidden(s.hidden);
  const beforeV8 = typeof s.settingsVersion !== 'number' || s.settingsVersion < 8;
  return beforeV8 && wasDefaultHidden(hidden) ? DEFAULT_HIDDEN : hidden;
}

function mergeReminder(raw: unknown, kind: SessionKind): AzkarReminder {
  const r = readReminder(raw, kind);
  // On every phone, once, with version 11: on, and twenty minutes before the end of its time (Mohamed, 2 Jan 2027). Its sound
  // stays as it was chosen, and whoever changes the rest afterwards keeps his choice.
  return before((raw ?? {}) as Partial<Settings>, 11) ? { ...r, ...DEFAULT_SETTINGS.reminders[kind] } : r;
}

function readReminder(raw: unknown, kind: SessionKind): AzkarReminder {
  const s = (raw ?? {}) as Partial<Settings> & LegacyFields;
  const r = s.reminders?.[kind];
  const fallback = DEFAULT_SETTINGS.reminders[kind];
  if (r && typeof r === 'object') {
    return {
      on: typeof r.on === 'boolean' ? r.on : fallback.on,
      anchor: r.anchor === 'before' || r.anchor === 'after' ? r.anchor : fallback.anchor,
      minutes: clamp(r.minutes, REMINDER_MINUTES.min, REMINDER_MINUTES.max, fallback.minutes),
      ...(clipSound(r.sound, cleanKept(s.clips)) ? { sound: r.sound } : {}),
    };
  }
  const legacyOn = kind === 'm' ? s.morningReminder : s.eveningReminder;
  // Nothing stored for it at all: the default as it is now.
  if (legacyOn === undefined && s.reminderOffsetMin === undefined) return fallback;
  return {
    on: typeof legacyOn === 'boolean' ? legacyOn : fallback.on,
    anchor: 'after',
    minutes: clamp(s.reminderOffsetMin, REMINDER_MINUTES.min, REMINDER_MINUTES.max, fallback.minutes),
  };
}

function mergeVibration(raw: unknown): Settings['vibration'] {
  const s = (raw ?? {}) as Partial<Settings> & LegacyFields;
  const v = s.vibration;
  const bool = (x: unknown, d: boolean) => (typeof x === 'boolean' ? x : d);
  const legacy = bool(s.vibrate, true);
  return {
    adhan: bool(v?.adhan, legacy),
    notifications: bool(v?.notifications, true),
    zikrDone: bool(v?.zikrDone, true),
    zikrCount: bool(v?.zikrCount, true),
  };
}

function migrateMuezzin(raw: unknown): MuezzinId {
  const id = typeof raw === 'string' ? (MUEZZIN_MOVES[raw] ?? raw) : '';
  // The voice of every prayer is never an adhan that is Fajr's alone.
  return VOICES.some((m) => m.id === id) ? (id as MuezzinId) : DEFAULT_MUEZZIN;
}

/**
 * Sunrise alerts were silent by default before version 5; settings saved then
 * carry that old default, so they move to the new one (a notification with
 * the short takbir, vibrating like the prayers).
 */
function migrateSunrise(s: Partial<Settings>): SunriseAlert {
  const alert = s.sunrise?.alert && SUNRISE_ALERTS.includes(s.sunrise.alert) ? s.sunrise.alert : DEFAULT_SETTINGS.sunrise.alert;
  const beforeV5 = typeof s.settingsVersion !== 'number' || s.settingsVersion < 5;
  return beforeV5 && alert === 'silent' ? 'notify' : alert;
}

/** Settings that still hold a default of before (22 in version 1, then 19 until version 9) move to today's. */
function migrateFontSize(s: Partial<Settings>): number {
  const size = clamp(s.fontSize, FONT_SIZE.min, FONT_SIZE.max, DEFAULT_FONT_SIZE);
  const isV1 = typeof s.settingsVersion !== 'number' || s.settingsVersion < 2;
  const beforeV9 = typeof s.settingsVersion !== 'number' || s.settingsVersion < 9;
  return (isV1 && size === V1_DEFAULT_FONT_SIZE) || (beforeV9 && size === V8_DEFAULT_FONT_SIZE) ? DEFAULT_FONT_SIZE : size;
}

export function withOffset(settings: Settings, id: PrayerId, delta: number): Settings {
  const next = Math.max(-30, Math.min(30, settings.offsets[id] + delta));
  return { ...settings, offsets: { ...settings.offsets, [id]: next } };
}

export function withAlert(settings: Settings, id: PrayerId, mode: AlertMode): Settings {
  return { ...settings, alerts: { ...settings.alerts, [id]: mode } };
}
