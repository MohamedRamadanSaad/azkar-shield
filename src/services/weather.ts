/** Fetches and keeps the temperature (domain/weather). */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { openMeteoUrl, parseOpenMeteo, type Weather } from '../domain/weather';

export const WEATHER_KEY = 'weather.last.v1';
type Storage = Pick<typeof AsyncStorage, 'getItem' | 'setItem'>;

export async function loadWeather(storage: Storage = AsyncStorage): Promise<Weather | null> {
  try {
    const raw = await storage.getItem(WEATHER_KEY);
    return raw ? (JSON.parse(raw) as Weather) : null;
  } catch {
    return null;
  }
}

export async function fetchWeather(lat: number, lon: number, now: number = Date.now(), storage: Storage = AsyncStorage, timeoutMs = 8000): Promise<Weather | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(openMeteoUrl(lat, lon), { signal: ctrl.signal });
    if (!res.ok) return null;
    const w = parseOpenMeteo(await res.json(), now, lat, lon);
    if (w) await storage.setItem(WEATHER_KEY, JSON.stringify(w)).catch(() => undefined);
    return w;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
