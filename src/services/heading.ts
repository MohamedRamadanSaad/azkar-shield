/**
 * Compass heading for the Qibla screen. The sensor runs only while the Qibla screen is open.
 *
 * With the location permission, expo-location gives the heading corrected to true north
 * (Android GeomagneticField), which is what a great-circle Qibla bearing needs.
 *
 * Without it (a city picked by hand, or the permission turned off), expo-location's heading
 * watch on Android starts no sensor at all and stays silent: the screen sat on «جارٍ تشغيل
 * البوصلة…» for ever (Mohamed, 17 Dec). Then, and whenever no reading comes within a few
 * seconds, the heading is worked out here from the magnetometer and the accelerometer, the
 * same way Android's SensorManager does, from magnetic north.
 */
import * as Location from 'expo-location';
import { Accelerometer, Magnetometer } from 'expo-sensors';

export interface HeadingReading {
  /** Degrees from true north, or null when the device could not correct it. */
  readonly trueHeading: number | null;
  /** Degrees from magnetic north. */
  readonly magHeading: number;
  /** 0 (uncalibrated) … 3 (high accuracy). */
  readonly accuracy: number;
}

export interface HeadingSource {
  /** Starts the sensor; returns a function that stops it. */
  watch(onReading: (r: HeadingReading) => void): Promise<() => void>;
}

type Vec = { readonly x: number; readonly y: number; readonly z: number };

/**
 * Degrees from magnetic north of the phone's top edge, tilt-compensated: Android's
 * getRotationMatrix + getOrientation. `g` is gravity as the accelerometer reads it (a phone
 * lying face up reads z ≈ +1), `m` the magnetic field. Null when the two are parallel.
 */
export function azimuthFrom(g: Vec, m: Vec): number | null {
  // H = M × G, east; then N = G × H, north (both in the phone's axes).
  const hx = m.y * g.z - m.z * g.y;
  const hy = m.z * g.x - m.x * g.z;
  const hz = m.x * g.y - m.y * g.x;
  const hn = Math.hypot(hx, hy, hz);
  const gn = Math.hypot(g.x, g.y, g.z);
  if (hn < 0.1 || gn < 0.1) return null;
  const ax = g.x / gn;
  const az = g.z / gn;
  const ex = hx / hn;
  const ey = hy / hn;
  const ez = hz / hn;
  const my = az * ex - ax * ez;
  const deg = (Math.atan2(ey, my) * 180) / Math.PI;
  return (deg + 360) % 360;
}

/** The heading from the phone's own sensors, from magnetic north. */
function sensorHeading(onReading: (r: HeadingReading) => void): () => void {
  let g: Vec | null = null;
  Accelerometer.setUpdateInterval(80);
  Magnetometer.setUpdateInterval(80);
  const a = Accelerometer.addListener((v) => {
    g = v;
  });
  const m = Magnetometer.addListener((v) => {
    if (!g) return;
    const az = azimuthFrom(g, v);
    if (az !== null) onReading({ trueHeading: null, magHeading: az, accuracy: 2 });
  });
  return () => {
    a.remove();
    m.remove();
  };
}

/** How long to wait for expo-location's first heading before using the sensors directly. */
export const FALLBACK_MS = 3000;

export const deviceHeading: HeadingSource = {
  async watch(onReading) {
    const perm = await Location.getForegroundPermissionsAsync().catch(() => null);
    if (!perm?.granted) return sensorHeading(onReading);
    let stopped = false;
    let fallback: (() => void) | null = null;
    let heard = false;
    const sub = await Location.watchHeadingAsync((h) => {
      heard = true;
      if (fallback) return;
      onReading({
        trueHeading: typeof h.trueHeading === 'number' && h.trueHeading >= 0 ? h.trueHeading : null,
        magHeading: h.magHeading,
        accuracy: h.accuracy ?? 0,
      });
    });
    // Silent for too long: read the sensors ourselves.
    const timer = setTimeout(() => {
      if (!heard && !stopped) fallback = sensorHeading(onReading);
    }, FALLBACK_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
      sub.remove();
      fallback?.();
    };
  },
};
