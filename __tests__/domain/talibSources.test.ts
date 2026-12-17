import { riyadhArabic } from '../../src/data/riyadhLoad';
import { AYAH_WEIGHTS, JUZ_STARTS } from '../../src/data/quranMeta';
import { MAX_ID, QURAN_BASE, RIYADH_BASE, ayahOf, juzVerses, kindOf, mixedPool, quranId, riyadhId, riyadhSayings, wordsKey } from '../../src/domain/talibSources';

describe('«طالب العلم»: the sources', () => {
  it('numbers every lesson in one space, so no two programmes share a number', () => {
    expect(kindOf(6267)).toBe('hadith');
    expect(kindOf(riyadhId(1))).toBe('riyadh');
    expect(kindOf(quranId(10))).toBe('quran');
    expect(ayahOf(quranId(10))).toBe(10);
    expect(RIYADH_BASE).toBeLessThan(QURAN_BASE);
    expect(quranId(6235)).toBeLessThan(MAX_ID);
  });

  it('takes a juz\'s verses without the very short ones (الم, طه…)', () => {
    const v = juzVerses(1, JUZ_STARTS, (g) => AYAH_WEIGHTS[g] ?? 0);
    expect(v.length).toBeGreaterThan(100);
    expect(v.every((g) => (AYAH_WEIGHTS[g] ?? 0) >= 12)).toBe(true);
    expect(v).not.toContain(7); // البقرة ١: «الم»
  });

  it('takes from Riyadh as-Salihin only what al-Bukhari and Muslim reported, his ﷺ words alone', () => {
    const m = riyadhSayings(riyadhArabic());
    expect(m.size).toBeGreaterThan(250);
    for (const r of m.values()) {
      expect(r.ref).toMatch(/متفقٌ? عليه|البخاري|مسلم/);
      expect(r.matn.length).toBeGreaterThan(0);
    }
  });

  it('mixes the sources in turn and takes the same hadith once, even from two books', () => {
    const words: Record<number, string> = { 1: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ وإنما لكل امرئ', 2: 'انما الاعمال بالنيات وانما لكل امرئ', 3: 'الدين النصيحة قلنا لمن قال لله', 4: 'من حسن اسلام المرء تركه ما لا يعنيه' };
    const keyOf = (id: number) => (words[id] ? wordsKey(words[id]) : null);
    expect(mixedPool({ quran: [quranId(9)], nawawi: [1, 3], riyadh: [], hadith: [2, 4] }, keyOf)).toEqual([quranId(9), 1, 3, 4]);
    // Already learned in another programme: not offered again.
    expect(mixedPool({ quran: [], nawawi: [], riyadh: [], hadith: [2, 4] }, keyOf, new Set([wordsKey(words[1])!]))).toEqual([4]);
  });
});

describe('«طالب العلم»: a Quran lesson is a group of التفسير الميسر', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { TAFSIR_GROUP_STARTS } = require('../../src/data/tafsirGroups');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { groupOf } = require('../../src/domain/talibSources');
  it('takes the verses explained together as one lesson, never one verse of them alone', () => {
    expect(TAFSIR_GROUP_STARTS.length).toBeGreaterThan(4000);
    expect(TAFSIR_GROUP_STARTS[0]).toBe(0);
    // Every verse is in exactly one group, and a group never crosses a sura.
    const sorted = [...TAFSIR_GROUP_STARTS].every((g: number, i: number, a: number[]) => i === 0 || g > a[i - 1]);
    expect(sorted).toBe(true);
    const g = TAFSIR_GROUP_STARTS[100];
    expect(groupOf(g + 0, TAFSIR_GROUP_STARTS).from).toBe(g);
    const lessons = juzVerses(30, JUZ_STARTS, (x) => AYAH_WEIGHTS[x] ?? 0, TAFSIR_GROUP_STARTS);
    expect(lessons.every((x) => TAFSIR_GROUP_STARTS.includes(x))).toBe(true);
    expect(lessons[0]).toBe(JUZ_STARTS[29]);
  });
});

describe('verse lessons learned under the earlier tafsir copy (17 Dec)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { sourcePools, quranId } = require('../../src/domain/talibSources');
  const data = (starts: number[]) => ({ index: { inCategory: () => [] }, nawawi: [], hadith: () => undefined, riyadh: () => new Map(), books: [], juzVerses: (j: number) => (j === 30 ? starts : []) });
  const src = { quran: [30], nawawi: [], riyadh: [] };

  it('counts a group learned when a learned verse lies inside it', () => {
    // Today's groups start at 5906, 5910 and 5915; verse 5911 was learned as a lesson's start before.
    const pools = sourcePools(data([5906, 5910, 5915]), [], src, new Set([quranId(5911)]));
    expect(pools.quran).toEqual([quranId(5906), quranId(5915)]);
  });

  it('still offers every group when nothing was learned', () => {
    expect(sourcePools(data([5906, 5910, 5915]), [], src, new Set()).quran).toEqual([5906, 5910, 5915].map(quranId));
  });
});
