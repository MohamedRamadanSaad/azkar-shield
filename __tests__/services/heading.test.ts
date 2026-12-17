import * as Location from 'expo-location';
import { Accelerometer, Magnetometer } from 'expo-sensors';
import { azimuthFrom, deviceHeading } from '../../src/services/heading';

jest.mock('expo-location', () => ({ getForegroundPermissionsAsync: jest.fn(), watchHeadingAsync: jest.fn() }));
jest.mock('expo-sensors', () => ({
  Accelerometer: { setUpdateInterval: jest.fn(), addListener: jest.fn() },
  Magnetometer: { setUpdateInterval: jest.fn(), addListener: jest.fn() },
}));

/** A phone lying face up; the field points north and down (northern hemisphere), turned by `deg`. */
const field = (deg: number) => {
  const r = (deg * Math.PI) / 180;
  // North in the phone's axes when its top edge points `deg` east of north.
  return { x: -Math.sin(r) * 30, y: Math.cos(r) * 30, z: -35 };
};

describe('compass heading without expo-location (Mohamed, 17 Dec: stuck on «جارٍ تشغيل البوصلة»)', () => {
  it('reads the top edge from magnetic north, like Android', () => {
    const flat = { x: 0, y: 0, z: 1 };
    for (const d of [0, 45, 90, 180, 244, 300]) expect(azimuthFrom(flat, field(d))).toBeCloseTo(d, 5);
    expect(azimuthFrom(flat, { x: 0, y: 0, z: -40 })).toBeNull();
  });

  it('uses the sensors when the location permission is not given', async () => {
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
    const watch = Location.watchHeadingAsync as jest.Mock;
    let acc: ((v: { x: number; y: number; z: number }) => void) | null = null;
    let mag: ((v: { x: number; y: number; z: number }) => void) | null = null;
    (Accelerometer.addListener as jest.Mock).mockImplementation((f) => ((acc = f), { remove: jest.fn() }));
    (Magnetometer.addListener as jest.Mock).mockImplementation((f) => ((mag = f), { remove: jest.fn() }));
    const seen: number[] = [];
    const stop = await deviceHeading.watch((r) => seen.push(Math.round(r.magHeading)));
    acc!({ x: 0, y: 0, z: 1 });
    mag!(field(244));
    expect(seen).toEqual([244]);
    expect(watch).not.toHaveBeenCalled();
    stop();
  });

  it('falls back to the sensors when expo-location stays silent', async () => {
    jest.useFakeTimers();
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
    (Location.watchHeadingAsync as jest.Mock).mockResolvedValue({ remove: jest.fn() });
    let acc: ((v: { x: number; y: number; z: number }) => void) | null = null;
    let mag: ((v: { x: number; y: number; z: number }) => void) | null = null;
    (Accelerometer.addListener as jest.Mock).mockImplementation((f) => ((acc = f), { remove: jest.fn() }));
    (Magnetometer.addListener as jest.Mock).mockImplementation((f) => ((mag = f), { remove: jest.fn() }));
    const seen: number[] = [];
    const stop = await deviceHeading.watch((r) => seen.push(Math.round(r.magHeading)));
    expect(mag).toBeNull();
    jest.advanceTimersByTime(3100);
    acc!({ x: 0, y: 0, z: 1 });
    mag!(field(90));
    expect(seen).toEqual([90]);
    stop();
    jest.useRealTimers();
  });
});
