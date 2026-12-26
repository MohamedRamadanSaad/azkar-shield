import { riyadhArabic } from '../../src/data/riyadhLoad';
import { AYAH_WEIGHTS, JUZ_STARTS } from '../../src/data/quranMeta';
import { MAX_ID, QURAN_BASE, RIYADH_BASE, ayahOf, juzVerses, kindOf, mixedPool, quranId, riyadhId, riyadhSayings, seedOf, spreadGroups, spreadRounds, wordsKey, poolKeyOf, suraKey, cleanSources } from '../../src/domain/talibSources';
import { rng } from '../../src/domain/talib';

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

  it('goes a verse, a hadith, a verse, and takes the same hadith once, even from two books', () => {
    const words: Record<number, string> = { 1: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ وإنما لكل امرئ', 2: 'انما الاعمال بالنيات وانما لكل امرئ', 3: 'الدين النصيحة قلنا لمن قال لله', 4: 'من حسن اسلام المرء تركه ما لا يعنيه' };
    const keyOf = (id: number) => (words[id] ? wordsKey(words[id]) : null);
    expect(mixedPool({ quran: [quranId(9)], nawawi: [1, 3], riyadh: [], hadith: [2, 4] }, keyOf)).toEqual([quranId(9), 1, 4, 3]);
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
    expect(sourcePools(data([5906, 5910, 5915]), [], src, new Set()).quran.sort()).toEqual([5906, 5910, 5915].map(quranId));
  });
});

describe('«طالب العلم»: lessons spread over the whole sura or chapter (Mohamed, 21 Dec)', () => {
  const ITEMS = Array.from({ length: 100 }, (_, i) => i);

  it('takes each round of ten from ten equal stretches, beginning and end alike, over many draws', () => {
    const counts = Array(10).fill(0);
    for (let seed = 1; seed <= 2000; seed++) for (const x of spreadRounds(ITEMS, 10, rng(seed)).slice(0, 10)) counts[Math.floor(x / 10)]++;
    // Exactly one from each stretch in every first round: 2000 each, the first and the last too.
    expect(counts).toEqual(Array(10).fill(2000));
  });

  it('reaches the same share of each tenth of the sura in the first rounds, whatever the sura\'s length', () => {
    for (const n of [57, 120, 286]) {
      const list = Array.from({ length: n }, (_, i) => i);
      const tenths = Array(10).fill(0);
      for (let seed = 1; seed <= 500; seed++) for (const x of spreadRounds(list, 10, rng(seed)).slice(0, 10)) tenths[Math.floor((x * 10) / n)]++;
      const mean = tenths.reduce((a, b) => a + b, 0) / 10;
      for (const t of tenths) expect(Math.abs(t - mean) / mean).toBeLessThan(0.25);
    }
  });

  it('gives each round in the sura\'s order, takes every lesson once, and ends with what is left in order', () => {
    const out = spreadRounds(ITEMS, 10, rng(7));
    expect([...out].sort((a, b) => a - b)).toEqual(ITEMS);
    for (let i = 0; i < out.length; i += 10) {
      const round = out.slice(i, i + 10);
      expect([...round].sort((a, b) => a - b)).toEqual(round);
    }
    expect(spreadRounds([1, 2, 3], 10, rng(1))).toEqual([1, 2, 3]);
  });

  it('is the same for the same programme and differs between programmes', () => {
    const groups = [ITEMS.slice(0, 40), ITEMS.slice(40)];
    expect(spreadGroups(groups, seedOf('main'))).toEqual(spreadGroups(groups, seedOf('main')));
    expect(spreadGroups(groups, seedOf('main'))).not.toEqual(spreadGroups(groups, seedOf('x1')));
    // The groups keep their order: the first sura's lessons all come before the second's.
    const out = spreadGroups(groups, seedOf('main'));
    expect(out.slice(0, 40).every((x) => x < 40)).toBe(true);
  });
});

