import * as Location from 'expo-location';
import { getDeviceLocation, methodForCountry } from '../../src/services/location';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3, High: 4 },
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

describe('method from country', () => {
  beforeEach(() => jest.resetAllMocks());

  it('maps each country to the convention its mosques use, the Muslim World League elsewhere', () => {
    expect(methodForCountry('eg')).toBe('egyptian');
    expect(methodForCountry('SA')).toBe('ummalqura');
    expect(methodForCountry('FR')).toBe('france12');
    expect(methodForCountry('DE')).toBe('germany');
    expect(methodForCountry('PT')).toBe('portugal');
    expect(methodForCountry('TR')).toBe('turkey');
    expect(methodForCountry('AE')).toBe('dubai');
    expect(methodForCountry('US')).toBe('isna');
    expect(methodForCountry('NO')).toBe('mwl');
    expect(methodForCountry(undefined)).toBeUndefined();
  });

  it('suggests the Egyptian method and the district name for a fix in Cairo', async () => {
    L.requestForegroundPermissionsAsync.mockResolvedValue({ granted: true } as never);
    L.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 30.04, longitude: 31.23 } } as never);
    L.reverseGeocodeAsync.mockResolvedValue([{ district: 'الزمالك', city: 'القاهرة', isoCountryCode: 'EG' }] as never);
    // The city (or region) it lies in is kept as its area, shown after the name in the widget.
    expect(await getDeviceLocation()).toEqual({ latitude: 30.04, longitude: 31.23, label: 'الزمالك', area: 'القاهرة', method: 'egyptian' });
  });
});
