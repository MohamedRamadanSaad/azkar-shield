/**
 * «تسجيلات التسميع» (design أ, Mohamed 18 Dec): each tasmee's sound, kept only when the reader
 * agreed, in the app's private folder (no other app can read it), with the times the engine moved
 * from word to word. Nothing is sent anywhere. A recording is deleted after the days he chose
 * (7, 30, or until he deletes it), or by him. «حفظ في ملفات الهاتف» copies one to Download › درع المسلم
 * (MediaStore, Android 10 and later; not Music, so recitation never sits among songs: the Islamic
 * review, 18 Dec); on older phones the share sheet lets him choose where.
 *
 * Format: while the tasmee runs, WAV, 16 kHz mono 16-bit, the very samples the engine hears (about
 * 1.9 MB a minute). When it ends the WAV is turned into AAC in an .m4a (32 kbit/s, about 0.24 MB a
 * minute: Mohamed, 20 Dec, «حجمه كبير شوية») and the WAV goes; where the phone cannot, the WAV stays.
 * Recordings from before are WAV and keep playing as they are.
 *
 * Sharing copies the file to the app's cache first: the share sheet's file provider cannot reach the
 * no-backup folder (Mohamed, 20 Dec: «مش عارف اعمل مشاركة للمقطع»).
 */
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { beginRecordingFile, compressRecording, copyForShare, endRecordingFile, exportToDownloads, noBackupDir, writeTextFile, zipForShare } from '../../modules/tasmee-mic';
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
const wavFile = (id: string) => new File(dir(), `${safe(id)}.wav`);
const m4aFile = (id: string) => new File(dir(), `${safe(id)}.m4a`);
const exists = (f: File) => {
  try {
    return f.exists;
  } catch {
    return false;
  }
};
/** The recording's sound: the .m4a once compressed, else the WAV (being made, older, or not compressible). */
export const audioFile = (id: string) => {
  const m = m4aFile(id);
  return exists(m) ? m : wavFile(id);
};
const timeFile = (id: string) => new File(dir(), `${safe(id)}.json`);
/** The test builds' diagnostic log of a tasmee (see tasmeeDiag). */
export const diagFile = (id: string) => new File(dir(), `${safe(id)}.diag.json`);
const extOf = (f: File) => (f.name.endsWith('.m4a') ? 'm4a' : 'wav');
const mimeOf = (f: File) => (extOf(f) === 'm4a' ? 'audio/mp4' : 'audio/wav');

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
    const ok = beginRecordingFile(wavFile(id).uri);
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
  void compress(id);
  return ms;
}

/** The sizes before and after the last compression (the test builds' line), in bytes. */
let lastSizes: { wav: number; m4a: number; ms: number } | null = null;
export const lastCompression = () => lastSizes;

/** The kept WAV as .m4a; the WAV deleted once the .m4a is there. Nothing changes where the phone cannot. */
export async function compress(id: string): Promise<boolean> {
  const wav = wavFile(id);
  const m4a = m4aFile(id);
  if (!exists(wav)) return false;
  const before = wav.size ?? 0;
  const t0 = Date.now();
  const ok = await compressRecording(wav.uri, m4a.uri);
  if (!ok || !exists(m4a) || (m4a.size ?? 0) <= 0) return false;
  lastSizes = { wav: before, m4a: m4a.size ?? 0, ms: Date.now() - t0 };
  try {
    wav.delete();
  } catch {
    // Kept beside it; the .m4a is the one played.
  }
  return true;
}

export function hasRecording(id: string): boolean {
  try {
    const f = audioFile(id);
    return f.exists && f.size > (extOf(f) === 'wav' ? 44 : 0);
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
  for (const f of [wavFile(id), m4aFile(id), timeFile(id)]) {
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
    const ids = new Set<string>();
    let bytes = 0;
    for (const x of d.list()) {
      if (x instanceof File && /\.(wav|m4a)$/.test(x.name)) {
        ids.add(x.name.replace(/\..*$/, ''));
        bytes += x.size ?? 0;
      }
    }
    return { count: ids.size, bytes };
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
  // A diagnostic log stays as long as its tasmee is in the history (with or without a recording).
  const keepDiag = new Set(history.filter((h) => h.id).map((h) => safe(h.id!)));
  if (except) keepDiag.add(safe(except));
  const gone = new Set<string>();
  try {
    const d = dir();
    if (d.exists)
      for (const x of d.list()) {
        if (!(x instanceof File)) continue;
        // An id has no dot (safe()): the name up to the first dot; «.diag.json» is the log.
        const m = /^([^.]+)(\.diag)?\./.exec(x.name);
        const id = m ? m[1] : null;
        if (id && (m![2] ? keepDiag.has(id) : keep.has(id))) continue;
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
  const uri = await exportToDownloads(f.uri, `${name}.${extOf(f)}`, EXPORT_FOLDER);
  if (uri) return 'saved';
  return shareRecording(id, name);
}

/**
 * The share sheet with the recording, named `name` (the reader chooses where it goes). A copy in the
 * app's cache is shared, the one place the share sheet reaches on every Android version.
 */
export async function shareRecording(id: string, name: string): Promise<'shared' | 'failed'> {
  try {
    const f = audioFile(id);
    if (!f.exists) return 'failed';
    if (!(await Sharing.isAvailableAsync())) return 'failed';
    const copy = noBackupDir() ? await copyForShare(f.uri, `${name}.${extOf(f)}`) : f.uri;
    if (!copy) return 'failed';
    await Sharing.shareAsync(copy, { mimeType: mimeOf(f), dialogTitle: name });
    return 'shared';
  } catch {
    return 'failed';
  }
}

/** Keeps a tasmee's diagnostic log (test builds). False when it could not be written. */
export function saveDiag(id: string, text: string): boolean {
  const f = diagFile(id);
  if (noBackupDir()) return writeTextFile(f.uri, text);
  try {
    const d = dir();
    if (!d.exists) d.create({ intermediates: true, idempotent: true });
    f.write(text);
    return true;
  } catch {
    return false;
  }
}

export const hasDiag = (id: string) => exists(diagFile(id));

/**
 * «تصدير التشخيص» (test builds): one zip with the sound, the timeline and the log (the log carries the
 * passage, the sessions, the app's version and the phone), shared.
 */
export async function shareDiag(id: string, name: string): Promise<'shared' | 'failed'> {
  try {
    const parts: [File, string][] = [];
    const a = audioFile(id);
    if (exists(a)) parts.push([a, `audio.${extOf(a)}`]);
    const tl = timeFile(id);
    if (exists(tl)) parts.push([tl, 'timeline.json']);
    const dg = diagFile(id);
    if (!exists(dg)) return 'failed';
    parts.push([dg, 'events.json']);
    if (!(await Sharing.isAvailableAsync())) return 'failed';
    const zip = await zipForShare(
      parts.map((p) => p[0].uri),
      parts.map((p) => p[1]),
      `${name}.zip`,
    );
    if (!zip) return 'failed';
    await Sharing.shareAsync(zip, { mimeType: 'application/zip', dialogTitle: name });
    return 'shared';
  } catch {
    return 'failed';
  }
}
