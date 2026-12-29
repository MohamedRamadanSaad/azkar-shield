/** «مختارات صوتية»: the list from sabil-elmomneen.org, kept for the next opening, and each clip's file kept under the app's documents. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { ACADEMY_URL } from '../domain/academy';
import { cleanClips, type Clip } from '../domain/clips';

const KEY = 'clips.list.v1';
const TIMEOUT = 15_000;
const EXT: Readonly<Record<string, string>> = { 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg' };

/** The list as it last came; null before the first time. */
export async function savedClips(): Promise<Clip[] | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? cleanClips(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/** Asks the site for the list. Throws when it does not answer. */
export async function newClips(): Promise<Clip[]> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  try {
    const res = await fetch(`${ACADEMY_URL}/v1/clips`, { signal: stop.signal });
    if (!res.ok) throw new Error('clips');
    const data = (await res.json()) as { clips?: unknown };
    if (!Array.isArray(data.clips)) throw new Error('clips');
    const list = cleanClips(data.clips);
    await AsyncStorage.setItem(KEY, JSON.stringify(list));
    return list;
  } finally {
    clearTimeout(timer);
  }
}

const busy = new Map<string, Promise<string>>();

/** The clip's file on the phone, brought from the site the first time. Throws when it cannot come. */
export function clipFile(c: Clip): Promise<string> {
  const running = busy.get(c.id);
  if (running) return running;
  const job = (async () => {
    const dir = new Directory(Paths.document, 'clips');
    const file = new File(dir, `${c.id}.${EXT[c.type] ?? 'mp3'}`);
    if (file.exists && file.size > 0) return file.uri;
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    // Under another name until it is whole, so a cut download is never taken for the clip.
    const part = new File(dir, `${c.id}.part`);
    if (part.exists) part.delete();
    await File.downloadFileAsync(`${ACADEMY_URL}/v1/clips/${c.id}`, part);
    const uri = file.uri;
    await part.move(file);
    return uri;
  })().finally(() => busy.delete(c.id));
  busy.set(c.id, job);
  return job;
}
