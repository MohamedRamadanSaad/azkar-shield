/** The temperature in the next-prayer card (Mohamed, 16 Dec). */
import { openMeteoUrl, parseOpenMeteo, REFRESH_MS, roundCoord, shownWeather, STALE_MS, weatherDue, weatherKind } from '../../src/domain/weather';

const RIYADH = { lat: 24.7136, lon: 46.6753 };
const T = Date.UTC(2026, 11, 16, 16, 0);
const body = { current: { temperature_2m: 18.6, weather_code: 0, is_day: 0 }, daily: { temperature_2m_max: [24.2], temperature_2m_min: [11.4] } };

describe('reading Open-Meteo', () => {
  it('keeps the rounded degrees, the day\'s high and low, and the place rounded to about a kilometre', () => {
    const w = parseOpenMeteo(body, T, RIYADH.lat, RIYADH.lon)!;
    expect(w).toEqual({ at: T, lat: 24.71, lon: 46.68, temp: 19, max: 24, min: 11, code: 0, day: false });
    expect(parseOpenMeteo({}, T, 0, 0)).toBeNull();
    expect(parseOpenMeteo({ current: { temperature_2m: 'x', weather_code: 0 } }, T, 0, 0)).toBeNull();
  });

  it('sends only the rounded place', () => {
    expect(openMeteoUrl(RIYADH.lat, RIYADH.lon)).toContain('latitude=24.71&longitude=46.68');
    expect(roundCoord(21.42251)).toBe(21.42);
  });
});

describe('when it shows and when it is asked again', () => {
  const w = parseOpenMeteo(body, T, RIYADH.lat, RIYADH.lon)!;
  it('shows the kept reading for two hours at the same place, then hides it', () => {
    expect(shownWeather(w, T + 60_000, RIYADH.lat, RIYADH.lon)).toBe(w);
    expect(shownWeather(w, T + STALE_MS + 1, RIYADH.lat, RIYADH.lon)).toBeNull();
    expect(shownWeather(w, T, 21.42, 39.83)).toBeNull();
  });
  it('asks again after half an hour or at a new place', () => {
    expect(weatherDue(null, T, RIYADH.lat, RIYADH.lon)).toBe(true);
    expect(weatherDue(w, T + REFRESH_MS - 1, RIYADH.lat, RIYADH.lon)).toBe(false);
    expect(weatherDue(w, T + REFRESH_MS, RIYADH.lat, RIYADH.lon)).toBe(true);
    expect(weatherDue(w, T, 21.42, 39.83)).toBe(true);
  });
  it('draws the sky by its code, day and night', () => {
    expect(weatherKind(0, true)).toBe('sun');
    expect(weatherKind(1, false)).toBe('moon');
    expect(weatherKind(2, true)).toBe('partly');
    expect(weatherKind(61, true)).toBe('rain');
    expect(weatherKind(95, true)).toBe('storm');
    expect(weatherKind(45, false)).toBe('fog');
  });
});
