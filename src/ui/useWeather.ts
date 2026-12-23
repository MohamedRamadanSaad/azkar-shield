/** The reading for the next-prayer card (domain/weather): the kept one at once, a new one when due. */
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { shownWeather, weatherDue, type Weather } from '../domain/weather';
import { fetchWeather, loadWeather } from '../services/weather';

export interface WeatherDeps {
  readonly load: () => Promise<Weather | null>;
  readonly fetch: (lat: number, lon: number) => Promise<Weather | null>;
}

const DEPS: WeatherDeps = { load: () => loadWeather(), fetch: (lat, lon) => fetchWeather(lat, lon) };

export function useWeather(on: boolean, lat: number, lon: number, now: number, deps: WeatherDeps = DEPS): Weather | null {
  const [w, setW] = useState<Weather | null>(null);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    let last: Weather | null = null;
    const refresh = () => {
      if (!weatherDue(last, Date.now(), lat, lon)) return;
      deps
        .fetch(lat, lon)
        .then((n) => {
          if (alive && n) setW((last = n));
        })
        .catch(() => undefined);
    };
    deps
      .load()
      .then((kept) => {
        if (!alive) return;
        last = kept;
        // The same reading read again (a kept page shown): nothing to redraw.
        if (kept) setW((was) => (was?.at === kept.at && was.lat === kept.lat && was.lon === kept.lon ? was : kept));
        refresh();
      })
      .catch(refresh);
    const sub = AppState.addEventListener('change', (st) => st === 'active' && refresh());
    const timer = setInterval(refresh, 5 * 60_000);
    return () => {
      alive = false;
      sub?.remove();
      clearInterval(timer);
    };
  }, [on, lat, lon, deps]);
  return on ? shownWeather(w, now, lat, lon) : null;
}
