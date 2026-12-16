/**
 * The temperature in the next-prayer card (Mohamed, 16 Dec; board e3adf02f, shared by all three
 * options): from Open-Meteo (free, no key, CC BY 4.0, credited on the sources page) at the
 * place saved in the app, rounded to about a kilometre. Fetched at most every half hour; the last
 * reading is kept and shown at once, and hidden after two hours without a new one (offline).
 */
export interface Weather {
  /** When it was fetched (epoch ms). */
  readonly at: number;
  /** Where (rounded, see roundCoord), so a reading from another city is never shown. */
  readonly lat: number;
  readonly lon: number;
  /** °C, rounded. */
  readonly temp: number;
  readonly max: number;
  readonly min: number;
  /** WMO weather code. */
  readonly code: number;
  readonly day: boolean;
}

export type WeatherKind = 'sun' | 'moon' | 'partly' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm' | 'dust';

export const REFRESH_MS = 30 * 60_000;
export const STALE_MS = 2 * 60 * 60_000;

/** Two decimals: about a kilometre, enough for the weather and no more precise than needed. */
export const roundCoord = (v: number) => Math.round(v * 100) / 100;

/** The WMO code as a picture; clear and mostly clear follow day and night. */
export function weatherKind(code: number, day: boolean): WeatherKind {
  if (code <= 1) return day ? 'sun' : 'moon';
  if (code === 2) return 'partly';
  if (code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'cloud';
}

/** The reading to show now at this place, or null (none, another place, or too old). */
export function shownWeather(w: Weather | null, now: number, lat: number, lon: number): Weather | null {
  if (!w) return null;
  if (w.lat !== roundCoord(lat) || w.lon !== roundCoord(lon)) return null;
  if (now - w.at > STALE_MS || w.at > now + 60_000) return null;
  return w;
}

/** Whether to ask for a new reading. */
export function weatherDue(w: Weather | null, now: number, lat: number, lon: number): boolean {
  return !w || w.lat !== roundCoord(lat) || w.lon !== roundCoord(lon) || now - w.at >= REFRESH_MS;
}

/** Reads Open-Meteo's answer; null when it is not what is expected. */
export function parseOpenMeteo(body: unknown, at: number, lat: number, lon: number): Weather | null {
  const b = body as { current?: Record<string, unknown>; daily?: Record<string, unknown> } | null;
  const cur = b?.current;
  const temp = cur?.temperature_2m;
  const code = cur?.weather_code;
  if (typeof temp !== 'number' || typeof code !== 'number' || !Number.isFinite(temp)) return null;
  const first = (v: unknown) => (Array.isArray(v) && typeof v[0] === 'number' ? v[0] : temp);
  return {
    at,
    lat: roundCoord(lat),
    lon: roundCoord(lon),
    temp: Math.round(temp),
    max: Math.round(first(b?.daily?.temperature_2m_max)),
    min: Math.round(first(b?.daily?.temperature_2m_min)),
    code,
    day: cur?.is_day !== 0,
  };
}

export const openMeteoUrl = (lat: number, lon: number) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${roundCoord(lat)}&longitude=${roundCoord(lon)}&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto`;
