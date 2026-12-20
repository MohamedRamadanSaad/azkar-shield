import { gOf, type TasmeeEvent, type TasmeeRecord } from '../../src/domain/tasmee';
import type { Engine, Session } from '../../src/services/tasmee';
import { reanalyse, type PcmSource } from '../../src/services/tasmeeReanalyse';

const MULK1 = gOf(67, 1);
const words = new Map<number, string[]>([
  [MULK1, Array.from({ length: 10 }, (_, i) => `a${i}`)],
  [MULK1 + 1, Array.from({ length: 14 }, (_, i) => `b${i}`)],
  [MULK1 + 2, Array.from({ length: 14 }, (_, i) => `c${i}`)],
]);
const rec: TasmeeRecord = { at: 1, from: MULK1, to: MULK1 + 2, memo: 1, pron: 0, id: 'r1', rec: true, counts: { different: 1, notHeard: 0, added: 0, pron: 0 } };

const pos = (ayah: number, word: number): TasmeeEvent => ({
  type: 'position',
  state: 'locked',
  observed: [{ word: { surah: 67, ayah, word: word + 1 }, span: { start: { surah: 67, ayah, word: 1 }, end: { surah: 67, ayah, word: word + 1 } } }],
});

/** One second of sound, 16 kHz, 16-bit: a ramp, so the samples given to the engine can be checked. */
function source(seconds = 1) {
  const n = 16000 * seconds;
  const bytes = new Uint8Array(n * 2);
  for (let i = 0; i < n; i++) {
    const v = (i % 2 ? -1 : 1) * 16384;
    bytes[2 * i] = v & 0xff;
    bytes[2 * i + 1] = (v >> 8) & 0xff;
  }
  let at = 0;
  const drop = jest.fn();
  const close = jest.fn();
  const src: PcmSource = {
    rate: 16000,
    size: bytes.length,
    readBytes: async (k) => {
      const out = bytes.slice(at, at + k);
      at += out.length;
      return out;
    },
    close,
  };
  return { open: { src, drop }, drop, close };
}

/** An engine that follows al-Mulk 2 word by word, one word per chunk, and hears its 5th word as different. */
function engine() {
  const passages: unknown[] = [];
  const pushed: Float32Array[] = [];
  const e: Engine = {
    startFreeRecitation: () => {
      throw new Error('not used');
    },
    startMemorization: (p) => {
      passages.push(p);
      const subs: ((e: TasmeeEvent) => void)[] = [];
      let k = 0;
      const s: Session = {
        pushAudio: async (x) => {
          pushed.push(x);
          const emit = (ev: TasmeeEvent) => subs.forEach((f) => f(ev));
          if (k < 9) emit(pos(2, k));
          if (k === 7) emit({ type: 'checker', id: 'w', state: 'confirmed', errorClass: 'wrong_word', location: { surah: 67, ayah: 2, word: 5 } });
          k++;
          return [];
        },
        subscribe: (f) => {
          subs.push(f);
          return () => subs.splice(subs.indexOf(f), 1);
        },
        end: async () => [],
        dispose: () => undefined,
      };
      return s;
    },
    dispose: async () => undefined,
  };
  return { e, passages, pushed };
}

describe('«حدِّد مواضع الملاحظات»: the engine listens again to a kept recording', () => {
  it('feeds the recording 100 ms at a time and keeps the places the engine notes, with their times', async () => {
    const s = source();
    const eng = engine();
    const progress: number[] = [];
    const r = await reanalyse(rec, words, false, (p) => progress.push(p), () => false, { source: async () => s.open, engine: async () => eng.e });
    expect(r.kind).toBe('done');
    if (r.kind !== 'done') return;
    expect(r.notes).toHaveLength(1);
    expect(r.notes[0]).toMatchObject({ k: 'different', g: MULK1 + 1, w: 4 });
    expect(typeof r.notes[0].t).toBe('number');
    // Ten chunks of 1,600 samples, as the 16-bit sound says (half scale, alternating).
    expect(eng.pushed).toHaveLength(10);
    expect(eng.pushed[0]).toHaveLength(1600);
    expect([eng.pushed[0][0], eng.pushed[0][1]]).toEqual([0.5, -0.5]);
    expect(eng.passages[0]).toEqual({ surah: 67, fromAyah: 1, toAyah: 3 });
    expect(progress[progress.length - 1]).toBe(1);
    // The decoded copy is removed and the file closed.
    expect(s.drop).toHaveBeenCalled();
    expect(s.close).toHaveBeenCalled();
  });

  it('stops when cancelled, keeping nothing', async () => {
    const s = source();
    const eng = engine();
    let n = 0;
    const r = await reanalyse(rec, words, false, () => undefined, () => ++n > 3, { source: async () => s.open, engine: async () => eng.e });
    expect(r).toEqual({ kind: 'cancelled' });
    expect(eng.pushed.length).toBeLessThan(10);
    expect(s.drop).toHaveBeenCalled();
  });

  it('fails, and removes the decoded copy, when the recording cannot be read or the engine not loaded', async () => {
    expect(await reanalyse(rec, words, false, () => undefined, () => false, { source: async () => null, engine: async () => engine().e })).toEqual({ kind: 'failed' });
    const s = source();
    const r = await reanalyse(rec, words, false, () => undefined, () => false, {
      source: async () => s.open,
      engine: async () => {
        throw new Error('no engine');
      },
    });
    expect(r).toEqual({ kind: 'failed' });
    expect(s.drop).toHaveBeenCalled();
  });

  it('does nothing for a tasmee with no recording', async () => {
    expect(await reanalyse({ ...rec, id: undefined }, words, false, () => undefined, () => false)).toEqual({ kind: 'failed' });
    // Its file is not on the phone (the tests' file system is empty).
    expect(await reanalyse(rec, words, false, () => undefined, () => false)).toEqual({ kind: 'failed' });
  });
});
