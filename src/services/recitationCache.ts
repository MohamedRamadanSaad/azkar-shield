/**
 * Recitations saved on the phone: each ayah's file, kept after it is first
 * played (and the next one fetched ahead), so it plays again without internet.
 * Under the app's documents, one folder per reciter; the user can clear them.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { ayahAudioUrl } from '../domain/quranSettings';

const root = () => new Directory(Paths.document, 'recitation');
const fileOf = (reciter: string, g: number) => new File(root(), reciter, `${g + 1}.mp3`);
const busy = new Set<string>();

/** The saved file's address, or null when it is not on the phone. */
export function savedUri(reciter: string, g: number): string | null {
  try {
    const f = fileOf(reciter, g);
    return f.exists && f.size > 0 ? f.uri : null;
  } catch {
    return null;
  }
}

/** Saves an ayah's file in the background; a failure only means it streams next time. */
export function saveAyah(reciter: string, g: number): void {
  const key = `${reciter}/${g}`;
  if (busy.has(key) || savedUri(reciter, g)) return;
  busy.add(key);
  (async () => {
    const dir = new Directory(root(), reciter);
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    // Downloaded under a temporary name, so a cut download is never taken for a whole file.
    const part = new File(dir, `${g + 1}.part`);
    if (part.exists) part.delete();
    await File.downloadFileAsync(ayahAudioUrl(reciter, g), part);
    await part.move(fileOf(reciter, g));
  })()
    .catch(() => {
      try {
        const part = new File(root(), reciter, `${g + 1}.part`);
        if (part.exists) part.delete();
      } catch {
        // nothing to clean
      }
    })
    .finally(() => busy.delete(key));
}

/** Bytes of all saved recitations. */
export function savedBytes(): number {
  try {
    const d = root();
    return d.exists ? (d.size ?? 0) : 0;
  } catch {
    return 0;
  }
}

export function clearSaved(): void {
  try {
    const d = root();
    if (d.exists) d.delete();
  } catch {
    // already gone
  }
}
