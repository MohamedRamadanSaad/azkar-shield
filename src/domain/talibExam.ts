/**
 * The test of «طالب العلم» as Mohamed set it (26 Dec 2026): nobody chooses his own test. Fifteen
 * questions in the first stage and twenty from the second on, harder every five; half of them Quran and
 * half hadith when the programme has both; from the second stage 60% from the stage's own lessons and
 * 40% from those before it.
 */
import { STAGE_SIZE, bare, currentStage, itemsOfStage, partsOf, phaseOf, pickWord, plain, rng, shuffle, skipWord, wordsOf, type Question, type TalibState, type TestItem } from './talib';
import { kindOf } from './talibSources';

export const EXAM_FIRST = 15;
export const EXAM_NEXT = 20;
/** The questions of one level of difficulty. */
export const EXAM_STEP = 5;
/** Of each five, those from earlier stages. */
export const EXAM_OLD = 2;
/** A lesson is asked at most this many times, each time at another level. */
export const EXAM_TIMES = 2;

export type ExamLevel = 1 | 2 | 3 | 4;
export interface ExamSlot {
  readonly id: number;
  readonly level: ExamLevel;
}

/**
 * What is reviewed and asked now. The stage's test, when it is open: its ten, and all before them. Until
 * then a practice of what is learned so far, with no certificate.
 */
export function examItems(s: TalibState, today: string): { readonly practice: boolean; readonly current: number[]; readonly earlier: number[] } {
  const stage = currentStage(s);
  const practice = phaseOf(s, today).kind !== 'test';
  const ids = (x: readonly { id: number }[]) => x.map((i) => i.id);
  return { practice, current: ids(practice ? s.items.slice((stage - 1) * STAGE_SIZE) : itemsOfStage(s, stage)), earlier: ids(s.items.slice(0, (stage - 1) * STAGE_SIZE)) };
}
/** A practice waits for this many lessons, enough to choose among. */
export const PRACTICE_FROM = 4;

/** Hands out lessons, a verse then a hadith, each once before any comes again. */
function dealer(ids: readonly number[], r: () => number) {
  const queues = [ids.filter((id) => kindOf(id) === 'quran'), ids.filter((id) => kindOf(id) !== 'quran')].map((side) => Array.from({ length: EXAM_TIMES }, () => shuffle(side, r)).flat());
  let turn = 0;
  /** The next lesson, not one of `taken` (this five's) as long as another can be had. */
  return (taken: ReadonlySet<number>): number | undefined => {
    for (const fresh of [true, false])
      for (const side of [turn, 1 - turn]) {
        const at = queues[side].findIndex((id) => !fresh || !taken.has(id));
        if (at < 0) continue;
        turn = 1 - side;
        return queues[side].splice(at, 1)[0];
      }
    return undefined;
  };
}

/**
 * The lessons asked and how hard, in order: `current` are the stage's own, `earlier` those of the stages
 * before it. Fewer questions only when there are not enough lessons (each at most twice).
 */
export function examPlan(current: readonly number[], earlier: readonly number[], seed: number): ExamSlot[] {
  const r = rng(seed);
  const total = earlier.length ? EXAM_NEXT : EXAM_FIRST;
  const now = dealer(current, r);
  const before = dealer(earlier, r);
  const out: ExamSlot[] = [];
  while (out.length < total) {
    const level = (Math.floor(out.length / EXAM_STEP) + 1) as ExamLevel;
    const taken = new Set<number>();
    const five: number[] = [];
    const take = (d: ReturnType<typeof dealer>, n: number) => {
      for (let i = 0; i < n && five.length < EXAM_STEP; i++) {
        const id = d(taken);
        if (id === undefined) return;
        taken.add(id);
        five.push(id);
      }
    };
    take(now, earlier.length ? EXAM_STEP - EXAM_OLD : EXAM_STEP);
    take(before, EXAM_OLD);
    // One side ran out: the other makes up the five.
    take(now, EXAM_STEP);
    take(before, EXAM_STEP);
    if (!five.length) break;
    out.push(...shuffle(five, r).map((id) => ({ id, level })));
    if (five.length < EXAM_STEP) break;
  }
  return out;
}

/** The longest ending offered as a choice, in words. */
const ENDING_WORDS = 20;

