/**
 * Qibla direction: the initial great-circle bearing from the user to the
 * Kaaba, measured clockwise from true north. Pure math, no network.
 */
import type { Coordinates } from './types';

/** Centre of the Kaaba. */
export const KAABA: Coordinates = { latitude: 21.422487, longitude: 39.826206 };

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Normalises any angle to 0 ≤ a < 360. */
export function normalize(angle: number): number {
  const a = angle % 360;
  return a < 0 ? a + 360 : a;
}

/** Bearing to the Kaaba in degrees from true north (0–360). */
export function qiblaBearing(from: Coordinates): number {
  const φ1 = rad(from.latitude);
  const φ2 = rad(KAABA.latitude);
  const Δλ = rad(KAABA.longitude - from.longitude);
  const y = Math.sin(Δλ);
  const x = Math.cos(φ1) * Math.tan(φ2) - Math.sin(φ1) * Math.cos(Δλ);
  return normalize(deg(Math.atan2(y, x)));
}

/** Great-circle distance to the Kaaba in kilometres. */
export function distanceToKaabaKm(from: Coordinates): number {
  const R = 6371.0088;
  const φ1 = rad(from.latitude);
  const φ2 = rad(KAABA.latitude);
  const dφ = φ2 - φ1;
  const dλ = rad(KAABA.longitude - from.longitude);
  const a = Math.sin(dφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(dλ / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Where the Qibla is relative to where the phone points: −180…180 degrees,
 * positive = turn right (clockwise).
 */
export function relativeQibla(heading: number, bearing: number): number {
  const d = normalize(bearing - heading);
  return d > 180 ? d - 360 : d;
}

/** Within this many degrees the phone counts as facing the Qibla. */
export const ALIGNED_DEG = 3;

export function isAligned(heading: number, bearing: number, tolerance = ALIGNED_DEG): boolean {
  return Math.abs(relativeQibla(heading, bearing)) <= tolerance;
}

/** Compass point for a bearing, e.g. 244 → "SW". */
export function compassPoint(bearing: number): 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW' {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
  return points[Math.round(normalize(bearing) / 45) % 8];
}

/**
 * Smooths a stream of headings (degrees) without the 359→0 jump:
 * exponential smoothing on the unit circle.
 */
export function smoothHeading(previous: number | null, next: number, factor = 0.25): number {
  if (previous === null) return normalize(next);
  const diff = relativeQibla(previous, next);
  return normalize(previous + diff * factor);
}

/** Tilt (in g) at which the level bubble reaches the edge of its ring: about 15°. */
const LEVEL_FULL = 0.26;
/** Within about 2° the phone counts as level. */
export const LEVEL_OK = Math.sin((2 * Math.PI) / 180);

/**
 * Where the level bubble sits for an accelerometer reading (g units, flat ≈ 0,0):
 * it floats toward the raised side, as in a spirit level, and stays inside its ring.
 */
export function levelBubble(x: number, y: number, radius: number): { dx: number; dy: number; level: boolean } {
  let dx = (x / LEVEL_FULL) * radius;
  let dy = (-y / LEVEL_FULL) * radius;
  const r = Math.hypot(dx, dy);
  if (r > radius) {
    dx = (dx / r) * radius;
    dy = (dy / r) * radius;
  }
  return { dx, dy, level: Math.hypot(x, y) < LEVEL_OK };
}
