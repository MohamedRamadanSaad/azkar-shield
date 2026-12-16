/** Fetches update.json (see domain/appUpdate) and opens the update. */
import { Linking } from 'react-native';
import { prayerVibration } from '../../modules/prayer-vibration';
import { cleanUpdateConfig, type UpdateConfig, UPDATE_URL } from '../domain/appUpdate';

const PACKAGE = 'com.mramadan.muslimshield';

/** The current file, or null when it cannot be read (offline: nobody is held back). */
export async function fetchUpdateConfig(timeoutMs = 8000): Promise<UpdateConfig | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${UPDATE_URL}?t=${Math.floor(Date.now() / 60000)}`, { signal: ctrl.signal });
    if (!res.ok) return null;
    return cleanUpdateConfig(await res.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const installedBuild = (): number | null => prayerVibration.buildNumber();

/** The build Google Play offers this phone; 0 when none (see domain/appUpdate offerUpdate). */
export const availableBuild = (): Promise<number> => prayerVibration.availableUpdate();

/** Play's own update screen; failing that, the app's page in the Play Store. */
export async function openUpdate(): Promise<void> {
  if (await prayerVibration.startUpdate()) return;
  try {
    await Linking.openURL(`market://details?id=${PACKAGE}`);
  } catch {
    await Linking.openURL(`https://play.google.com/store/apps/details?id=${PACKAGE}`).catch(() => undefined);
  }
}
