/**
 * «تسجيلات التسميع» (design أ, Mohamed 18 Dec): each tasmee's sound, kept only when the reader
 * agreed, in the app's private folder (no other app can read it), with the times the engine moved
 * from word to word. Nothing is sent anywhere. A recording is deleted after the days he chose
 * (7, 30, or until he deletes it), or by him. «حفظ في ملفات الهاتف» copies one to Music › درع المسلم
 * (MediaStore, Android 10 and later); on older phones the share sheet lets him choose where.
 *
 * Format: WAV, 16 kHz mono 16-bit, the very samples the engine hears (about 1.9 MB a minute).
 */
import { Directory, File, Paths } from 'expo-file-system';
import { beginRecordingFile, endRecordingFile, exportToMusic } from '../../modules/tasmee-mic';
import type { KeepDays, TasmeeRecord } from '../domain/tasmee';

/** The folder under Music for exported recordings. */
export const EXPORT_FOLDER = 'درع المسلم';

/** One step of the timeline: milliseconds into the recording, and the word the engine was on. */
export type TimelineStep = readonly [ms: number, g: number, w: number];

const dir = () => new Directory(Paths.document, 'tasmee-rec');
const safe = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_');
export const audioFile = (id: string) => new File(dir(), `${safe(id)}.wav`);
const timeFile = (id: string) => new File(dir(), `${safe(id)}.json`);

/** A new recording's id, from the time it starts. */
export const newRecordingId = (now: number) => `t${now.toString(36)}`;

/** Starts keeping the microphone's sound for this tasmee. False when the phone cannot. */
export function startRecording(id: string): boolean {
  try {
    const d = dir();
    if (!d.exists) d.create({ intermediates: true, idempotent: true });
    return beginRecordingFile(audioFile(id).uri);
  } catch {
    return false;
  }
}

/** Ends the recording and keeps its timeline; its length in milliseconds (0: nothing was kept). */
export function finishRecording(id: string, timeline: readonly TimelineStep[]): number {
  const ms = endRecordingFile();
  if (ms <= 0) {
    removeRecording(id);
    return 0;
  }
  try {
    timeFile(id).write(JSON.stringify(timeline));
  } catch {
    // The sound stays; the words just won't light up.
  }
  return ms;
}

export function hasRecording(id: string): boolean {
  try {
    const f = audioFile(id);
    return f.exists && f.size > 44;
  } catch {
    return false;
  }
}

export function readTimeline(id: string): TimelineStep[] {
  try {
    const f = timeFile(id);
    if (!f.exists) return [];
    const raw = JSON.parse(f.textSync()) as unknown;
    return Array.isArray(raw) ? raw.filter((x): x is TimelineStep => Array.isArray(x) && x.length === 3 && x.every((n) => typeof n === 'number')) : [];
  } catch {
    return [];
  }
}

export function removeRecording(id: string): void {
  for (const f of [audioFile(id), timeFile(id)]) {
    try {
      if (f.exists) f.delete();
    } catch {
      // Already gone.
    }
  }
}

/** Deletes every recording. */
export function removeAllRecordings(): void {
  try {
    const d = dir();
    if (d.exists) d.delete();
  } catch {
    // Nothing kept.
  }
}

/** The recordings kept: how many and their size in bytes. */
export function usedSpace(): { count: number; bytes: number } {
  try {
    const d = dir();
    if (!d.exists) return { count: 0, bytes: 0 };
    let count = 0;
    let bytes = 0;
    for (const x of d.list()) {
      if (x instanceof File && x.name.endsWith('.wav')) {
        count += 1;
        bytes += x.size ?? 0;
      }
    }
    return { count, bytes };
  } catch {
    return { count: 0, bytes: 0 };
  }
}

/** The recordings past the days kept (none when kept until deleted). */
export function expiredIds(history: readonly TasmeeRecord[], keepDays: KeepDays, now: number): string[] {
  if (keepDays === 0) return [];
  const limit = keepDays * 24 * 3600 * 1000;
  return history.filter((h) => h.id && h.rec && now - h.at > limit).map((h) => h.id!);
}

/** Deletes the recordings past their days; the ids deleted. */
export function purgeRecordings(history: readonly TasmeeRecord[], keepDays: KeepDays, now: number): string[] {
  const ids = expiredIds(history, keepDays, now);
  for (const id of ids) removeRecording(id);
  return ids;
}

/**
 * «حفظ في ملفات الهاتف»: a copy in Music › درع المسلم. 'saved' on Android 10 and later; 'shared'
 * when the share sheet was opened instead (older phones); 'failed' otherwise.
 */
export async function exportRecording(id: string, name: string): Promise<'saved' | 'shared' | 'failed'> {
  const f = audioFile(id);
  if (!f.exists) return 'failed';
  const uri = await exportToMusic(f.uri, `${name}.wav`, EXPORT_FOLDER);
  if (uri) return 'saved';
  return shareRecording(id);
}

/** The share sheet with the recording (the reader chooses where it goes). */
export async function shareRecording(id: string): Promise<'shared' | 'failed'> {
  try {
    const f = audioFile(id);
    if (!f.exists) return 'failed';
    const Sharing = await import('expo-sharing');
    if (!(await Sharing.isAvailableAsync())) return 'failed';
    await Sharing.shareAsync(f.uri, { mimeType: 'audio/wav' });
    return 'shared';
  } catch {
    return 'failed';
  }
}

/** The word lit at `ms` into the recording: the latest step at or before it (null before the first). */
export function wordAtTime(timeline: readonly TimelineStep[], ms: number): { g: number; w: number } | null {
  let lo = 0;
  let hi = timeline.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (timeline[mid][0] <= ms) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found < 0 ? null : { g: timeline[found][1], w: timeline[found][2] };
}

/** The time an ayah starts in the recording (its first step), or null when the engine never reached it. */
export function timeOfAyah(timeline: readonly TimelineStep[], g: number): number | null {
  const s = timeline.find((x) => x[1] === g);
  return s ? s[0] : null;
}
