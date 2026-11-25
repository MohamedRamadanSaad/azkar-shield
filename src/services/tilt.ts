/**
 * Phone tilt for the spirit level on the Qibla compass, from the accelerometer
 * (in g: a phone lying flat reads x ≈ 0, y ≈ 0). Runs only while subscribed.
 */
import { Accelerometer } from 'expo-sensors';

export interface TiltReading {
  readonly x: number;
  readonly y: number;
}

export interface TiltSource {
  watch(onReading: (r: TiltReading) => void): () => void;
}

export const deviceTilt: TiltSource = {
  watch(onReading) {
    Accelerometer.setUpdateInterval(80);
    const sub = Accelerometer.addListener(({ x, y }) => onReading({ x, y }));
    return () => sub.remove();
  },
};
