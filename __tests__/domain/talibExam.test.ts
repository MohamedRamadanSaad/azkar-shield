/** The test as Mohamed set it, 26 Dec 2026. */
import { HADITHS, HADITH_CATEGORIES } from '../../src/data/hadeethenc';
import { buildIndex } from '../../src/domain/hadith';
import { DEFAULT_TALIB, isRight, matnOf, passed, poolOf, wordsOf, type TalibState, type TestItem } from '../../src/domain/talib';
import { EXAM_FIRST, EXAM_NEXT, EXAM_STEP, buildExam, examItems, examPlan } from '../../src/domain/talibExam';
import { kindOf, quranId } from '../../src/domain/talibSources';

const index = buildIndex(HADITHS, HADITH_CATEGORIES);
const roots = [...new Set(HADITH_CATEGORIES.map((c) => c.id))];
const hadiths = poolOf(index, roots, new Set()).slice(0, 60).map((h) => ({ id: h.id, matn: matnOf(h)! }));
const verses: TestItem[] = Array.from({ length: 40 }, (_, i) => ({ id: quranId(100 + i * 10), matn: `آية ${i}`, tafsir: `تفسير الآية ${i}`, choices: [100 + i * 10, 101 + i * 10, 102 + i * 10, 103 + i * 10, 104 + i * 10] }));
const items = new Map<number, TestItem>([...hadiths, ...verses].map((x) => [x.id, x]));
const H = hadiths.map((h) => h.id);
const V = verses.map((v) => v.id);
const isVerse = (id: number) => kindOf(id) === 'quran';
const mix = (from: number, n: number) => Array.from({ length: n / 2 }, (_, i) => [V[from + i], H[from + i]]).flat();
const SEEDS = [1, 2, 3, 1007, 2026];

describe('which lessons are asked', () => {
  it('asks fifteen in the first stage, harder every five, half Quran and half hadith, none twice in one five', () => {
    for (const seed of SEEDS) {
      const plan = examPlan(mix(0, 10), [], seed);
      expect(plan).toHaveLength(EXAM_FIRST);
      expect(plan.map((x) => x.level)).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3]);
      const q = plan.filter((x) => isVerse(x.id)).length;
      expect([7, 8]).toContain(q);
      for (let l = 0; l < 3; l++) expect(new Set(plan.slice(l * 5, l * 5 + 5).map((x) => x.id)).size).toBe(5);
      // Every one of the ten is asked before any is asked again.
      expect(new Set(plan.slice(0, 10).map((x) => x.id)).size).toBe(10);
      expect(examPlan(mix(0, 10), [], seed)).toEqual(plan);
    }
  });

  it('asks twenty from the second stage: twelve of its own and eight from before, in every five three and two', () => {
    for (const seed of SEEDS) {
      const now = mix(10, 10);
      const before = mix(0, 10);
      const plan = examPlan(now, before, seed);
      expect(plan).toHaveLength(EXAM_NEXT);
      expect(plan.at(-1)!.level).toBe(4);
      for (let l = 0; l < 4; l++) {
        const five = plan.slice(l * EXAM_STEP, (l + 1) * EXAM_STEP);
        expect(five.filter((x) => now.includes(x.id))).toHaveLength(3);
        expect(five.filter((x) => before.includes(x.id))).toHaveLength(2);
      }
      expect(plan.filter((x) => isVerse(x.id))).toHaveLength(10);
      // Far along, the earlier ones asked are spread over all of them.
      expect(new Set(examPlan(mix(30, 10), mix(0, 30), seed).filter((x) => !mix(30, 10).includes(x.id)).map((x) => x.id)).size).toBe(8);
    }
  });

  it('takes what there is of one kind, and asks fewer when few are learned, each at most twice', () => {
    expect(examPlan(H.slice(0, 10), [], 3).every((x) => !isVerse(x.id))).toBe(true);
    const lop = examPlan([V[0], ...H.slice(0, 9)], [], 3);
    expect(lop).toHaveLength(15);
    expect(lop.filter((x) => isVerse(x.id))).toHaveLength(2);
    const few = examPlan(mix(0, 4), [], 3);
    expect(few).toHaveLength(8);
    for (const id of mix(0, 4)) expect(few.filter((x) => x.id === id)).toHaveLength(2);
    expect(examPlan([], [], 3)).toEqual([]);
  });

  it('is the stage’s test once its ten are in, and a practice before; a pass is twelve of fifteen, sixteen of twenty', () => {
    const with_ = (n: number, certs = 0): TalibState => ({ ...DEFAULT_TALIB, on: true, items: mix(0, 40).slice(0, n).map((id) => ({ id, learned: '2026-12-01', reviews: [] })), certs: Array.from({ length: certs }, (_, i) => ({ stage: i + 1, day: '2026-12-02', score: 15, total: 15, no: i })) });
    expect(examItems(with_(6), '2026-12-20')).toEqual({ practice: true, current: mix(0, 40).slice(0, 6), earlier: [] });
    expect(examItems(with_(13), '2026-12-20')).toEqual({ practice: false, current: mix(0, 40).slice(0, 10), earlier: [] });
    expect(examItems(with_(13, 1), '2026-12-20')).toEqual({ practice: true, current: mix(0, 40).slice(10, 13), earlier: mix(0, 40).slice(0, 10) });
    expect(examItems(with_(20, 1), '2026-12-20')).toMatchObject({ practice: false, earlier: mix(0, 40).slice(0, 10) });
    expect([passed({ score: 12, total: 15 }), passed({ score: 11, total: 15 }), passed({ score: 16, total: 20 }), passed({ score: 15, total: 20 })]).toEqual([true, false, true, false]);
  });
});

