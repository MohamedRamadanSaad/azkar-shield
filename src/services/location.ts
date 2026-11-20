/** Device location, used once to compute prayer times. Never leaves the device. */
import * as Location from 'expo-location';
import type { CalcMethod, DeviceLocation } from '../domain/types';

/** Egypt uses the Egyptian authority's angles; everywhere else defaults to Umm al-Qura. */
export function methodForCountry(code: string | null | undefined): CalcMethod | undefined {
  if (!code) return undefined;
  const c = code.toUpperCase();
  if (c === 'EG') return 'egyptian';
  if (c === 'SA') return 'ummalqura';
  return undefined;
}

export async function getDeviceLocation(): Promise<DeviceLocation | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    let label = 'موقعي';
    let method: CalcMethod | undefined;
    try {
      const [place] = await Location.reverseGeocodeAsync(pos.coords);
      label = place?.district || place?.city || place?.region || label;
      method = methodForCountry(place?.isoCountryCode);
    } catch {
      // Reverse geocoding is optional.
    }
    const loc: DeviceLocation = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, label };
    return method ? { ...loc, method } : loc;
  } catch {
    return null;
  }
}
