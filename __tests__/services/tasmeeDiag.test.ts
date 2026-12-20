// «تصدير التشخيص» (test builds, Mohamed 20 Dec): the engine's events with their time, beside what the app
// decided from them.
import { applyEvents, EMPTY_LIVE, type TasmeeEvent } from '../../src/domain/tasmee';
import { beginDiag, diagOn, endDiag, liveDiff, logDiag } from '../../src/services/tasmeeDiag';

const at = (surah: number, ayah: number, word: number) => ({ surah, ayah, word });
const words = () => 9;

describe('the test builds’ diagnostic log', () => {
  it('keeps nothing unless begun, and closes when ended', () => {
    logDiag('events', []);
    expect(diagOn()).toBe(false);
    expect(endDiag({})).toBeNull();
    beginDiag({ scope: { kind: 'free' } });
    expect(diagOn()).toBe(true);
    logDiag('events', [{ type: 'capabilities' }]);
    const out = JSON.parse(endDiag({ took: 5 })!);
    expect(out.scope).toEqual({ kind: 'free' });
    expect(out.took).toBe(5);
    expect(out.phone).toHaveProperty('os');
    expect(out.entries).toHaveLength(1);
    expect(out.entries[0][1]).toBe('events');
    expect(typeof out.entries[0][0]).toBe('number');
    expect(diagOn()).toBe(false);
  });

  it('says what the page did: words read, the hold and why, notes shown or kept back', () => {
    const scope = { kind: 'range' as const, from: 0, to: 6 };
    const e1: TasmeeEvent[] = [{ type: 'position', state: 'locked', observed: [{ word: at(1, 1, 2), span: { start: at(1, 1, 1), end: at(1, 1, 2) } }] }];
    const a = applyEvents(EMPTY_LIVE, e1, words, false, scope);
    expect(liveDiff(EMPTY_LIVE, a)).toEqual({ read: ['0:0', '0:1'], furthest: '0:1', tracking: 'locked' });
    const e2: TasmeeEvent[] = [
      { type: 'checker', id: 'w', state: 'confirmed', errorClass: 'wrong_word', location: at(1, 1, 2) },
      { type: 'checker', id: 'far', state: 'confirmed', errorClass: 'added_word', location: at(1, 5, 1) },
    ];
    const b = applyEvents(a, e2, words, false, scope);
    const d = liveDiff(a, b)!;
    expect(d.hold).toEqual({ id: 'w', at: '0:1', kind: 'different' });
    expect(d.keptBack).toEqual([{ id: 'far', at: '4:0', kind: 'added' }]);
    expect(liveDiff(b, b)).toBeNull();
  });
});
