/**
 * رياض الصالحين notes and favourites out of the app and back (the well-known Riyad app
 * has «تصدير واستيراد»). Export shares a small JSON file; import reads one picked from
 * the phone and merges it: nothing already here is lost.
 */
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { Share } from 'react-native';
import { exportNotes, importNotes, type RiyadhSettings } from '../domain/riyadh';

export async function exportRiyadhNotes(s: RiyadhSettings): Promise<void> {
  const text = exportNotes(s);
  try {
    const file = new File(Paths.cache, 'riyadh-notes.json');
    if (file.exists) file.delete();
    file.create();
    file.write(text);
    await Share.share({ url: file.uri, message: text, title: 'riyadh-notes.json' });
  } catch {
    await Share.share({ message: text }).catch(() => undefined);
  }
}

/** The merged settings, 'bad' for a file that is not ours, null when nothing was picked. */
export async function importRiyadhNotes(s: RiyadhSettings): Promise<RiyadhSettings | 'bad' | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
  if (r.canceled || r.assets.length === 0) return null;
  try {
    const text = await new File(r.assets[0].uri).text();
    return importNotes(s, text) ?? 'bad';
  } catch {
    return 'bad';
  }
}
