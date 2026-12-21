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
  /** Day or night when it was fetched; isDayAt decides for any other moment. */
  readonly day: boolean;
  /** Today's sunrise and sunset there (epoch ms), when Open-Meteo gave them. */
  readonly sunrise?: number;
  readonly sunset?: number;
  /** Today's hours (epoch ms of each hour, °C rounded, WMO code): the weather beside each prayer (Mohamed, 21 Dec). */
  readonly hours?: readonly HourWeather[];
  /** The clouds by height and how much the sun shone (absent in a reading kept from before 21 Dec). */
  readonly clouds?: Clouds;
}

export interface HourWeather {
  readonly t: number;
  readonly temp: number;
  readonly code: number;
  readonly clouds?: Clouds;
}

/**
 * What the code alone does not say (Mohamed, 21 Dec: «في شمس وسحاب غير لما يكون في سحاب بس»):
 * Open-Meteo gives code 3, overcast, whenever 80 % of the sky is covered, thin high cloud the sun
 * shines through included. The low and middle clouds (% of the sky) are the ones that hide it, and
 * `sun` is the share of the last quarter hour (of the hour, for an hour's forecast) it shone, 0 … 1.
 */
export interface Clouds {
  readonly low: number;
  readonly mid: number;
  readonly high: number;
  readonly sun: number;
}

/**
 * The sky as a picture (board «weathericons», 21 Dec): clear (the sun, or the moon at night), a few
 * clouds, the sun behind a cloud, a white-grey overcast, a dark one, fog, drizzle, rain, showers, snow,
 * thunder (and dust, which Open-Meteo's codes never give).
 */
export type WeatherKind = 'sun' | 'moon' | 'mostly' | 'partly' | 'cloud' | 'dark' | 'fog' | 'drizzle' | 'rain' | 'showers' | 'snow' | 'storm' | 'dust';
export const WEATHER_KINDS: readonly WeatherKind[] = ['sun', 'moon', 'mostly', 'partly', 'cloud', 'dark', 'fog', 'drizzle', 'rain', 'showers', 'snow', 'storm', 'dust'];

export const REFRESH_MS = 30 * 60_000;
export const STALE_MS = 2 * 60 * 60_000;

/** Two decimals: about a kilometre, enough for the weather and no more precise than needed. */
export const roundCoord = (v: number) => Math.round(v * 100) / 100;

/**
 * The WMO code as a picture (the board's table). Code 3 is read with the clouds when the reading has
 * them: the sun behind a cloud while the low and middle clouds leave it room (under half the sky) or
 * it still shone a quarter of the time; a dark overcast when they cover 85 % or more; else a white-grey
 * one. Without them (a reading kept from before) code 3 stays the white-grey overcast it was.
 */
export function weatherKind(code: number, day: boolean, clouds?: Clouds): WeatherKind {
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 80 && code <= 82) return 'showers';
  if (code >= 61 && code <= 67) return 'rain';
  if (code >= 51 && code <= 57) return 'drizzle';
  if (code === 45 || code === 48) return 'fog';
  if (code === 0) return day ? 'sun' : 'moon';
  if (code === 1) return 'mostly';
  if (code === 2) return 'partly';
  if (code === 3 && clouds) {
    const thick = Math.max(clouds.low, clouds.mid);
    if (thick < 50 || (day && clouds.sun >= 0.25)) return 'partly';
    return thick >= 85 ? 'dark' : 'cloud';
  }
  return 'cloud';
}

/**
 * A clear or nearly clear day whose sun is not bright (it shone less than half the time: dust, haze,
 * or just risen): a plain disc, without rays. Only with the clouds' reading.
 */
export function weatherDim(code: number, day: boolean, clouds?: Clouds): boolean {
  return day && code <= 1 && !!clouds && clouds.sun < 0.5;
}

/** The sky's picture at a moment: its kind, night (the moon), and a sun that is not bright (no rays). */
export interface WeatherLook {
  readonly kind: WeatherKind;
  readonly night: boolean;
  readonly dim: boolean;
}
export const weatherLook = (code: number, day: boolean, clouds?: Clouds): WeatherLook => ({ kind: weatherKind(code, day, clouds), night: !day, dim: weatherDim(code, day, clouds) });

/** The reading to show now at this place, or null (none, another place, or too old). */
export function shownWeather(w: Weather | null, now: number, lat: number, lon: number): Weather | null {
  if (!w) return null;
  if (w.lat !== roundCoord(lat) || w.lon !== roundCoord(lon)) return null;
  if (now - w.at > STALE_MS || w.at > now + 60_000) return null;
  return w;
}

/** Whether to ask for a new reading (also once for a kept reading from before the hours were asked for). */
export function weatherDue(w: Weather | null, now: number, lat: number, lon: number): boolean {
  return !w || w.lat !== roundCoord(lat) || w.lon !== roundCoord(lon) || now - w.at >= REFRESH_MS || !w.hours;
}