/** How many verses are offered for a tafsir, by level. */
const VERSES_AT: Readonly<Record<ExamLevel, number>> = { 1: 3, 2: 3, 3: 4, 4: 5 };

/**
 * The questions of a plan. A hadith: 1 the missing word among three, 2 how it ends, 3 its parts in order,
 * 4 how it goes on from its first words alone. A verse is asked by its التفسير الميسر, whole, among whole
 * verses (Islamic review, 16 Dec): 1 among the programme's other verses, 2 among its neighbours, 3 and 4
 * among more of them.
 */
export function buildExam(plan: readonly ExamSlot[], items: ReadonlyMap<number, TestItem>, seed: number): Question[] {
  const r = rng(seed + 1);
  const asked = plan.filter((s) => items.has(s.id));
  const all = [...items.values()];
  const hadiths = all.filter((x) => x.tafsir === undefined);
  const verses = all.filter((x) => x.tafsir !== undefined && x.choices?.length);
  const allWords = [...new Map(hadiths.flatMap((h) => wordsOf(h.matn).filter((w) => plain(w) && bare(w).length >= 3 && !skipWord(bare(w)))).map((w) => [bare(w), w])).entries()];
  const cutAt = (words: readonly string[], level: ExamLevel) => (level === 4 ? Math.max(2, Math.min(4, Math.floor(words.length / 3))) : Math.max(2, Math.floor(words.length / 2)));
  const ask = ({ id, level }: ExamSlot): Question | null => {
    const h = items.get(id)!;
    if (h.tafsir !== undefined && h.choices?.length) {
      const own = h.choices[0];
      // The first level: far verses, the other lessons' own; the neighbours fill in when there are not enough.
      const far = level === 1 ? shuffle(verses.filter((x) => x.id !== id && x.choices![0] !== own && x.tafsir !== h.tafsir).map((x) => x.choices![0]), r) : [];
      const options = [...new Set([own, ...far, ...h.choices.slice(1)])].slice(0, VERSES_AT[level]);
      return { kind: 'meaning', id, tafsir: h.tafsir, answer: String(own), options: shuffle(options.map(String), r) };
    }
    const words = wordsOf(h.matn);
    const fill = (n: number): Question | null => {
      const at = pickWord(words);
      if (at < 0) return null;
      const answer = words[at];
      const others = shuffle(allWords.filter(([b]) => b !== bare(answer)).map(([, w]) => w), r).slice(0, n - 1);
      return others.length === n - 1 ? { kind: 'fill', id, before: words.slice(0, at).join(' '), after: words.slice(at + 1).join(' '), answer, options: shuffle([answer, ...others], r) } : null;
    };
    const order = (): Question | null => {
      const parts = partsOf(h.matn);
      if (parts.length < 3) return null;
      let shuffled = shuffle(parts.map((_, k) => k), r);
      if (shuffled.every((v, k) => v === k)) shuffled = [...shuffled.slice(1), shuffled[0]];
      return { kind: 'order', id, parts, shuffled };
    };
    const rest = (max: number): Question | null => {
      const ending = (m: string) => wordsOf(m).slice(cutAt(wordsOf(m), level)).join(' ');
      const answer = ending(h.matn);
      const others = shuffle([...new Set(hadiths.filter((x) => x.id !== id).map((x) => ending(x.matn)).filter((e) => e && !/[-()[\]{}]/.test(e) && bare(e) !== bare(answer) && wordsOf(e).length <= max))], r).slice(0, 3);
      return answer && wordsOf(answer).length <= max && others.length >= 2 ? { kind: 'rest', id, start: words.slice(0, cutAt(words, level)).join(' '), answer, options: shuffle([answer, ...others], r) } : null;
    };
    // An ending longer than this is a page to read, not a choice: another kind is asked instead when there is one.
    const short = () => rest(ENDING_WORDS);
    const tries = [...(level === 1 ? [() => fill(3), short, order] : level === 2 ? [short, () => fill(4), order] : level === 3 ? [order, short, () => fill(4)] : [short, order, () => fill(4)]), () => rest(Infinity)];
    for (const t of tries) {
      const q = t();
      if (q) return q;
    }
    // Too short for parts, with too few others to choose among: not asked.
    return null;
  };
  return asked.map(ask).filter((q): q is Question => !!q);
}
