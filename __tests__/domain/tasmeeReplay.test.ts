import { gOf, withReanalysedNotes, cleanTasmee, DEFAULT_TASMEE, type TasmeeEvent, type TasmeeRecord } from '../../src/domain/tasmee';
import { REPLAY_GO_WORDS, replayStep, startReplay } from '../../src/domain/tasmeeReplay';
import { startSegment } from '../../src/domain/tasmeeSegments';

// As in tasmee.test: the page's word (from 0), sent as the engine does, from 1.
const pos = (surah: number, ayah: number, word: number, fromWord = 0): TasmeeEvent => ({
  type: 'position',
  state: 'locked',
  observed: [{ word: { surah, ayah, word: word + 1 }, span: { start: { surah, ayah, word: fromWord + 1 }, end: { surah, ayah, word: word + 1 } } }],
});
const chk = (id: string, state: 'suspected' | 'confirmed', errorClass: string, surah: number, ayah: number, word: number): TasmeeEvent => ({
  type: 'checker',
  id,
  state,
  errorClass,
  location: { surah, ayah, word: word + 1 },
});
const MULK1 = gOf(67, 1);
const wordsOf = (g: number) => (g === MULK1 ? 10 : 14);

describe('«حدِّد مواضع الملاحظات»: listening again to a recording', () => {
  it('keeps a word left out as a note and carries on past it, as the reader did, with no «تابِع» to press', () => {
    let s = startReplay(MULK1, MULK1 + 2);
    s = replayStep(s, [pos(67, 2, 3, 1)], 1000, wordsOf, false).state;
    s = replayStep(s, [pos(67, 2, 6, 5), chk('o', 'suspected', 'omitted_word', 67, 2, 3)], 2000, wordsOf, false).state;
    // The page waits at the word left out while the engine follows only a little past it.
    expect(s.live.hold?.at).toEqual({ g: MULK1 + 1, w: 3 });
    s = replayStep(s, [pos(67, 2, 6 + REPLAY_GO_WORDS - 1, 5)], 2600, wordsOf, false).state;
    expect(s.live.hold?.at).toEqual({ g: MULK1 + 1, w: 3 });
    s = replayStep(s, [pos(67, 2, 6 + REPLAY_GO_WORDS, 5)], 3000, wordsOf, false).state;
    expect(s.live.hold).toBeNull();
    expect(s.heldFrom).toBeNull();
    // The note is the engine's, once it decides it (as live).
    s = replayStep(s, [chk('o', 'confirmed', 'omitted_word', 67, 2, 3)], 3200, wordsOf, false).state;
    expect([...s.live.notes.values()].map((n) => [n.kind, n.at])).toEqual([['notHeard', { g: MULK1 + 1, w: 3 }]]);
  });

  it('gives a reader who went back to the word left out the time to, as live', () => {
    let s = startReplay(MULK1, MULK1 + 2);
    s = replayStep(s, [pos(67, 2, 3, 1)], 1000, wordsOf, false).state;
    s = replayStep(s, [pos(67, 2, 6, 5), chk('o', 'suspected', 'omitted_word', 67, 2, 3)], 2000, wordsOf, false).state;
    s = replayStep(s, [pos(67, 2, 3, 3)], 2600, wordsOf, false).state;
    expect(s.live.hold).toBeNull();
    expect(s.live.current).toEqual({ g: MULK1 + 1, w: 3 });
  });

  it('waits at a stop while the reader is only a word or two past it', () => {
    let s = startReplay(MULK1, MULK1 + 2);
    s = replayStep(s, [pos(67, 2, 4, 1)], 1000, wordsOf, false).state;
    s = replayStep(s, [pos(67, 2, 5, 5), chk('w', 'confirmed', 'wrong_word', 67, 2, 4)], 2000, wordsOf, false).state;
    expect(s.live.hold?.kind).toBe('different');
    s = replayStep(s, [pos(67, 2, 5, 5)], 2500, wordsOf, false).state;
    expect(s.live.hold?.kind).toBe('different');
  });

  it('keeps when each word was reached, on the recording’s time', () => {
    let s = startReplay(MULK1, MULK1 + 2);
    s = replayStep(s, [pos(67, 1, 0)], 400, wordsOf, false).state;
    s = replayStep(s, [pos(67, 1, 0)], 500, wordsOf, false).state;
    s = replayStep(s, [pos(67, 1, 2)], 1234.4, wordsOf, false).state;
    expect(s.timeline).toEqual([
      [400, MULK1, 0],
      [1234, MULK1, 2],
    ]);
  });

  it('rolls the passage on with the reader, as live', () => {
    const limit = MULK1 + 29;
    const seg0 = startSegment(MULK1, limit);
    let s = startReplay(MULK1, limit);
    expect(s.seg).toEqual(seg0);
    let r = replayStep(s, [pos(67, 1, 2)], 500, wordsOf, false);
    expect(r.next).toBeNull();
    s = r.state;
    r = replayStep(s, [pos(67, seg0.to - MULK1 + 1, 1)], 60000, wordsOf, false);
    expect(r.next?.from).toBe(seg0.to);
    expect(r.state.seg).toEqual(r.next);
  });
});

describe('«حدِّد مواضع الملاحظات»: the places kept with the record', () => {
  const old: TasmeeRecord = { at: 1, from: 0, to: 6, memo: 2, pron: 0, id: 'abc', rec: true, counts: { different: 1, notHeard: 0, added: 1, pron: 0 } };
  const t = { ...DEFAULT_TASMEE, history: [old, { ...old, id: 'other' }] };

  it('sets them on that record only, marked as from a fresh listening, its counts unchanged', () => {
    const notes = [{ k: 'different' as const, g: 2, w: 1, t: 900 }];
    const out = withReanalysedNotes(t, 'abc', notes);
    expect(out.history[0]).toEqual({ ...old, notes, fresh: true });
    expect(out.history[1]).toBe(t.history[1]);
    expect(out.weak).toBe(t.weak);
    // Kept across a restart.
    expect(cleanTasmee(JSON.parse(JSON.stringify(out))).history[0]).toEqual({ ...old, notes, fresh: true });
  });

  it('never replaces places a tasmee kept itself', () => {
    const kept = { ...t, history: [{ ...old, notes: [] }] };
    expect(withReanalysedNotes(kept, 'abc', [{ k: 'added', g: 1, w: 0 }])).toBe(kept);
  });

  it('drops the mark from a record with no places', () => {
    expect(cleanTasmee({ history: [{ ...old, fresh: true }] }).history[0].fresh).toBeUndefined();
  });
});