describe('the questions', () => {
  const inOrder = (matn: string) => wordsOf(matn).join(' ');
  it('asks each level its own way, from the hadiths’ own words, with one right answer', () => {
    for (const seed of SEEDS) {
      const plan = examPlan(mix(10, 10), mix(0, 10), seed);
      const qs = buildExam(plan, items, seed);
      expect(qs.map((q) => q.id)).toEqual(plan.map((x) => x.id));
      expect(buildExam(plan, items, seed)).toEqual(qs);
      qs.forEach((q, i) => {
        const { level } = plan[i];
        const own = items.get(q.id)!;
        if (q.kind === 'meaning') {
          expect(q.tafsir).toBe(own.tafsir);
          expect(q.options).toHaveLength({ 1: 3, 2: 3, 3: 4, 4: 5 }[level]);
          expect(new Set(q.options).size).toBe(q.options.length);
          expect(q.options.filter((o) => o === q.answer)).toEqual([String(own.choices![0])]);
          // The easy ones are far apart; the others are neighbours.
          const near = q.options.filter((o) => own.choices!.includes(Number(o))).length;
          expect(near).toBe(level === 1 ? 1 : q.options.length);
        } else if (q.kind === 'fill') {
          expect([q.before, q.answer, q.after].filter(Boolean).join(' ')).toBe(inOrder(own.matn));
          for (const o of q.options) expect(o).not.toMatch(/[-()[\]{}«»،؟]/);
          expect(q.options.filter((o) => o === q.answer)).toHaveLength(1);
        } else if (q.kind === 'rest') {
          expect(`${q.start} ${q.answer}`).toBe(inOrder(own.matn));
          expect(q.options.filter((o) => o === q.answer)).toHaveLength(1);
          expect(q.options.length).toBeGreaterThanOrEqual(3);
          for (const o of q.options) expect(wordsOf(o).length).toBeLessThanOrEqual(20);
          if (level === 4) expect(wordsOf(q.start).length).toBeLessThanOrEqual(4);
        } else {
          expect(q.parts.join(' ').replace(/\s+/g, ' ')).toBe(inOrder(own.matn));
          expect(q.shuffled.every((v, k) => v === k)).toBe(false);
          expect(isRight(q, q.parts.map((_, k) => k))).toBe(true);
        }
      });
      expect(qs.filter((q, i) => plan[i].level === 1 && q.kind !== 'meaning').every((q) => q.kind === 'fill')).toBe(true);
      expect(qs.filter((q, i) => plan[i].level === 3 && q.kind !== 'meaning').every((q) => q.kind === 'order')).toBe(true);
    }
  });

  it('never asks a question with nothing to choose among', () => {
    const two = [{ id: H[0], level: 1 as const }, { id: V[0], level: 1 as const }];
    for (const q of buildExam(two, new Map([[H[0], { id: H[0], matn: 'الدين النصيحة' }], [V[0], items.get(V[0])!]]), 1)) if (q.kind !== 'order') expect(q.options.length).toBeGreaterThanOrEqual(3);
  });
});
