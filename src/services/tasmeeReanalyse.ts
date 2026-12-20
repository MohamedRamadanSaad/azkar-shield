/**
 * «حدِّد مواضع الملاحظات»: the engine listens again, on the phone, to a kept recording of a tasmee saved
 * before its places were (see domain/tasmeeReplay). The recording is decoded natively to raw 16-bit PCM in
 * the app's cache, fed to the engine 100 ms at a time as fast as it can hear (no waiting for real time), and
 * the cache file goes when it ends. Nothing leaves the phone. The places found are the engine's on this
 * recording; they may differ a little from the tasmee itself (the sound was compressed, the reader's taps
 * are not in it), and the details say so.
 */
import { File, FileMode, Paths } from 'expo-file-system';
import { decodeRecording } from '../../modules/tasmee-mic';
import { placesOf, savedNotesOf, type SavedNote, type TasmeeEvent, type TasmeeRecord, type WordAt } from '../domain/tasmee';
import { replayStep, startReplay } from '../domain/tasmeeReplay';
import { passageOf, type Segment } from '../domain/tasmeeSegments';
import { loadEngine, policyOf, type Engine, type Session } from './tasmee';
import { audioFile, hasRecording } from './tasmeeRecordings';

/** 100 ms of sound at a time, as from the microphone. */
const CHUNK_MS = 100;
/** Sound played again into the next passage's session at a switch, as live (REPLAY_CHUNKS there). */
const REPLAY_CHUNKS = 15;

export type ReanalyseResult = { kind: 'done'; notes: SavedNote[] } | { kind: 'cancelled' } | { kind: 'failed' };

/** The decoded sound, read 100 ms at a time. */
export interface PcmSource {
  readonly rate: number;
  readonly size: number;
  readBytes(n: number): Promise<Uint8Array>;
  close(): void;
}

export interface ReanalyseDeps {
  /** The engine (tests pass a stand-in). */
  engine?: () => Promise<Engine>;
  /** The record's recording decoded; null when the phone cannot (tests pass a stand-in). `drop` deletes it. */
  source?: (id: string) => Promise<{ src: PcmSource; drop: () => void } | null>;
}

/** The recording decoded natively to 16-bit PCM in the cache, opened for reading. */
async function decodedSource(id: string): Promise<{ src: PcmSource; drop: () => void } | null> {
  const pcm = new File(Paths.cache, `reanalyse-${id}.pcm`);
  const drop = () => {
    try {
      if (pcm.exists) pcm.delete();
    } catch {
      // The cache is cleared by the phone in time.
    }
  };
  const rate = await decodeRecording(audioFile(id).uri, pcm.uri);
  if (!rate || !pcm.exists || !pcm.size) {
    drop();
    return null;
  }
  const h = pcm.open(FileMode.ReadOnly);
  return { src: { rate, size: pcm.size, readBytes: (n) => h.readBytes(n), close: () => h.close() }, drop };
}

/** Whether the engine can listen again to this record: its recording is still on the phone. */
export const canReanalyse = (h: TasmeeRecord) => !!h.id && !!h.rec && hasRecording(h.id);

/**
 * Listens to a record's recording again and returns the places noted. `words` holds the ayahs' words (from a
 * little before `from` to a little after `to`); `onProgress` gets 0..1; `cancelled` is checked between chunks.
 */
export async function reanalyse(
  h: TasmeeRecord,
  words: ReadonlyMap<number, readonly string[]>,
  pron: boolean,
  onProgress: (p: number) => void,
  cancelled: () => boolean,
  deps: ReanalyseDeps = {},
): Promise<ReanalyseResult> {
  if (!h.id || (!deps.source && !canReanalyse(h))) return { kind: 'failed' };
  let opened: { src: PcmSource; drop: () => void } | null = null;
  try {
    opened = await (deps.source ?? decodedSource)(h.id);
    if (!opened) return { kind: 'failed' };
    const { src } = opened;
    const rate = src.rate;
    const engine = await (deps.engine ?? (() => loadEngine(pron)))();
    const wordsOf = (g: number) => words.get(g)?.length ?? 0;
    const textOf = (at: WordAt) => words.get(at.g)?.[at.w];

    let state = startReplay(h.from, h.to);
    let queue: TasmeeEvent[] = [];
    let sessions = 0;
    const open = (seg: Segment): { sess: Session; off: () => void } => {
      const n = ++sessions;
      const sess = engine.startMemorization(passageOf(seg), policyOf(pron));
      // Each session's mistakes get ids of their own, as live.
      const off = sess.subscribe((e) => queue.push(e.type === 'checker' ? { ...e, id: `${n}:${e.id}` } : e));
      return { sess, off };
    };
    let cur = open(state.seg);
    const recent: Float32Array[] = [];
    const bytesPerChunk = Math.max(2, Math.round((rate * CHUNK_MS) / 1000) * 2);
    const total = src.size;
    let read = 0;
    let lastYield = Date.now();
    const take = async (ms: number) => {
      const b = queue;
      queue = [];
      if (!b.length) return;
      const r = replayStep(state, b, ms, wordsOf, pron, textOf);
      state = r.state;
      if (r.next) {
        // The reader got to the end of this passage: the next one, with the last moments played into it.
        const old = cur;
        old.off();
        const n = sessions;
        const offOld = old.sess.subscribe((e) => {
          if (e.type === 'checker') queue.push({ ...e, id: `${n}:${e.id}` });
        });
        cur = open(r.next);
        for (const c of recent) await cur.sess.pushAudio(c, rate).catch(() => undefined);
        void old.sess
          .end()
          .catch(() => undefined)
          .then(() => {
            offOld();
            old.sess.dispose();
          });
      }
    };
    try {
      while (read < total) {
        if (cancelled()) {
          cur.off();
          cur.sess.dispose();
          return { kind: 'cancelled' };
        }
        const bytes = await src.readBytes(Math.min(bytesPerChunk, total - read));
        if (!bytes.length) break;
        read += bytes.length;
        const samples = new Float32Array(bytes.length >> 1);
        for (let i = 0; i < samples.length; i++) {
          let v = bytes[2 * i] | (bytes[2 * i + 1] << 8);
          if (v >= 0x8000) v -= 0x10000;
          samples[i] = v / 32768;
        }
        recent.push(samples);
        if (recent.length > REPLAY_CHUNKS) recent.shift();
        await cur.sess.pushAudio(samples, rate).catch(() => undefined);
        await take((read / 2 / rate) * 1000);
        // Let the screen draw the progress now and then.
        if (Date.now() - lastYield > 120) {
          onProgress(read / total);
          await new Promise((r) => setTimeout(r, 0));
          lastYield = Date.now();
        }
      }
      await cur.sess.end().catch(() => undefined);
      await take((read / 2 / rate) * 1000);
      cur.off();
      cur.sess.dispose();
    } finally {
      try {
        src.close();
      } catch {
        // Closed already.
      }
    }
    onProgress(1);
    return { kind: 'done', notes: savedNotesOf(placesOf(state.live.notes.values()), state.timeline) };
  } catch {
    return { kind: 'failed' };
  } finally {
    opened?.drop();
  }
}
