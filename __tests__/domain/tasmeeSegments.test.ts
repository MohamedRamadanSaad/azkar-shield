import { advanceFrom, passageOf, segmentAt, segmentsOf, startSegment, suraOf } from '../../src/domain/tasmeeSegments';
import { PAGE_STARTS, SURAS } from '../../src/data/quranMeta';

// Ayahs counted over the whole Quran from 0; words from 0.
const g = (sura: number, aya: number) => SURAS[sura - 1].start + aya - 1;
const words = (n: number) => () => n;

describe('the passage the engine is told (Mohamed, 20 Dec)', () => {
  it('cuts a passage at the suras and the pages', () => {
    // Al-Fatiha (page 1) to al-Baqarah 16 (page 3).
    const segs = segmentsOf(g(1, 1), g(2, 16));
    expect(segs.map(passageOf)).toEqual([
      { surah: 1, fromAyah: 1, toAyah: 7 },
      { surah: 2, fromAyah: 1, toAyah: 5 },
      { surah: 2, fromAyah: 6, toAyah: 16 },
    ]);
    // Every ayah once, in order, each segment within one sura.
    expect(segs[0].from).toBe(g(1, 1));
    for (let i = 1; i < segs.length; i++) expect(segs[i].from).toBe(segs[i - 1].to + 1);
    for (const s of segs) expect(suraOf(s.from)).toBe(suraOf(s.to));
  });

  it('cuts a page with several suras at each sura', () => {
    // The last page: al-Ikhlas, al-Falaq, an-Nas.
    const last = PAGE_STARTS[PAGE_STARTS.length - 1];
    expect(segmentsOf(last, 6235).map(passageOf)).toEqual([
      { surah: 112, fromAyah: 1, toAyah: 4 },
      { surah: 113, fromAyah: 1, toAyah: 5 },
      { surah: 114, fromAyah: 1, toAyah: 6 },
    ]);
  });

  it('never goes past the passage chosen', () => {
    expect(segmentAt(g(2, 1), g(2, 3))).toEqual({ from: g(2, 1), to: g(2, 3) });
    expect(segmentsOf(g(2, 3), g(2, 3))).toEqual([{ from: g(2, 3), to: g(2, 3) }]);
  });

  it('starts a part that is one ayah closing a page together with the next page', () => {
    // Al-Baqarah 5 ends page 2: from there to the end of page 3's part.
    expect(passageOf(startSegment(g(2, 5), 6235))).toEqual({ surah: 2, fromAyah: 5, toAyah: 16 });
    // Al-Fatiha 7 ends its sura: it stays alone.
    expect(passageOf(startSegment(g(1, 7), 6235))).toEqual({ surah: 1, fromAyah: 7, toAyah: 7 });
  });

  it('rolls on in a sura when the reader reaches the part’s last ayah, keeping it as an overlap', () => {
    const seg = segmentAt(g(2, 1), 6235);
    expect(advanceFrom(seg, 6235, { g: g(2, 4), w: 3 }, words(10))).toBeNull();
    const next = advanceFrom(seg, 6235, { g: g(2, 5), w: 0 }, words(10));
    expect(next && passageOf(next)).toEqual({ surah: 2, fromAyah: 5, toAyah: 16 });
  });

  it('moves to the next sura only at the last word of the one before', () => {
    const seg = segmentAt(g(1, 1), 6235);
    expect(advanceFrom(seg, 6235, { g: g(1, 7), w: 7 }, words(9))).toBeNull();
    const next = advanceFrom(seg, 6235, { g: g(1, 7), w: 8 }, words(9));
    expect(next && passageOf(next)).toEqual({ surah: 2, fromAyah: 1, toAyah: 5 });
  });

  it('stays at the end of the passage chosen', () => {
    const seg = segmentAt(g(1, 1), g(1, 7));
    expect(advanceFrom(seg, g(1, 7), { g: g(1, 7), w: 8 }, words(9))).toBeNull();
  });
});
