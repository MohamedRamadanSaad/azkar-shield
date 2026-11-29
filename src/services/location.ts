/** Device location, used once to compute prayer times. Never leaves the device. */
import * as Location from 'expo-location';
import type { CalcMethod, DeviceLocation } from '../domain/types';

/**
 * The convention most mosques in a country follow, used when the location
 * comes from GPS. Elsewhere the Muslim World League, the common default.
 */
const COUNTRY_METHOD: Readonly<Record<string, CalcMethod>> = {
  SA: 'ummalqura', YE: 'ummalqura', BH: 'ummalqura', OM: 'ummalqura',
  EG: 'egyptian', SD: 'egyptian', LY: 'egyptian',
  AE: 'dubai', KW: 'kuwait', QA: 'qatar',
  FR: 'france12', DE: 'germany', AT: 'germany', PT: 'portugal',
  GB: 'moonsighting',
  TR: 'turkey', PK: 'karachi', IN: 'karachi', BD: 'karachi', AF: 'karachi',
  US: 'isna', CA: 'isna',
  SG: 'singapore', MY: 'singapore', ID: 'singapore', BN: 'singapore',
};

export function methodForCountry(code: string | null | undefined): CalcMethod | undefined {
  if (!code) return undefined;
  return COUNTRY_METHOD[code.toUpperCase()] ?? 'mwl';
}

export async function getDeviceLocation(): Promise<DeviceLocation | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    let label = 'موقعي';
    let area: string | undefined;
    let method: CalcMethod | undefined;
    try {
      const [place] = await Location.reverseGeocodeAsync(pos.coords);
      label = place?.district || place?.city || place?.region || label;
      // The big city it lies in (else its region), shown after the name in the widget.
      const city = [place?.city, place?.subregion, place?.region].find((x) => x && x !== label);
      if (city) area = city;
      method = methodForCountry(place?.isoCountryCode);
    } catch {
      // Reverse geocoding is optional.
    }
    const loc: DeviceLocation = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, label, ...(area ? { area } : {}) };
    return method ? { ...loc, method } : loc;
  } catch {
    return null;
  }
}
