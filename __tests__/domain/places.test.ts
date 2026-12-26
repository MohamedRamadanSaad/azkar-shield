import { PLACES, normalizeArabic, searchPlaces } from '../../src/data/places';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { DEFAULT_SETTINGS, RIYADH, mergeSettings, withOffset } from '../../src/domain/settings';

describe('places', () => {
  it('has unique ids, valid coordinates and a method per group', () => {
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
    for (const p of PLACES) {
      expect(Math.abs(p.latitude)).toBeLessThanOrEqual(90);
      expect(Math.abs(p.longitude)).toBeLessThanOrEqual(180);
      expect(p.method).toBe({ riyadh: 'ummalqura', saudi: 'ummalqura', egypt: 'egyptian', france: 'france12', germany: 'germany', portugal: 'portugal', pakistan: 'karachi', india: 'karachi' }[p.group]);
    }
    expect(PLACES.filter((p) => p.group === 'riyadh').length).toBeGreaterThanOrEqual(15);
    expect(PLACES.filter((p) => p.group === 'france').length).toBeGreaterThanOrEqual(10);
    expect(PLACES.filter((p) => p.group === 'germany').length).toBeGreaterThanOrEqual(10);
  });

  it('normalizes hamza, taa marbuta and the article', () => {
    expect(normalizeArabic('إشبيلية')).toBe(normalizeArabic('اشبيليه'));
    expect(normalizeArabic('القاهرة')).toBe('قاهره');
  });

  it('finds places with loose spelling', () => {
    expect(searchPlaces('اشبيليه').map((p) => p.id)).toContain('ry-ishbiliyah');
    expect(searchPlaces('قاهرة').some((p) => p.group === 'egypt')).toBe(true);
    expect(searchPlaces('')).toBe(PLACES);
    expect(searchPlaces('zzzz')).toHaveLength(0);
  });

  it('east Riyadh (Ishbiliyah) prays a little after the city centre', () => {
    const ish = PLACES.find((p) => p.id === 'ry-ishbiliyah')!;
    const day = new Date(2026, 10, 19, 12);
    const centre = computeDayTimes(day, RIYADH);
    const east = computeDayTimes(day, ish);
    const diff = (centre.maghrib.getTime() - east.maghrib.getTime()) / 1000;
    expect(diff).toBeGreaterThan(0); // east sets earlier
    expect(diff).toBeLessThan(90);
  });
});

describe('calculation method', () => {
  const cairo = { latitude: 30.0444, longitude: 31.2357 };
  const day = new Date(2026, 10, 19, 12);

  it('Egyptian method gives an earlier Fajr and Isha by angle, not a fixed 90 min', () => {
    const uq = computeDayTimes(day, cairo, {}, 'ummalqura');
    const eg = computeDayTimes(day, cairo, {}, 'egyptian');
    expect(eg.fajr.getTime()).toBeLessThan(uq.fajr.getTime());
    expect(eg.isha.getTime() - eg.maghrib.getTime()).toBeLessThan(90 * 60000);
    expect(Math.abs(eg.dhuhr.getTime() - uq.dhuhr.getTime())).toBeLessThanOrEqual(2 * 60000);
  });

  it('merges a stored method and place id, rejecting bad values', () => {
    const s = mergeSettings({ method: 'egyptian', location: { latitude: 30, longitude: 31, label: 'القاهرة', placeId: 'cairo' } });
    expect(s.method).toBe('egyptian');
    expect(s.location.placeId).toBe('cairo');
    expect(mergeSettings({ method: 'nope' }).method).toBe('ummalqura');
    expect(mergeSettings({ widgetTheme: 'light' }).widgetTheme).toBe('light');
    expect(mergeSettings({ widgetTheme: 'neon' }).widgetTheme).toBe('dark');
  });

  it('withOffset moves one prayer by minutes, clamped to ±30', () => {
    let s = withOffset(DEFAULT_SETTINGS, 'maghrib', 1);
    expect(s.offsets.maghrib).toBe(1);
    expect(s.offsets.fajr).toBe(0);
    for (let i = 0; i < 40; i += 1) s = withOffset(s, 'fajr', -1);
    expect(s.offsets.fajr).toBe(-30);
  });
});
