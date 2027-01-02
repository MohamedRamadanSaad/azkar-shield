/**
 * «التسميع»: the on-device recitation engine (Tilawa, @tilawa/core, MIT) and the microphone.
 *
 * - The files (the light listener, 24.9 MB; the reference, 8.5 MB; the pronunciation checker,
 *   2.3 MB, only when its notes are on) are downloaded once, on the reader's consent, into the
 *   app's own folder, and checked by size and SHA-256. Nothing else goes to the internet: the engine's usage
 *   counts (on by default in the library) are turned off, and the audio never leaves the phone,
 *   nor is it saved: each 100 ms of sound goes to the engine and is dropped.
 * - The engine and the microphone are loaded only when the reader starts; this file imports
 *   neither at the top, so the rest of the app (and the tests) never load them.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { NativeModules } from 'react-native';
import { TASMEE_MODEL, TASMEE_REFERENCE, TASMEE_VERIFIER, type TasmeeFile } from '../data/tasmeeModels';
import { TASMEE_PHRASES } from '../data/tasmeePhrases';
import type { TasmeeEvent } from '../domain/tasmee';
import type { Passage } from '../domain/tasmeeSegments';
import { PRON_CLASSES } from '../domain/tasmee';
import { clipVoice } from './oneVoice';

const dir = () => new Directory(Paths.document, 'tasmee');
const fileName = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');
const fileOf = (f: TasmeeFile | string) => new File(dir(), fileName(typeof f === 'string' ? f : f.key));
const plainPath = (uri: string) => decodeURI(uri.replace(/^file:\/\//, ''));

/** Whether a file is complete on the phone. */
export function haveFile(f: TasmeeFile): boolean {
  try {
    const x = fileOf(f);
    return x.exists && x.size === f.bytes;
  } catch {
    return false;
  }
}

export const haveEngine = () => haveFile(TASMEE_MODEL) && haveFile(TASMEE_REFERENCE);