/**
 * Day or night at `ms`, by the sun and not by when the reading was fetched (Mohamed, 21 Dec: at
 * 6:51, after a 6:33 sunrise, the card still showed the moon of a 6:20 reading). The app's own
 * sunrise and maghrib come first, then the ones Open-Meteo gave, then the reading's own flag.
 */
export function isDayAt(w: Weather, ms: number, sunriseMs?: number, sunsetMs?: number): boolean {
  const rise = sunriseMs ?? w.sunrise;
  const set = sunsetMs ?? w.sunset;
  if (rise === undefined || set === undefined) return w.day;
  const day = 86_400_000;
  // Same clock time on another day (a list read after midnight, or an hour tomorrow).
  const shift = Math.round((ms - rise) / day) * day;
  return ms >= rise + shift && ms < set + shift;
}

/** The forecast for the hour nearest `ms` (within 90 minutes), or null. */
export function hourAt(w: Weather, ms: number): HourWeather | null {
  let best: HourWeather | null = null;
  for (const h of w.hours ?? []) if (!best || Math.abs(h.t - ms) < Math.abs(best.t - ms)) best = h;
  return best && Math.abs(best.t - ms) <= 90 * 60_000 ? best : null;
}

/** Reads Open-Meteo's answer; null when it is not what is expected. */
export function parseOpenMeteo(body: unknown, at: number, lat: number, lon: number): Weather | null {
  const b = body as { current?: Record<string, unknown>; daily?: Record<string, unknown> } | null;
  const cur = b?.current;
  const temp = cur?.temperature_2m;
  const code = cur?.weather_code;
  if (typeof temp !== 'number' || typeof code !== 'number' || !Number.isFinite(temp)) return null;
  const first = (v: unknown) => (Array.isArray(v) && typeof v[0] === 'number' ? v[0] : temp);
  const sec = (v: unknown) => (Array.isArray(v) && typeof v[0] === 'number' ? v[0] * 1000 : undefined);
  const hr = (b as { hourly?: Record<string, unknown> } | null)?.hourly;
  const ts = Array.isArray(hr?.time) ? (hr?.time as unknown[]) : [];
  const temps = Array.isArray(hr?.temperature_2m) ? (hr?.temperature_2m as unknown[]) : [];
  const codes = Array.isArray(hr?.weather_code) ? (hr?.weather_code as unknown[]) : [];
  const col = (k: string) => (Array.isArray(hr?.[k]) ? (hr?.[k] as unknown[]) : []);
  const [lows, mids, highs, suns] = ['cloud_cover_low', 'cloud_cover_mid', 'cloud_cover_high', 'sunshine_duration'].map(col);
  const hours: HourWeather[] = [];
  ts.forEach((tt, i) => {
    const tp = temps[i];
    const cd = codes[i];
    if (typeof tt === 'number' && typeof tp === 'number' && Number.isFinite(tp) && typeof cd === 'number') {
      const clouds = cloudsOf(lows[i], mids[i], highs[i], suns[i], 3600);
      hours.push(clouds ? { t: tt * 1000, temp: Math.round(tp), code: cd, clouds } : { t: tt * 1000, temp: Math.round(tp), code: cd });
    }
  });
  const clouds = cloudsOf(cur?.cloud_cover_low, cur?.cloud_cover_mid, cur?.cloud_cover_high, cur?.sunshine_duration, intervalOf(cur?.interval));
  return {
    at,
    lat: roundCoord(lat),
    lon: roundCoord(lon),
    temp: Math.round(temp),
    max: Math.round(first(b?.daily?.temperature_2m_max)),
    min: Math.round(first(b?.daily?.temperature_2m_min)),
    code,
    day: cur?.is_day !== 0,
    sunrise: sec(b?.daily?.sunrise),
    sunset: sec(b?.daily?.sunset),
    hours,
    ...(clouds ? { clouds } : {}),
  };
}

/** The current reading's span in seconds (a quarter hour unless Open-Meteo says otherwise). */
const intervalOf = (v: unknown) => (typeof v === 'number' && v > 0 ? v : 900);

/** The clouds by height and the share of `span` seconds the sun shone, when all are numbers. */
function cloudsOf(low: unknown, mid: unknown, high: unknown, sunshine: unknown, span: number): Clouds | undefined {
  const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  if (!ok(low) || !ok(mid) || !ok(sunshine)) return undefined;
  return { low, mid, high: ok(high) ? high : 0, sun: Math.max(0, Math.min(1, sunshine / span)) };
}

export const openMeteoUrl = (lat: number, lon: number) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${roundCoord(lat)}&longitude=${roundCoord(lon)}&current=temperature_2m,weather_code,is_day,cloud_cover_low,cloud_cover_mid,cloud_cover_high,sunshine_duration&hourly=temperature_2m,weather_code,cloud_cover_low,cloud_cover_mid,cloud_cover_high,sunshine_duration&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&forecast_days=2&timezone=auto&timeformat=unixtime`;
