import { DEFAULT_TALIB, type TalibState } from '../../src/domain/talib';
import { freeMissed, freePick, freePool, juzOfLesson, lastStageIds, learnedOn, missedIds, orderKey, spreadOf } from '../../src/domain/talibFree';
import { QURAN_BASE, quranId, riyadhId } from '../../src/domain/talibSources';

const item = (id: number, again?: string) => ({ id, learned: '2026-12-01', reviews: [], ...(again ? { again } : {}) });
const prog = (over: Partial<TalibState>): TalibState => ({ ...DEFAULT_TALIB, on: true, ...over });

describe('«اختبار حرّ» (Mohamed, 21 Dec, design ب)', () => {
  const verses = Array.from({ length: 60 }, (_, i) => quranId(5672 + i * 9)); // juz عمّ
  const a = prog({ items: [...verses.slice(30), item(riyadhId(12))].map((x) => (typeof x === 'number' ? item(x) : x)) });
  const b = prog({ id: 'x1', items: verses.slice(0, 30).map((id) => item(id, id === verses[3] ? '2026-12-20' : undefined)) });

  it('gathers what any programme memorised, by side, in the book\'s order', () => {
    expect(learnedOn([a, b], 'quran', [])).toEqual(verses);
    expect(learnedOn([a, b], 'hadith', [])).toEqual([riyadhId(12)]);
    expect(orderKey(42, [7, 42])).toBe(1);
  });

  it('spreads the questions over the whole choice, beginning to end, in its order', () => {
    const pick = freePick(verses, 10, 123);
    expect(pick).toHaveLength(10);
    expect([...pick].sort((x, y) => x - y)).toEqual(pick);
    const at = pick.map((id) => verses.indexOf(id));
    for (let k = 0; k < 10; k++) expect(Math.floor(at[k] / 6)).toBe(k);
    expect(freePick(verses.slice(0, 4), 10, 1)).toEqual(verses.slice(0, 4));
    const marks = spreadOf(verses, pick);
    expect(marks[0]).toBeLessThan(0.1);
    expect(marks[9]).toBeGreaterThan(0.9);
  });

  it('has its presets: juz عمّ, the last stage, what was missed, and suras picked by hand', () => {
    expect(juzOfLesson(verses[0])).toBe(30);
    expect(juzOfLesson(QURAN_BASE)).toBe(1);
    const opts = { stage: lastStageIds(b), missed: missedIds([a, b]), nawawi: [], picked: new Set([1]), groupOf: (id: number) => (id === verses[5] ? 1 : 2) };
    expect(freePool(verses, 'juz30', opts)).toEqual(verses);
    expect(freePool(verses, 'stage', opts)).toEqual(verses.slice(20, 30)); // thirty memorised: the third ten
    expect(freePool(verses, 'missed', opts)).toEqual([verses[3]]);
    expect(freePool(verses, 'custom', opts)).toEqual([verses[5]]);
  });

  it('gives no certificate and sends the missed back to review tomorrow in the programme that holds them', () => {
    const after = freeMissed(b, [verses[7]], '2026-12-21');
    expect(after.items.find((i) => i.id === verses[7])!.again).toBe('2026-12-22');
    expect(after.certs).toEqual(b.certs);
    expect(freeMissed(a, [verses[7]], '2026-12-21')).toBe(a);
  });
});
