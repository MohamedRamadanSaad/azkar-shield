/** Default settings and a defensive merge for stored settings. */
import { DEFAULT_MUEZZIN, MUEZZINS } from '../data/muezzins';
import type { AlertMode, CalcMethod, PrayerId, Settings, WidgetTheme } from './types';
import { PRAYER_IDS } from './prayerTimes';

export const RIYADH = { latitude: 24.7136, longitude: 46.6753, label: 'الرياض' } as const;

export const SETTINGS_METHODS: readonly CalcMethod[] = ['ummalqura', 'egyptian'];
export const WIDGET_THEMES: readonly WidgetTheme[] = ['dark', 'light'];

export const SETTINGS_VERSION = 2;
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
  muezzin: DEFAULT_MUEZZIN,
  fajrVariant: true,
  widgetTheme: 'dark',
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
    muezzin: MUEZZINS.some((m) => m.id === s.muezzin) ? s.muezzin! : DEFAULT_MUEZZIN,
    fajrVariant: typeof s.fajrVariant === 'boolean' ? s.fajrVariant : true,
    widgetTheme: s.widgetTheme && WIDGET_THEMES.includes(s.widgetTheme) ? s.widgetTheme : 'dark',
  };
}

/** Version-1 settings stored the old default (22); move those to the new default. */
function migrateFontSize(s: Partial<Settings>): number {
  const size = clamp(s.fontSize, 16, 34, DEFAULT_FONT_SIZE);
  const isV1 = typeof s.settingsVersion !== 'number' || s.settingsVersion < SETTINGS_VERSION;
  return isV1 && size === V1_DEFAULT_FONT_SIZE ? DEFAULT_FONT_SIZE : size;
}

export function withOffset(settings: Settings, id: PrayerId, delta: number): Settings {
  const next = Math.max(-30, Math.min(30, settings.offsets[id] + delta));
  return { ...settings, offsets: { ...settings.offsets, [id]: next } };
}

export function withAlert(settings: Settings, id: PrayerId, mode: AlertMode): Settings {
  return { ...settings, alerts: { ...settings.alerts, [id]: mode } };
}
