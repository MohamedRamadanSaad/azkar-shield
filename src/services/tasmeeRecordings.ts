/**
 * «تسجيلات التسميع» (design أ, Mohamed 18 Dec): each tasmee's sound, kept only when the reader
 * agreed, in the app's private folder (no other app can read it), with the times the engine moved
 * from word to word. Nothing is sent anywhere. A recording is deleted after the days he chose
 * (7, 30, or until he deletes it), or by him. «حفظ في ملفات الهاتف» copies one to Download › درع المسلم
 * (MediaStore, Android 10 and later; not Music, so recitation never sits among songs: the Islamic
 * review, 18 Dec); on older phones the share sheet lets him choose where.
 *
 * Format: WAV, 16 kHz mono 16-bit, the very samples the engine hears (about 1.9 MB a minute).
 */
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { beginRecordingFile, endRecordingFile, exportToDownloads, noBackupDir } from '../../modules/tasmee-mic';
import type { KeepDays, TasmeeRecord } from '../domain/tasmee';
import type { TimelineStep } from '../domain/tasmeeTimeline';

/** The folder under Download for exported recordings. */
export const EXPORT_FOLDER = 'درع المسلم';

export type { TimelineStep } from '../domain/tasmeeTimeline';
export { timeOfAyah, wordAtTime } from '../domain/tasmeeTimeline';

// In the no-backup folder, so Android's Auto Backup never carries a recording off the phone; the
// documents folder only where that is absent (tests).
const dir = () => {
  const nb = noBackupDir();
  return nb ? new Directory(nb, 'tasmee-rec') : new Directory(Paths.document, 'tasmee-rec');
};
const safe = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_');
export const audioFile = (id: string) => new File(dir(), `${safe(id)}.wav`);
const timeFile = (id: string) => new File(dir(), `${safe(id)}.json`);

/** A new recording's id, from the time it starts. */
export const newRecordingId = (now: number) => `t${now.toString(36)}`;

/** The last recording's way, for the test builds' line in the history (Mohamed, 19 Dec: no recording found). */
export interface RecordingDiag {
  started: boolean | null;
  ms: number | null;
  error: string | null;
}
let lastRec: RecordingDiag = { started: null, ms: null, error: null };
export const lastRecording = (): RecordingDiag => lastRec;

/**
 * Starts keeping the microphone's sound for this tasmee. False when the phone cannot.
 *
 * The no-backup folder is outside the two folders expo-file-system lets the app create in (its files and
 * its cache): a folder or a file not there yet reads as «no permission» there, so 1.2.8 (183) made no
 * recording at all (Mohamed, 19 Dec: «مسجلش التسميع»). The native side makes the folder, the WAV and an
 * empty timeline beside it; from then on they exist, and reading, writing and deleting them is allowed.
 */
export function startRecording(id: string): boolean {
  lastRec = { started: false, ms: null, error: null };
  try {
    if (!noBackupDir()) {
      const d = dir();
      if (!d.exists) d.create({ intermediates: true, idempotent: true });
    }
    const ok = beginRecordingFile(audioFile(id).uri);
    lastRec = { ...lastRec, started: ok, error: ok ? null : 'begin' };
    return ok;
  } catch (e) {
    lastRec = { ...lastRec, error: e instanceof Error ? e.message.slice(0, 80) : 'start' };
    return false;
  }
}

/** Ends the recording and keeps its timeline; its length in milliseconds (0: nothing was kept). */
export function finishRecording(id: string, timeline: readonly TimelineStep[]): number {
  const ms = endRecordingFile();
  lastRec = { ...lastRec, ms };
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

/**
 * Deletes the recordings past their days, and every file in the folder that no record in the history
 * keeps (a record leaves the history after 30 tasmees; its recording goes with it, so «يُحذف بعد المدة»
 * always holds: the Islamic review, 18 Dec). Run when the app starts and when the tasmee sheet opens.
 * `except`: a recording being made now. The ids deleted.
 */
export function purgeRecordings(history: readonly TasmeeRecord[], keepDays: KeepDays, now: number, except?: string): string[] {
  const expired = expiredIds(history, keepDays, now);
  const keep = new Set(history.filter((h) => h.id && h.rec).map((h) => safe(h.id!)));
  for (const id of expired) keep.delete(safe(id));
  if (except) keep.add(safe(except));
  const gone = new Set<string>();
  try {
    const d = dir();
    if (d.exists)
      for (const x of d.list()) {
        if (!(x instanceof File)) continue;
        const m = /^(.+)\.(wav|json)$/.exec(x.name);
        const id = m ? m[1] : null;
        if (id && keep.has(id)) continue;
        try {
          x.delete();
          if (id) gone.add(id);
        } catch {
          // Already gone.
        }
      }
  } catch {
    // No folder yet.
  }
  return [...gone];
}

/**
 * «حفظ في ملفات الهاتف»: a copy in Download › درع المسلم. 'saved' on Android 10 and later; 'shared'
 * when the share sheet was opened instead (older phones); 'failed' otherwise.
 */
export async function exportRecording(id: string, name: string): Promise<'saved' | 'shared' | 'failed'> {
  const f = audioFile(id);
  if (!f.exists) return 'failed';
  const uri = await exportToDownloads(f.uri, `${name}.wav`, EXPORT_FOLDER);
  if (uri) return 'saved';
  return shareRecording(id);
}

/** The share sheet with the recording (the reader chooses where it goes). */
export async function shareRecording(id: string): Promise<'shared' | 'failed'> {
  try {
    const f = audioFile(id);
    if (!f.exists) return 'failed';
    if (!(await Sharing.isAvailableAsync())) return 'failed';
    await Sharing.shareAsync(f.uri, { mimeType: 'audio/wav' });
    return 'shared';
  } catch {
    return 'failed';
  }
}
