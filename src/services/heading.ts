/**
 * Compass heading for the Qibla screen. expo-location corrects the magnetic
 * heading to true north with the device's location (Android GeomagneticField),
 * which is what a great-circle Qibla bearing needs. The sensor runs only while
 * the Qibla screen is open.
 */
import * as Location from 'expo-location';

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

export const deviceHeading: HeadingSource = {
  async watch(onReading) {
    const sub = await Location.watchHeadingAsync((h) => {
      onReading({
        trueHeading: typeof h.trueHeading === 'number' && h.trueHeading >= 0 ? h.trueHeading : null,
        magHeading: h.magHeading,
        accuracy: h.accuracy ?? 0,
      });
    });
    return () => sub.remove();
  },
};
