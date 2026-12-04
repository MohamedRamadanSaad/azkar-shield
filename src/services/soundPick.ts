/**
 * Picking a sound of the phone for the pre-prayer alarm or the adhan (Mohamed, 4 Dec):
 * a ringtone from the system picker, or an audio file. A picked file is copied into the
 * app's own folder, because the picker's uri is temporary and alarms fire for days.
 */
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import type { PickedSound } from '../domain/types';
import { prayerVibration } from '../../modules/prayer-vibration';

const SOUNDS = 'sounds';

export async function pickAudioFile(): Promise<PickedSound | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true, multiple: false });
  if (r.canceled || r.assets.length === 0) return null;
  const a = r.assets[0];
  const name = a.name || 'sound';
  try {
    const dir = new Directory(Paths.document, SOUNDS);
    if (!dir.exists) dir.create({ intermediates: true });
    const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')) : '';
    const target = new File(dir, `${Date.now()}${ext}`);
    new File(a.uri).copy(target);
    return { uri: target.uri, name };
  } catch {
    // Keep the picker's copy if ours failed; it may still play for a while.
    return { uri: a.uri, name };
  }
}

export async function pickRingtone(current: PickedSound | null): Promise<PickedSound | null> {
  const r = await prayerVibration.pickRingtone(current?.uri ?? null);
  return r ? { uri: r.uri, name: r.title } : null;
}

/** Drops files we copied that no setting points at any more. */
export function forgetSound(sound: PickedSound | null): void {
  if (!sound || !sound.uri.includes(`/${SOUNDS}/`)) return;
  try {
    const f = new File(sound.uri);
    if (f.exists) f.delete();
  } catch {
    // leave it
  }
}
