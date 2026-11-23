import { ALIGNED_DEG, KAABA, compassPoint, distanceToKaabaKm, isAligned, normalize, qiblaBearing, relativeQibla, smoothHeading } from '../../src/domain/qibla';

/** Published great-circle Qibla bearings (degrees from true north). */
const KNOWN: [string, number, number, number][] = [
  ['Riyadh', 24.7136, 46.6753, 243.8],
  ['Cairo', 30.0444, 31.2357, 136.1],
  ['London', 51.5074, -0.1278, 119.0],
  ['New York', 40.7128, -74.006, 58.5],
  ['Jakarta', -6.2088, 106.8456, 295.2],
  ['Tokyo', 35.6762, 139.6503, 293.0],
  ['Sydney', -33.8688, 151.2093, 277.5],
  ['Madinah', 24.4672, 39.6111, 176.2],
  ['Istanbul', 41.0082, 28.9784, 151.6],
  ['Karachi', 24.8607, 67.0011, 267.6],
];

describe('qibla bearing', () => {
  it.each(KNOWN)('%s faces %f°… within half a degree', (_name, lat, lon, expected) => {
    expect(Math.abs(qiblaBearing({ latitude: lat, longitude: lon }) - expected)).toBeLessThan(0.5);
  });

  it('matches the reference compass app for Riyadh (SW 244°)', () => {
    const b = qiblaBearing({ latitude: 24.7136, longitude: 46.6753 });
    expect(Math.round(b)).toBe(244);
    expect(compassPoint(b)).toBe('SW');
  });

  it('points due west from a place due east on the same parallel, and north from due south', () => {
    expect(qiblaBearing({ latitude: KAABA.latitude - 10, longitude: KAABA.longitude })).toBeCloseTo(0, 5);
    expect(qiblaBearing({ latitude: KAABA.latitude + 10, longitude: KAABA.longitude })).toBeCloseTo(180, 5);
  });

  it('always returns 0 ≤ bearing < 360', () => {
    for (let lat = -80; lat <= 80; lat += 20) {
      for (let lon = -180; lon < 180; lon += 30) {
        const b = qiblaBearing({ latitude: lat, longitude: lon });
        expect(b).toBeGreaterThanOrEqual(0);
        expect(b).toBeLessThan(360);
      }
    }
  });
});

describe('distance to the Kaaba', () => {
  it('is about 790 km from Riyadh and 0 at the Kaaba', () => {
    expect(Math.round(distanceToKaabaKm({ latitude: 24.7136, longitude: 46.6753 }) / 10) * 10).toBe(790);
    expect(distanceToKaabaKm(KAABA)).toBeLessThan(0.001);
  });
});

describe('compass helpers', () => {
  it('normalises angles', () => {
    expect(normalize(-10)).toBe(350);
    expect(normalize(370)).toBe(10);
    expect(normalize(360)).toBe(0);
  });

  it('gives the shortest turn, positive to the right', () => {
    expect(relativeQibla(200, 244)).toBe(44);
    expect(relativeQibla(300, 244)).toBe(-56);
    expect(relativeQibla(350, 10)).toBe(20);
    expect(relativeQibla(10, 350)).toBe(-20);
  });

  it('counts as aligned within the tolerance', () => {
    expect(isAligned(244 - ALIGNED_DEG, 244)).toBe(true);
    expect(isAligned(244 + ALIGNED_DEG + 0.1, 244)).toBe(false);
    expect(isAligned(359, 1, 3)).toBe(true);
  });

  it('smooths headings without jumping across north', () => {
    expect(smoothHeading(null, 90)).toBe(90);
    const s = smoothHeading(355, 5, 0.5);
    expect(s).toBe(0);
    expect(smoothHeading(10, 350, 0.5)).toBe(0);
  });
});
