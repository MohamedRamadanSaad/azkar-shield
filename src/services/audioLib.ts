/**
 * The index of دار الإسلام's audio (domain/audioLib), asked for from the site and kept on the phone for a day, so a library
 * opens at once the next time; without internet what was kept stands, whatever its age.
 */
import { Directory, File, Paths } from 'expo-file-system';

const INDEX = 'https://sabil-elmomneen.org/apps/muslim-shield/audio';
const TIMEOUT = 20_000;
const FRESH_MS = 24 * 3600_000;

const dir = () => new Directory(Paths.cache, 'audio-index');
const fileOf = (path: string) => new File(dir(), `${path.replace(/\//g, '-')}.json`);

async function kept(path: string): Promise<{ readonly at: number; readonly v: unknown } | null> {
  try {
    const file = fileOf(path);
    return file.exists ? (JSON.parse(await file.text()) as { at: number; v: unknown }) : null;
  } catch {
    return null;
  }
}

/** One file of the index, as `clean` takes it. Throws when it cannot come and none was kept. */
export async function audioIndex<T>(path: string, clean: (v: unknown) => T | null): Promise<T> {
  const was = await kept(path);
  const old = was ? clean(was.v) : null;
  if (was && old && Math.abs(Date.now() - was.at) < FRESH_MS) return old;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  try {
    const res = await fetch(`${INDEX}/${path}.json`, { signal: stop.signal });
    const v: unknown = res.ok ? await res.json() : null;
    const good = clean(v);
    if (!good) throw new Error('index');
    try {
      if (!dir().exists) dir().create({ intermediates: true, idempotent: true });
      fileOf(path).write(JSON.stringify({ at: Date.now(), v }));
    } catch {
      // No room for it: it is asked for again next time.
    }
    return good;
  } catch (e) {
    if (old) return old;
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
