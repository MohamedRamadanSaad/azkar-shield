/** The azkar's recordings: brought from the site the first time, whole or not at all, and kept under the app's documents. */
import { Directory, File, Paths } from 'expo-file-system';
import { VOICE_BYTES, VOICE_SET } from '../data/azkarVoice';

export const VOICE_URL = `https://sabil-elmomneen.org/apps/muslim-shield/voice/${VOICE_SET}`;
/** How many come at once. */
const LANES = 3;

const root = () => new Directory(Paths.document, 'azkar-voice');
const dir = () => new Directory(root(), String(VOICE_SET));
/** Those already seen on the phone: the page asks at each drawing. */
const here = new Map<string, string>();

/** The recording's place on the phone, or null when it has not come yet. */
export function voiceHere(name: string): string | null {
  const known = here.get(name);
  if (known) return known;
  try {
    const f = new File(dir(), `${name}.mp3`);
    if (!f.exists || f.size !== VOICE_BYTES[name]) return null;
    here.set(name, f.uri);
    return f.uri;
  } catch {
    return null;
  }
}

/** Those of `names` still to come, each once. */
export const voicesToCome = (names: readonly string[]): string[] => [...new Set(names)].filter((n) => voiceHere(n) === null);
export const voiceBytes = (names: readonly string[]): number => names.reduce((sum, n) => sum + (VOICE_BYTES[n] ?? 0), 0);

interface Coming {
  readonly job: Promise<void>;
  /** Told how many of its bytes came. */
  readonly tell: Set<(bytes: number) => void>;
}
const coming = new Map<string, Coming>();

function bring(name: string, tell: (bytes: number) => void): Promise<void> {
  const running = coming.get(name);
  if (running) {
    running.tell.add(tell);
    return running.job;
  }
  const all = new Set([tell]);
  const job = (async () => {
    const d = dir();
    if (!d.exists) d.create({ intermediates: true, idempotent: true });
    // Under another name until it is whole, so a cut download is never taken for the recording.
    const part = new File(d, `${name}.part`);
    if (part.exists) part.delete();
    await File.downloadFileAsync(`${VOICE_URL}/${name}.mp3`, part, { onProgress: ({ bytesWritten }) => all.forEach((f) => f(bytesWritten)) });
    if (part.size !== VOICE_BYTES[name]) {
      part.delete();
      throw new Error('voice');
    }
    const file = new File(d, `${name}.mp3`);
    if (file.exists) file.delete();
    const uri = file.uri;
    await part.move(file);
    here.set(name, uri);
  })().finally(() => coming.delete(name));
  coming.set(name, { job, tell: all });
  return job;
}

/**
 * Brings what is missing of `names`, telling how much of it came (0 to 1); throws when one cannot come.
 * `wanted` false: no other begins (those on their way are kept for the next time).
 */
export async function bringVoices(names: readonly string[], tell: (share: number) => void, wanted: () => boolean = () => true): Promise<void> {
  const left = voicesToCome(names);
  const total = voiceBytes(left);
  if (!total) return;
  const got = new Map<string, number>();
  const say = (name: string, bytes: number) => {
    got.set(name, Math.min(bytes, VOICE_BYTES[name]));
    tell([...got.values()].reduce((a, b) => a + b, 0) / total);
  };
  let failed = false;
  const lane = async () => {
    for (let name = left.shift(); name !== undefined && !failed && wanted(); name = left.shift()) {
      const n = name;
      try {
        await bring(n, (bytes) => say(n, bytes));
      } catch (e) {
        failed = true;
        throw e;
      }
      say(n, VOICE_BYTES[n]);
    }
  };
  await Promise.all(Array.from({ length: LANES }, lane));
}
