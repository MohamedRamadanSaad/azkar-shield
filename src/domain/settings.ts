/** Default settings and a defensive merge for stored settings. */
import { DEFAULT_MUEZZIN, MUEZZINS } from '../data/muezzins';
import type { AlertMode, Appearance, CalcMethod, Lang, MuezzinId, PrayerId, Settings, WidgetTheme } from './types';
import { PRAYER_IDS } from './prayerTimes';

export const RIYADH = { latitude: 24.7136, longitude: 46.6753, label: 'الرياض' } as const;

export const SETTINGS_METHODS: readonly CalcMethod[] = ['ummalqura', 'egyptian'];
export const WIDGET_THEMES: readonly WidgetTheme[] = ['dark', 'light'];

export const SETTINGS_VERSION = 3;
export const LANGS: readonly Lang[] = ['ar', 'en'];
export const APPEARANCES: readonly Appearance[] = ['light', 'dark'];
export const DEFAULT_THEME_ID = 'emerald';
/** Voices removed in v3 and what replaces them. */
const MUEZZIN_MOVES: Record<string, MuezzinId> = { added: 'qassas', chime: 'mulla' };
/** Reading size for the azkar text. Version 1 used 22, which read too large. */
export const DEFAULT_FONT_SIZE = 19;
const V1_DEFAULT_FONT_SIZE = 22;

export const DEFAULT_SETTINGS: Settings = {
  settingsVersion: SETTINGS_VERSION,
  alerts: { fajr: 'adhan', dhuhr: 'adhan', asr: 'adhan', maghrib: 'adhan', isha: 'adhan' },
  morningReminder: true,
  eveningReminder: true,
  reminderOffsetMin: 15,
  offsets: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  location: RIYADH,
  method: 'ummalqura',
  fontSize: DEFAULT_FONT_SIZE,
  vibrate: true,
  muezzin: DEFAULT_MUEZZIN,
  widgetTheme: 'dark',
  language: 'ar',
  appearance: 'light',
  themeId: DEFAULT_THEME_ID,
};

const ALERT_MODES: readonly AlertMode[] = ['adhan', 'notify', 'silent'];

const clamp = (n: unknown, min: number, max: number, fallback: number): number => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : fallback;
};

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
    morningReminder: typeof s.morningReminder === 'boolean' ? s.morningReminder : true,
    eveningReminder: typeof s.eveningReminder === 'boolean' ? s.eveningReminder : true,
    vibrate: typeof s.vibrate === 'boolean' ? s.vibrate : true,
    reminderOffsetMin: clamp(s.reminderOffsetMin, 0, 120, 15),
    location: validLoc
      ? {
          latitude: loc.latitude,
          longitude: loc.longitude,
          label: String(loc.label || 'موقعي'),
          ...(typeof loc.placeId === 'string' ? { placeId: loc.placeId } : {}),
        }
      : DEFAULT_SETTINGS.location,
    method: s.method && SETTINGS_METHODS.includes(s.method) ? s.method : 'ummalqura',
    fontSize: migrateFontSize(s),
    muezzin: migrateMuezzin(s.muezzin),
    widgetTheme: s.widgetTheme && WIDGET_THEMES.includes(s.widgetTheme) ? s.widgetTheme : 'dark',
    language: s.language && LANGS.includes(s.language) ? s.language : 'ar',
    appearance: s.appearance && APPEARANCES.includes(s.appearance) ? s.appearance : 'light',
    themeId: typeof s.themeId === 'string' && /^[a-z-]{2,32}$/.test(s.themeId) ? s.themeId : DEFAULT_THEME_ID,
  };
}

function migrateMuezzin(raw: unknown): MuezzinId {
  const id = typeof raw === 'string' ? (MUEZZIN_MOVES[raw] ?? raw) : '';
  return MUEZZINS.some((m) => m.id === id) ? (id as MuezzinId) : DEFAULT_MUEZZIN;
}

/** Version-1 settings stored the old default (22); move those to the new default. */
function migrateFontSize(s: Partial<Settings>): number {
  const size = clamp(s.fontSize, 16, 34, DEFAULT_FONT_SIZE);
  const isV1 = typeof s.settingsVersion !== 'number' || s.settingsVersion < 2;
  return isV1 && size === V1_DEFAULT_FONT_SIZE ? DEFAULT_FONT_SIZE : size;
}

export function withOffset(settings: Settings, id: PrayerId, delta: number): Settings {
  const next = Math.max(-30, Math.min(30, settings.offsets[id] + delta));
  return { ...settings, offsets: { ...settings.offsets, [id]: next } };
}

export function withAlert(settings: Settings, id: PrayerId, mode: AlertMode): Settings {
  return { ...settings, alerts: { ...settings.alerts, [id]: mode } };
}
