/** Device location, used once to compute prayer times. Never leaves the device. */
import * as Location from 'expo-location';
import type { AppLocation } from '../domain/types';

export async function getDeviceLocation(): Promise<AppLocation | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    let label = 'موقعي';
    try {
      const [place] = await Location.reverseGeocodeAsync(pos.coords);
      label = place?.city || place?.region || label;
    } catch {
      // Reverse geocoding is optional.
    }
    return { latitude: pos.coords.latitude, longitude: pos.coords.longitude, label };
  } catch {
    return null;
  }
}