describe('«طالب العلم»: the chosen juz are one range, spread over (Mohamed, 21 Dec 05:22) and in no order (26 Dec)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { sourcePools } = require('../../src/domain/talibSources');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { refOf } = require('../../src/domain/wird');
  const lessons = (j: number) => juzVerses(j, JUZ_STARTS, (g) => AYAH_WEIGHTS[g] ?? 0);
  const data = { index: { inCategory: () => [] }, nawawi: [], hadith: () => undefined, riyadh: () => new Map(), books: [], juzVerses: lessons };
  const pool = (juz: number[], seed = seedOf('main')) => sourcePools(data, [], { quran: juz, nawawi: [], riyadh: [] }, new Set(), seed).quran.map((id: number) => ayahOf(id));

  it('takes the first ten from the whole juz, beginning to end, going back and forth in it', () => {
    const all = lessons(1);
    const q = pool([1]);
    const first = q.slice(0, 10).map((g: number) => all.indexOf(g));
    expect([...first].sort((a, b) => a - b)).not.toEqual(first);
    expect(Math.min(...first)).toBeLessThan(all.length * 0.1);
    expect(Math.max(...first)).toBeGreaterThanOrEqual(all.length * 0.9 - 1);
    expect([...q].sort((a: number, b: number) => a - b)).toEqual(all);
  });

  it('does not go sura after sura in juz عمّ: the first ten reach its last suras too', () => {
    const all = lessons(30);
    const first = pool([30]).slice(0, 10);
    const suras = first.map((g: number) => refOf(g).sura);
    expect(new Set(suras).size).toBeGreaterThanOrEqual(8);
    expect(Math.max(...suras)).toBeGreaterThanOrEqual(refOf(all[Math.floor(all.length * 0.9)]).sura);
    expect([...suras].sort((a, b) => a - b)).not.toEqual(suras);
    // Another programme, another draw.
    expect(pool([30], seedOf('b2')).slice(0, 10)).not.toEqual(first);
  });

  it('is never in the mushaf\'s order, whichever programme, and seldom starts at the first sura', () => {
    let atStart = 0;
    for (let k = 0; k < 60; k++) {
      const ten = pool([30], seedOf(`p${k}`)).slice(0, 10);
      expect([...ten].sort((a, b) => a - b)).not.toEqual(ten);
      if (refOf(ten[0]).sura <= 80) atStart++;
    }
    expect(atStart).toBeLessThan(30);
  });

  it('takes only the suras picked inside a juz (Mohamed, 26 Dec)', () => {
    const picked = { quran: [29], suras: [suraKey(30, 78), suraKey(30, 112)], nawawi: [], riyadh: [] };
    const got = new Set(sourcePools(data, [], picked, new Set()).quran.map((id: number) => refOf(ayahOf(id)).sura));
    expect(got.has(78) && got.has(112) && got.has(67)).toBe(true);
    expect(got.has(79) || got.has(114)).toBe(false);
    // A long sura in several juz: only its part in the juz picked.
    const part = sourcePools(data, [], { quran: [], suras: [suraKey(3, 2)], nawawi: [], riyadh: [] }, new Set()).quran.map((id: number) => ayahOf(id));
    expect(part.every((g: number) => refOf(g).sura === 2 && g >= JUZ_STARTS[2])).toBe(true);
    // Saved and read back; a sura inside a juz taken whole is dropped, and odd numbers too.
    expect(cleanSources({ quran: [30], suras: [suraKey(30, 78), suraKey(2, 2), 5, 31001] }).suras).toEqual([suraKey(2, 2)]);
  });
});

describe('a day a verse, a day a hadith (Mohamed, 26 Dec)', () => {
  const nawawi = [1, 2, 3];
  const pools = (done: Set<number>) => ({
    quran: [10, 11, 12, 13, 14, 15].map(quranId).filter((x) => !done.has(x)),
    nawawi: nawawi.filter((x) => !done.has(x)),
    riyadh: [21, 22, 23].map(riyadhId).filter((x) => !done.has(x)),
    hadith: [31, 32, 33].filter((x) => !done.has(x)),
  });

  it('goes on day after day, the list made again each day without what was learned', () => {
    const learnt: number[] = [];
    for (let day = 0; day < 12; day++) learnt.push(mixedPool(pools(new Set(learnt)), undefined, new Set(), learnt.map((id) => poolKeyOf(id, nawawi)))[0]);
    const kinds = learnt.map((id) => poolKeyOf(id, nawawi));
    expect(kinds).toEqual(['quran', 'nawawi', 'quran', 'riyadh', 'quran', 'hadith', 'quran', 'nawawi', 'quran', 'riyadh', 'quran', 'hadith']);
    expect(new Set(learnt).size).toBe(12);
  });

  it('goes on with what is left when one side ends, or is not chosen', () => {
    const only = { quran: [], nawawi: [1, 2], riyadh: [], hadith: [31] };
    expect(mixedPool(only)).toEqual([1, 31, 2]);
    expect(mixedPool({ quran: [quranId(1), quranId(2), quranId(3)], nawawi: [], riyadh: [], hadith: [31] }, undefined, new Set(), ['quran'])).toEqual([31, quranId(1), quranId(2), quranId(3)]);
  });
});
