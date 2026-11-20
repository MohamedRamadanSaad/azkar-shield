import * as Location from 'expo-location';
import { getDeviceLocation } from '../../src/services/location';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  reverseGeocodeAsync: jest.fn(),
}));

const L = Location as jest.Mocked<typeof Location>;

describe('getDeviceLocation', () => {
  beforeEach(() => jest.resetAllMocks());

  it('returns coordinates with the city name', async () => {
    L.requestForegroundPermissionsAsync.mockResolvedValue({ granted: true } as never);
    L.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 21.42, longitude: 39.82 } } as never);
    L.reverseGeocodeAsync.mockResolvedValue([{ city: 'مكة' }] as never);
    expect(await getDeviceLocation()).toEqual({ latitude: 21.42, longitude: 39.82, label: 'مكة' });
  });

  it('keeps a generic label when reverse geocoding fails', async () => {
    L.requestForegroundPermissionsAsync.mockResolvedValue({ granted: true } as never);
    L.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 1, longitude: 2 } } as never);
    L.reverseGeocodeAsync.mockRejectedValue(new Error('offline'));
    expect((await getDeviceLocation())?.label).toBe('موقعي');
  });

  it('returns null without permission or on error', async () => {
    L.requestForegroundPermissionsAsync.mockResolvedValue({ granted: false } as never);
    expect(await getDeviceLocation()).toBeNull();
    L.requestForegroundPermissionsAsync.mockRejectedValue(new Error('boom'));
    expect(await getDeviceLocation()).toBeNull();
  });
});