/** Free space on the phone, in bytes; null when unknown. */
export function freeBytes(): number | null {
  try {
    const n = Paths.availableDiskSpace;
    return typeof n === 'number' && Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export class TasmeeDownloadError extends Error {
  constructor(
    readonly reason: 'network' | 'space' | 'size',
    readonly done: number,
  ) {
    super(reason);
  }
}

/**
 * Downloads what is missing, file by file, with its progress over the whole; a file already
 * complete is kept. A file of the wrong size is deleted and fails.
 */
export async function downloadEngine(files: readonly TasmeeFile[], onProgress: (done: number, total: number) => void, signal?: { cancelled: boolean }): Promise<void> {
  const d = dir();
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  const total = files.reduce((n, f) => n + f.bytes, 0);
  let before = 0;
  const free = freeBytes();
  const missing = files.filter((f) => !haveFile(f)).reduce((n, f) => n + f.bytes, 0);
  if (free !== null && free < missing + 20 * 1024 * 1024) throw new TasmeeDownloadError('space', 0);
  for (const f of files) {
    if (haveFile(f)) {
      before += f.bytes;
      onProgress(before, total);
      continue;
    }
    const target = fileOf(f);
    if (target.exists) target.delete();
    try {
      const task = File.createDownloadTask(f.url, target, {
        onProgress: ({ bytesWritten }) => onProgress(before + Math.min(bytesWritten, f.bytes), total),
      });
      await task.downloadAsync();
    } catch {
      throw new TasmeeDownloadError('network', before);
    }
    if (signal?.cancelled) return;
    const got = fileOf(f);
    if (!got.exists || got.size !== f.bytes) {
      if (got.exists) got.delete();
      throw new TasmeeDownloadError('size', before);
    }
    // The file decides how a recitation is heard: its SHA-256 must be the engine's (Islamic review,
    // 18 Dec), computed natively by expo-file-system. A phone where digests are not available keeps
    // the size check alone.
    let hex: string | null = null;
    try {
      hex = typeof got.digest === 'function' ? (await got.digest('SHA-256')).toLowerCase() : null;
    } catch {
      hex = null;
    }
    if (hex !== null && hex !== f.sha256.toLowerCase()) {
      got.delete();
      throw new TasmeeDownloadError('size', before);
    }
    before += f.bytes;
    onProgress(before, total);
  }
}

/** Deletes the downloaded files (the settings' «حذف ملفات التسميع»). */
export function deleteEngine() {
  try {
    const d = dir();
    if (d.exists) d.delete();
  } catch {
    // Nothing to delete.
  }
}

// ---------- The engine ----------

export interface Session {
  pushAudio(samples: Float32Array, rate: number): Promise<unknown>;
  subscribe(fn: (e: TasmeeEvent) => void): () => void;
  end(): Promise<unknown>;
  dispose(): void;
}
export interface Engine {
  startFreeRecitation(policy?: unknown): Session;
  startMemorization(passage: { surah: number; fromAyah: number; toAyah: number }, policy?: unknown): Session;
  dispose(): Promise<void>;
}

let loaded: { engine: Engine; pron: boolean } | null = null;
let loading: Promise<Engine> | null = null;

/**
 * The madd lengths every reading of Hafs from ash-Shatibiyyah allows (Islamic review, 17 Dec): the
 * engine only says a madd was shorter than these, never which length to choose.
 * ref-v3 classes: 2 munfasil, 3 muttasil, 5 aarid, 6 leen, 7 muttasil at a stop.
 */
const MADD_HAFS = { 2: { min: 4, max: 5 }, 3: { min: 4, max: 5 }, 5: { min: 2, max: 6 }, 6: { min: 2, max: 6 }, 7: { min: 4, max: 6 } };

/**
 * The madds not judged, as the note sheet says (hafsWays): the munfasil (2), the madd before a stop (5) and the
 * lin madd (6) have more than one way in Hafs. The lab heard the engine call «ٱلْغُيُوبِ» short on a stop for 4
 * learners whose 2 counts were right.
 */
const MADD_NOT_JUDGED = { 2: null, 5: null, 6: null };
/**
 * A ghunna or other tajweed site is called missed only when the sound it expects is nearly absent (0.08, the
 * engine's default 0.2). On 159 labelled learners (qdat_bench) this took the notes on readers who held the
 * ghunna right from 13 to 2, and kept 19 of the 32 plain-nun slips it caught (tasmee-lab/README.md).
 */
const SITE_MISSED_BELOW = 0.08;

/** The session rules: self-corrections are not counted; pronunciation only of the kinds shown. */
export const policyOf = (pron: boolean) => ({
  countSelfCorrections: false,
  // A mistake is decided 1.2 s after it (the engine's default 2.5 s): wrong-word notes 1–2 s sooner, the same
  // catches, no new false notes and no CPU (tasmee-lab/verifier-report.md, 20 Dec). Not «next word»: false notes 2 → 15.
  confirm: { after: 'delay', ms: 1200 },
  ...(pron
    ? { pronunciation: { classes: Object.keys(PRON_CLASSES), maddHarakat: MADD_HAFS, maddShortByClass: MADD_NOT_JUDGED, articulatoryBelow: SITE_MISSED_BELOW } }
    : {}),
});

/** The native ONNX Runtime is missing from this build: the reader sees «تعذّر», the app goes on. */
export class TasmeeEngineMissing extends Error {}

/**
 * Whether the native ONNX Runtime the engine needs is in this build. onnxruntime-react-native calls
 * `NativeModules.Onnxruntime.install()` while its module loads, and a throw there is fatal in a release
 * bundle (Metro reports it before any catch sees it): 1.2.8 (164) closed on a Galaxy S24 Ultra, 18 Dec,
 * because the module was not linked. So it is checked first, the same way the library looks for it.
 */
export function engineAvailable(): boolean {
  return typeof (globalThis as { OrtApi?: unknown }).OrtApi !== 'undefined' || NativeModules.Onnxruntime != null;
}

/** Loads the engine from the downloaded files (with the pronunciation checker when asked). */
export async function loadEngine(pron: boolean): Promise<Engine> {
  if (!engineAvailable()) throw new TasmeeEngineMissing('ONNX Runtime is not in this build');
  if (loaded && loaded.pron === pron) return loaded.engine;
  if (loaded) {
    await loaded.engine.dispose().catch(() => undefined);
    loaded = null;
  }
  if (loading) return loading;
  loading = (async () => {
    // Loaded here, not at the top: it needs the native ONNX Runtime, absent in the tests and on the web.
    const mod = (await import('@tilawa/core/react-native')) as unknown as { createTilawa(o: object): Promise<Engine> };
    const reference = JSON.parse(await fileOf(TASMEE_REFERENCE).text());
    const storage = {
      get: async (k: string) => {
        const f = fileOf(k);
        return f.exists ? f.bytes() : null;
      },
      put: async (k: string, b: Uint8Array) => fileOf(k).write(b),
      delete: async (k: string) => {
        const f = fileOf(k);
        if (f.exists) f.delete();
      },
      keys: async () => (dir().exists ? dir().list().map((x) => x.name) : []),
      size: async (k: string) => {
        const f = fileOf(k);
        return f.exists ? f.size : null;
      },
    };
    const engine = await mod.createTilawa({
      tier: 'lite',
      telemetry: false,
      storage,
      pathOf: (k: string) => plainPath(fileOf(k).uri),
      reference,
      // The engine's phrases and three more said around a recitation (src/data/tasmeePhrases).
      phrases: TASMEE_PHRASES,
      threads: 2,
      ...(pron && haveFile(TASMEE_VERIFIER) ? {} : { wordVerifier: false }),
    });
    loaded = { engine, pron };
    return engine;
  })();
  try {
    return await loading;
  } finally {
    loading = null;
  }
}

/** Frees the engine (leaving the mushaf). */
export async function releaseEngine() {
  const l = loaded;
  loaded = null;
  await l?.engine.dispose().catch(() => undefined);
}

export interface Running {
  pause(): void;
  resume(): boolean;
  stop(): Promise<void>;
  /**
   * The engine is told another passage (or none: listen freely to find the place). A new session starts
   * for it, the last 1.5 s of sound is played into it so nothing said at the switch is lost, and the old
   * session ends: the mistakes it still had open are decided and passed on, its places are not.
   */
  switchTo(passage: Passage | null): void;
}

/** How much sound is played again into a new session at a switch (100 ms chunks). */
const REPLAY_CHUNKS = 15;

/**
 * Starts a tasmee: the passage (one sura's ayahs; null to listen freely until the place is found), the
 * engine's events in batches, and the microphone's level. Null when the microphone cannot start.
 */
export async function startTasmee(
  passage: Passage | null,
  pron: boolean,
  onEvents: (e: TasmeeEvent[]) => void,
  onLevel: (db: number) => void,
  onError: (message: string) => void,
): Promise<Running | null> {
  const engine = await loadEngine(pron);
  const open = (p: Passage | null) => (p ? engine.startMemorization(p, policyOf(pron)) : engine.startFreeRecitation(policyOf(pron)));
  let batch: TasmeeEvent[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  const flush = () => {
    timer = null;
    const b = batch;
    batch = [];
    if (b.length) onEvents(b);
  };
  // Each session's mistakes get ids of their own (two sessions may both name one «1»). A session ended at a
  // switch still decides the mistakes it had open (end() drains them): those are passed on, its places are not.
  let sessions = 0;
  const listenTo = (sess: Session) => {
    const n = ++sessions;
    return sess.subscribe((e) => {
      batch.push(e.type === 'checker' ? { ...e, id: `${n}:${e.id}` } : e);
      if (!timer) timer = setTimeout(flush, 80);
    });
  };
  let session = open(passage);
  let off = listenTo(session);
  // The last moments of sound, for the next session at a switch.
  const recent: { samples: Float32Array; rate: number }[] = [];
  const { startMic } = await import('../../modules/tasmee-mic');
  clipVoice.hush();
  const push = (samples: Float32Array, rate: number, db: number) => {
    onLevel(db);
    recent.push({ samples, rate });
    if (recent.length > REPLAY_CHUNKS) recent.shift();
    session.pushAudio(samples, rate).catch(() => undefined);
  };
  let stopMic = startMic(push, onError);
  if (!stopMic) {
    off();
    session.dispose();
    return null;
  }
  return {
    pause() {
      stopMic?.();
      stopMic = null;
    },
    resume() {
      if (stopMic) return true;
      stopMic = startMic(push, onError);
      return !!stopMic;
    },
    switchTo(p) {
      const old = session;
      off();
      // Events of the old session still waiting to be passed on go first.
      flush();
      const oldN = sessions;
      const offOld = old.subscribe((e) => {
        if (e.type !== 'checker') return;
        batch.push({ ...e, id: `${oldN}:${e.id}` });
        if (!timer) timer = setTimeout(flush, 80);
      });
      session = open(p);
      off = listenTo(session);
      for (const c of recent) session.pushAudio(c.samples, c.rate).catch(() => undefined);
      void old
        .end()
        .catch(() => undefined)
        .then(() => {
          offOld();
          old.dispose();
        });
    },
    async stop() {
      stopMic?.();
      stopMic = null;
      await session.end().catch(() => undefined);
      flush();
      off();
      session.dispose();
    },
  };
}
