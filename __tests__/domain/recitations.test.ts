import { ayahIndex } from '../../src/domain/wird';
import { afterDone, cleanRecitations, restart, sessionOf, unitEnd, type Recitation } from '../../src/domain/recitations';
import { cleanQuran } from '../../src/domain/quranSettings';

const base: Recitation = {
  id: 'r1', name: 'حفظ جزء عمّ', reciter: 'minshawi', repeatAyah: 3, repeatRange: 1, pause: 5,
  from: ayahIndex(78, 1), to: ayahIndex(78, 10), continues: true, count: 10, stopAt: 'sura', next: ayahIndex(78, 1),
};

describe('saved recitations', () => {
  it('ends units where the mushaf does', () => {
    expect(unitEnd(ayahIndex(78, 21), 'sura')).toBe(ayahIndex(78, 40));
    expect(unitEnd(0, 'juz')).toBe(ayahIndex(2, 141));
    expect(unitEnd(ayahIndex(114, 1), 'juz')).toBe(6235);
  });

  it('continues in the same rhythm, stopping at the end of the sura', () => {
    let r = base;
    const seen: string[] = [];
    for (let day = 1; day <= 5; day++) {
      const s = sessionOf(r);
      seen.push(`${s.from - ayahIndex(78, 0)}-${s.to - ayahIndex(78, 0)}`);
      r = afterDone(r, s, `2026-12-0${day}`);
    }
    // an-Naba has 40 ayahs: four times ten, then an-Nazi'at from its first ayah.
    expect(seen).toEqual(['1-10', '11-20', '21-30', '31-40', '41-50']);
    expect(r.last).toEqual({ from: ayahIndex(79, 1), to: ayahIndex(79, 10), day: '2026-12-05' });
  });

  it('repeats the same ayahs when it does not continue, and starts over on request', () => {
    const same = { ...base, continues: false };
    expect(sessionOf(afterDone(same, sessionOf(same), '2026-12-01'))).toEqual({ from: base.from, to: base.to });
    const moved = afterDone(base, sessionOf(base), '2026-12-01');
    expect(sessionOf(restart(moved)).from).toBe(base.from);
  });

  it('wraps from the end of the Quran to al-Fatiha', () => {
    const r = { ...base, next: 6230, stopAt: 'none' as const };
    expect(sessionOf(r)).toEqual({ from: 6230, to: 6235 });
    expect(afterDone(r, sessionOf(r), 'd').next).toBe(0);
  });

  it('keeps only valid stored recitations', () => {
    expect(cleanRecitations([base, { id: 3 }, { ...base, id: 'x', stopAt: 'page', count: 9999, reciter: 'x' }])).toEqual([
      base,
      { ...base, id: 'x', stopAt: 'none', count: 10, reciter: 'minshawi' },
    ]);
    expect(cleanQuran({}).recitations).toEqual([]);
  });
});
