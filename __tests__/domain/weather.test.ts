/** The temperature in the next-prayer card (Mohamed, 16 Dec). */
import { hourAt, isDayAt, openMeteoUrl, parseOpenMeteo, REFRESH_MS, roundCoord, shownWeather, STALE_MS, weatherDim, weatherDue, weatherKind, weatherLook } from '../../src/domain/weather';

const RIYADH = { lat: 24.7136, lon: 46.6753 };
const T = Date.UTC(2026, 11, 16, 16, 0);
const body = { current: { temperature_2m: 18.6, weather_code: 0, is_day: 0 }, daily: { temperature_2m_max: [24.2], temperature_2m_min: [11.4] } };

describe('reading Open-Meteo', () => {
  it('keeps the rounded degrees, the day\'s high and low, and the place rounded to about a kilometre', () => {
    const w = parseOpenMeteo(body, T, RIYADH.lat, RIYADH.lon)!;
    expect(w).toEqual({ at: T, lat: 24.71, lon: 46.68, temp: 19, max: 24, min: 11, code: 0, day: false, hours: [] });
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
  it('draws the sky by its code, day and night (the board\'s table)', () => {
    expect(weatherKind(0, true)).toBe('sun');
    expect(weatherKind(0, false)).toBe('moon');
    expect(weatherKind(1, false)).toBe('mostly');
    expect(weatherKind(2, true)).toBe('partly');
    expect(weatherKind(3, true)).toBe('cloud');
    expect(weatherKind(45, false)).toBe('fog');
    expect([51, 53, 55, 56, 57].map((c) => weatherKind(c, true))).toEqual(Array(5).fill('drizzle'));
    expect([61, 63, 65, 66, 67].map((c) => weatherKind(c, true))).toEqual(Array(5).fill('rain'));
    expect([80, 81, 82].map((c) => weatherKind(c, true))).toEqual(Array(3).fill('showers'));
    expect([71, 73, 75, 77, 85, 86].map((c) => weatherKind(c, true))).toEqual(Array(6).fill('snow'));
    expect([95, 96, 99].map((c) => weatherKind(c, true))).toEqual(Array(3).fill('storm'));
  });
});

describe('the weather beside each prayer, and day or night by the sun (Mohamed, 21 Dec)', () => {
  const H = 3_600_000;
  const rise = Date.UTC(2026, 11, 21, 3, 33); // 6:33 in Riyadh
  const set = Date.UTC(2026, 11, 21, 14, 9); // 17:09
  const start = Date.UTC(2026, 11, 21, 0, 0) / 1000;
  const hourly = {
    time: Array.from({ length: 24 }, (_, i) => start + i * 3600),
    temperature_2m: Array.from({ length: 24 }, (_, i) => 6 + i * 0.6),
    weather_code: Array.from({ length: 24 }, (_, i) => (i === 15 ? 61 : i === 9 ? 2 : 0)),
  };
  const w = parseOpenMeteo(
    { current: { temperature_2m: 6, weather_code: 0, is_day: 0 }, hourly, daily: { temperature_2m_max: [20], temperature_2m_min: [6], sunrise: [rise / 1000], sunset: [set / 1000] } },
    Date.UTC(2026, 11, 21, 3, 20),
    24.71,
    46.68,
  )!;

  it('keeps the hours, the sunrise and the sunset', () => {
    expect(w.hours).toHaveLength(24);
    expect(w.sunrise).toBe(rise);
    expect(w.sunset).toBe(set);
    expect(openMeteoUrl(24.71, 46.68)).toContain('hourly=temperature_2m,weather_code');
    expect(openMeteoUrl(24.71, 46.68)).toContain('timeformat=unixtime');
  });

  it('takes the nearest hour, and nothing more than 90 minutes away', () => {
    const dhuhr = Date.UTC(2026, 11, 21, 8, 51);
    expect(hourAt(w, dhuhr)).toEqual({ t: (start + 9 * 3600) * 1000, temp: Math.round(6 + 9 * 0.6), code: 2 });
    expect(hourAt(w, Date.UTC(2026, 11, 21, 15, 10))?.code).toBe(61);
    expect(hourAt(w, Date.UTC(2026, 11, 22, 3, 0))).toBeNull();
    expect(hourAt({ ...w, hours: undefined }, dhuhr)).toBeNull();
  });

  it('is day after sunrise even when the reading was fetched before it (the moon at 6:51 bug)', () => {
    expect(w.day).toBe(false);
    expect(isDayAt(w, Date.UTC(2026, 11, 21, 3, 51))).toBe(true);
    expect(isDayAt(w, Date.UTC(2026, 11, 21, 3, 20))).toBe(false);
    expect(isDayAt(w, set + H)).toBe(false);
    // The app's own sunrise and maghrib come first.
    expect(isDayAt(w, Date.UTC(2026, 11, 21, 3, 40), Date.UTC(2026, 11, 21, 3, 45), set)).toBe(false);
    // Without them, the reading's own flag.
    expect(isDayAt({ ...w, sunrise: undefined, sunset: undefined }, Date.UTC(2026, 11, 21, 9))).toBe(false);
  });

  it('asks once again for a kept reading from before the hours', () => {
    const old = { ...w, hours: undefined };
    expect(weatherDue(old, w.at + 60_000, 24.71, 46.68)).toBe(true);
    expect(weatherDue(w, w.at + 60_000, 24.71, 46.68)).toBe(false);
  });
});

describe('the sun and the clouds as they are (Mohamed, 21 Dec: «في شمس وسحاب غير لما يكون في سحاب بس»)', () => {
  const thin = { low: 0, mid: 0, high: 100, sun: 1 };
  it('code 3 under thin high cloud with the sun shining the whole hour: the sun behind a cloud, not a cloud alone', () => {
    expect(weatherKind(3, true, thin)).toBe('partly');
    // Low and middle clouds that hide it: a white-grey overcast; 85 % or more: a dark one.
    expect(weatherKind(3, true, { low: 60, mid: 20, high: 100, sun: 0 })).toBe('cloud');
    expect(weatherKind(3, true, { low: 40, mid: 90, high: 0, sun: 0 })).toBe('dark');
    // Thick cloud, yet the sun shone a quarter of the time or more: still behind a cloud.
    expect(weatherKind(3, true, { low: 70, mid: 0, high: 0, sun: 0.3 })).toBe('partly');
    // At night only the clouds tell.
    expect(weatherKind(3, false, thin)).toBe('partly');
    expect(weatherKind(3, false, { low: 90, mid: 0, high: 0, sun: 0 })).toBe('dark');
  });

  it('keeps a reading kept from before (no clouds) as it was drawn: code 3 a cloud', () => {
    expect(weatherKind(3, true)).toBe('cloud');
    expect(weatherDim(0, true)).toBe(false);
  });

  it('a clear sun that is not bright (it shone under half the time) is a plain disc', () => {
    expect(weatherDim(0, true, { low: 0, mid: 0, high: 0, sun: 0.2 })).toBe(true);
    expect(weatherDim(1, true, { low: 0, mid: 0, high: 0, sun: 0.9 })).toBe(false);
    expect(weatherDim(0, false, { low: 0, mid: 0, high: 0, sun: 0 })).toBe(false);
    expect(weatherDim(3, true, thin)).toBe(false);
    expect(weatherLook(0, false)).toEqual({ kind: 'moon', night: true, dim: false });
  });

  it('asks for the clouds by height and the sunshine, and reads them now and for each hour', () => {
    const url = openMeteoUrl(24.71, 46.68);
    expect(url).toContain('current=temperature_2m,weather_code,is_day,cloud_cover_low,cloud_cover_mid,cloud_cover_high,sunshine_duration');
    expect(url).toContain('hourly=temperature_2m,weather_code,cloud_cover_low,cloud_cover_mid,cloud_cover_high,sunshine_duration');
    const T0 = Date.UTC(2026, 11, 21, 10, 0);
    const w = parseOpenMeteo(
      {
        current: { temperature_2m: 15, weather_code: 3, is_day: 1, interval: 900, cloud_cover_low: 0, cloud_cover_mid: 0, cloud_cover_high: 100, sunshine_duration: 900 },
        hourly: { time: [T0 / 1000], temperature_2m: [15], weather_code: [3], cloud_cover_low: [0], cloud_cover_mid: [0], cloud_cover_high: [100], sunshine_duration: [1800] },
        daily: { temperature_2m_max: [18], temperature_2m_min: [9] },
      },
      T0,
      24.71,
      46.68,
    )!;
    expect(w.clouds).toEqual({ low: 0, mid: 0, high: 100, sun: 1 });
    expect(w.hours?.[0].clouds).toEqual({ low: 0, mid: 0, high: 100, sun: 0.5 });
    expect(weatherKind(w.code, w.day, w.clouds)).toBe('partly');
    // Without them (an older answer): no clouds, the code alone.
    expect(parseOpenMeteo(body, T, 0, 0)?.clouds).toBeUndefined();
  });
});
