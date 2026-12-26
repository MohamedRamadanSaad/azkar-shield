import { HADITHS, HADITH_CATEGORIES } from '../../src/data/hadeethenc';
import { buildIndex } from '../../src/domain/hadith';
import { mergeSettings } from '../../src/domain/settings';
import {
  cleanTrash,
  endToTrash,
  restoreProgram,
  TRASH_MAX,
  DEFAULT_TALIB,
  STAGE_SIZE,
  buildTest,
  cleanTalib,
  dueReviews,
  gapsOf,
  isRight,
  itemsOfStage,
  learn,
  matnOf,
  newLeft,
  changeProgram,
  programReminded,
  waitsToday,
  settleActive,
  shownStage,
  partsOf,
  passed,
  phaseOf,
  plusDays,
  poolOf,
  recordTest,
  reviewed,
  stageReviewed,
  wordsOf,
  type TalibState,
} from '../../src/domain/talib';

const index = buildIndex(HADITHS, HADITH_CATEGORIES);
const ROOTS = HADITH_CATEGORIES.filter((c) => !c.parent).map((c) => c.id);
const on = (over: Partial<TalibState> = {}): TalibState => ({ ...DEFAULT_TALIB, on: true, chapters: [5], perDay: 1, ...over });
/** A stage's ten, learned a day apart from the first of December. */
const ten = (s: TalibState, from = 0) =>
  Array.from({ length: STAGE_SIZE }, (_, i) => i).reduce((x, i) => learn(x, 1000 + from + i, plusDays('2026-12-01', i)), s);

describe('«طالب العلم»: which hadiths', () => {
  it('takes only the Prophet\'s words ﷺ in one quote, sound, and not too long a story around them', () => {
    expect(matnOf({ text: 'عن أبي هريرة رضي الله عنه قال: قال رسول الله ﷺ: «يسروا ولا تعسروا، وبشروا ولا تنفروا».', grade: 'صحيح' })).toBe('يسروا ولا تعسروا، وبشروا ولا تنفروا');
    // A companion's words, a weak grade, two quotes, too short: none of them.
    expect(matnOf({ text: 'عن عمر رضي الله عنه قال: «إنا كنا قوما أذلة فأعزنا الله بالإسلام».', grade: 'صحيح' })).toBeNull();
    expect(matnOf({ text: 'عن أنس قال: قال رسول الله ﷺ: «من سره أن يبسط له في رزقه».', grade: 'ضعيف' })).toBeNull();
    expect(matnOf({ text: 'قال النبي ﷺ: «أفشوا السلام بينكم» ثم قال: «أطعموا الطعام».', grade: 'صحيح' })).toBeNull();
    expect(matnOf({ text: 'قال النبي ﷺ: «الدين النصيحة».', grade: 'صحيح' })).toBeNull();
    // Reviewed (15 Dec): «مرفوعًا» alone, a companion describing him ﷺ, a grade for part of it, a verse inside.
    expect(matnOf({ text: 'عن أبي هريرة مرفوعًا: «من سره أن يبسط له في رزقه فليصل رحمه».', grade: 'صحيح' })).toBeNull();
    expect(matnOf({ text: 'عن عائشة قالت: «ما ضرب رسول الله ﷺ شيئًا قط بيده».', grade: 'صحيح' })).toBeNull();
    expect(matnOf({ text: 'قال رسول الله ﷺ: «لا يشربن أحد منكم قائما فمن نسي فليستقئ».', grade: 'صحيح، دون الجملة الأخيرة' })).toBeNull();
    expect(matnOf({ text: 'قال رسول الله ﷺ: «من نسي صلاة فليصلها إذا ذكرها {وأقم الصلاة لذكري}».', grade: 'صحيح' })).toBeNull();
    expect(matnOf({ text: 'سمعت رسول الله ﷺ يقول: «إن لكل أمة فتنة، وفتنة أمتي المال».', grade: 'صحيح' })).toBe('إن لكل أمة فتنة، وفتنة أمتي المال');
    expect(matnOf({ text: 'عن أنس عن النبي ﷺ قال: «يسروا ولا تعسروا، وبشروا ولا تنفروا».', grade: 'حسن لغيره' })).not.toBeNull();
  });

  it('finds hundreds in the encyclopedia, spread over the chosen topics in no order, without the ones already learned', () => {
    const all = poolOf(index, ROOTS, new Set());
    expect(all.length).toBeGreaterThan(200);
    const five = poolOf(index, [5], new Set());
    expect(five.length).toBeGreaterThan(60);
    // The first round of ten reaches from the topic's beginning to its end, and is not in the book's order (26 Dec).
    const book = index.inCategory(5).filter((h) => matnOf(h)).map((h) => h.id);
    const round = five.slice(0, 10).map((h) => book.indexOf(h.id));
    expect([...round].sort((a, b) => a - b)).not.toEqual(round);
    expect(Math.min(...round)).toBeLessThan(book.length / 10);
    expect(Math.max(...round)).toBeGreaterThanOrEqual((book.length * 9) / 10 - 1);
    // Several topics are one range: the first ten reach from the first topic to the end of the last.
    const pair = [5, ROOTS.find((r) => r !== 5 && !index.inCategory(5).some((h) => index.inCategory(r).includes(h)))!];
    const range: number[] = [];
    for (const c of pair) for (const h of index.inCategory(c)) if (matnOf(h) && !range.includes(h.id)) range.push(h.id);
    const two = poolOf(index, pair, new Set()).slice(0, 10).map((h) => range.indexOf(h.id));
    expect(Math.max(...two)).toBeGreaterThanOrEqual(range.length * 0.9 - 1);
    // Learning one leaves the rest of the order as it was.
    expect(poolOf(index, [5], new Set([five[0].id])).map((h) => h.id)).toEqual(five.slice(1).map((h) => h.id));
    // Another programme, another draw.
    expect(poolOf(index, [5], new Set(), 'b2').map((h) => h.id)).not.toEqual(five.map((h) => h.id));
  });
});

describe('«طالب العلم»: the days', () => {
  it('lets the day\'s number be learned, and the next ten begin by themselves after a stage\'s ten (Mohamed, 26 Dec)', () => {
    let s = on({ perDay: 2 });
    expect(newLeft(s, '2026-12-01')).toBe(2);
    s = learn(s, 1, '2026-12-01');
    expect(newLeft(s, '2026-12-01')).toBe(1);
    s = learn(learn(s, 1, '2026-12-01'), 2, '2026-12-01');
    expect(s.items).toHaveLength(2);
    expect(newLeft(s, '2026-12-01')).toBe(0);
    // The ten are in, their review and test still to come: the day's new lesson comes all the same.
    const full = ten(on());
    expect(newLeft(full, '2026-12-20')).toBe(1);
    expect(shownStage(full)).toBe(1);
    const next = learn(full, 99, '2026-12-20');
    expect(shownStage(next)).toBe(2);
    expect(itemsOfStage(next, 2).map((i) => i.id)).toEqual([99]);
    // The first ten keep their two review days and their test, beside the second ten.
    expect(phaseOf(next, '2026-12-20')).toEqual({ kind: 'review', done: 0 });
    expect(phaseOf(stageReviewed(stageReviewed(next, '2026-12-20'), '2026-12-21'), '2026-12-22')).toEqual({ kind: 'test' });
    // Nothing left to learn: no lesson waits.
    expect(newLeft({ ...full, finished: true }, '2026-12-20')).toBe(0);
  });

  it('brings a hadith back a day, three days and a week after, once each, even when late', () => {
    let s = learn(on(), 7, '2026-12-01');
    expect(dueReviews(s, '2026-12-01')).toHaveLength(0);
    expect(dueReviews(s, '2026-12-02')).toHaveLength(1);
    s = reviewed(s, 7, '2026-12-02');
    expect(dueReviews(s, '2026-12-03')).toHaveLength(0);
    expect(dueReviews(s, '2026-12-04')).toHaveLength(1);
    // Missed the third day: one review on the sixth covers it, the week brings it again.
    s = reviewed(s, 7, '2026-12-06');
    expect(dueReviews(s, '2026-12-07')).toHaveLength(0);
    expect(dueReviews(s, '2026-12-08')).toHaveLength(1);
  });

  it('goes learn → two review days → test; a pass gives the certificate and opens the next stage', () => {
    let s = ten(on());
    expect(phaseOf(on(), '2026-12-01').kind).toBe('learn');
    expect(phaseOf(s, '2026-12-11')).toEqual({ kind: 'review', done: 0 });
    s = stageReviewed(stageReviewed(s, '2026-12-11'), '2026-12-11');
    expect(phaseOf(s, '2026-12-11')).toEqual({ kind: 'review', done: 1 });
    s = stageReviewed(s, '2026-12-12');
    expect(phaseOf(s, '2026-12-12').kind).toBe('test');
    s = recordTest(s, 9, 10, [1003], '2026-12-12', 27);
    expect(s.certs).toEqual([{ stage: 1, day: '2026-12-12', score: 9, total: 10, no: 27 }]);
    expect(phaseOf(s, '2026-12-12').kind).toBe('learn');
    expect(itemsOfStage(s, 2)).toHaveLength(0);
    // The missed one comes back tomorrow.
    expect(dueReviews(s, '2026-12-13').map((i) => i.id)).toContain(1003);
  });

  it('after a miss: no test the same day, the missed ones to review, the test again tomorrow', () => {
    let s = stageReviewed(stageReviewed(ten(on()), '2026-12-11'), '2026-12-12');
    s = recordTest(s, 7, 10, [1000, 1001, 1002], '2026-12-12', 1);
    expect(s.certs).toHaveLength(0);
    expect(phaseOf(s, '2026-12-12')).toEqual({ kind: 'retry', from: '2026-12-13' });
    expect(phaseOf(s, '2026-12-13').kind).toBe('test');
    expect(passed({ score: 8, total: 10 })).toBe(true);
    expect(passed({ score: 7, total: 10 })).toBe(false);
  });

  it('keeps clean saved settings, and drops what is broken', () => {
    expect(mergeSettings({}).talib).toEqual(DEFAULT_TALIB);
    const s = cleanTalib({ on: true, perDay: 9, chapters: [5, 'x'], remind: ['fajr', 'noon'], items: [{ id: 3, learned: '2026-12-01', reviews: ['bad'] }, { id: 'x' }], name: 'ع'.repeat(99) });
    expect(s.perDay).toBe(1);
    expect(s.chapters).toEqual([5]);
    expect(s.remind).toEqual(['fajr']);
    expect(s.items).toEqual([{ id: 3, learned: '2026-12-01', reviews: [] }]);
    expect(s.name.length).toBeLessThanOrEqual(60);
  });
});

describe('«طالب العلم»: the test', () => {
  const stage = poolOf(index, ROOTS, new Set()).slice(0, 10).map((h) => ({ id: h.id, matn: matnOf(h)! }));

  it('asks one question a hadith, taking turns, the same for the same seed', () => {
    const q = buildTest(stage, 42);
    expect(q).toHaveLength(10);
    expect(new Set(q.map((x) => x.id)).size).toBe(10);
    expect(new Set(q.map((x) => x.kind))).toEqual(new Set(['fill', 'order', 'rest']));
    expect(buildTest(stage, 42)).toEqual(q);
  });

  it('asks in the stage\'s own order, going down each topic, and a retake may ask another way (21 Dec)', () => {
    for (const seed of [1, 2, 3, 42]) expect(buildTest(stage, seed).map((x) => x.id)).toEqual(stage.map((x) => x.id));
    const kinds = new Set([1, 2, 3, 4, 5, 6].map((seed) => buildTest(stage, seed)[0].kind));
    expect(kinds.size).toBeGreaterThan(1);
  });

  it('builds every question from the hadiths\' own words, with one right answer', () => {
    for (const seed of [1, 2, 3, 99]) {
      for (const q of buildTest(stage, seed)) {
        const matn = stage.find((x) => x.id === q.id)!.matn;
        if (q.kind === 'fill') {
          expect(`${q.before} ${q.answer} ${q.after}`.replace(/\s+/g, ' ').length).toBeGreaterThan(0);
          expect(matn).toContain(q.answer);
          expect(q.options.filter((o) => o === q.answer)).toHaveLength(1);
          expect(q.options).toHaveLength(4);
          // No option carries a mark or bracket cut from another hadith.
          for (const o of q.options) expect(o).not.toMatch(/[-()[\]{}«»،؟]/);
          expect(isRight(q, q.answer)).toBe(true);
        } else if (q.kind === 'rest') {
          expect(matn).toContain(q.answer);
          expect(q.options.filter((o) => o === q.answer)).toHaveLength(1);
          expect(isRight(q, q.options.find((o) => o !== q.answer) ?? '')).toBe(false);
        } else if (q.kind === 'order') {
          expect(q.parts.join(' ').replace(/\s+/g, ' ')).toBe(wordsOf(matn).join(' '));
          expect(q.shuffled.every((v, k) => v === k)).toBe(false);
          expect(isRight(q, q.parts.map((_, k) => k))).toBe(true);
          expect(isRight(q, q.shuffled)).toBe(q.shuffled.every((v, k) => q.parts[v] === q.parts[k]));
        }
      }
    }
  });

  it('counts a repeated part right in either place («خذوا عني، خذوا عني»)', () => {
    const q = { kind: 'order' as const, id: 1, parts: ['خذوا عني،', 'خذوا عني،', 'قد جعل الله لهن سبيلا'], shuffled: [2, 1, 0] };
    expect(isRight(q, [1, 0, 2])).toBe(true);
    expect(isRight(q, [2, 0, 1])).toBe(false);
  });

  it('splits into three or four parts, and blanks two or three meaningful words while memorising', () => {
    const p = partsOf('يسروا ولا تعسروا، وبشروا ولا تنفروا، وتطاوعوا ولا تختلفوا');
    expect(p).toEqual(['يسروا ولا تعسروا،', 'وبشروا ولا تنفروا،', 'وتطاوعوا ولا تختلفوا']);
    const g = gapsOf('لا يدخل الجنة قاطع رحم');
    expect(g).toHaveLength(2);
    expect(g.map((i) => wordsOf('لا يدخل الجنة قاطع رحم')[i])).not.toContain('لا');
  });
});

describe('«طالب العلم»: «المهملات» of «برامجي» (Mohamed, 21 Dec)', () => {
  const D = DEFAULT_TALIB;
  const a = { ...D, id: 'main', on: true, title: 'الأول' };
  const b = { ...D, id: 'x1', on: true, title: 'برنامج الأسرة', items: [{ id: 7, learned: '2026-12-01', reviews: [] }] };

  it('settings saved before the bin load with it empty, and odd entries are dropped', () => {
    expect(mergeSettings({ talib: a }).talibTrash).toEqual([]);
    expect(mergeSettings({ talibTrash: 'x' }).talibTrash).toEqual([]);
    const kept = mergeSettings({ talibTrash: [{ program: b, endedAt: 5 }, { program: b }, null, { endedAt: 3 }] }).talibTrash;
    expect(kept).toHaveLength(1);
    expect(kept[0].program.title).toBe('برنامج الأسرة');
    expect(cleanTrash(Array.from({ length: TRASH_MAX + 5 }, (_, i) => ({ program: b, endedAt: i })))).toHaveLength(TRASH_MAX);
  });

  it('ending moves the programme whole into the bin, newest first', () => {
    const r = endToTrash(a, [b], [{ program: { ...D, id: 'old' }, endedAt: 1 }], 'x1', 99);
    expect(r.talibPrograms).toEqual([]);
    expect(r.talib.id).toBe('main');
    expect(r.talibTrash.map((e) => [e.program.id, e.endedAt])).toEqual([['x1', 99], ['old', 1]]);
    expect(r.talibTrash[0].program.items).toHaveLength(1);
    // The open one: the next opens, as before.
    const r2 = endToTrash(a, [b], [], 'main', 50);
    expect(r2.talib.id).toBe('x1');
    expect(r2.talibTrash[0].program.title).toBe('الأول');
  });

  it('restoring brings it back as it was; the empty programme left after ending all gives way', () => {
    const r = restoreProgram(a, [], [{ program: b, endedAt: 9 }], 0);
    expect(r.talib.id).toBe('main');
    expect(r.talibPrograms).toEqual([b]);
    expect(r.talibTrash).toEqual([]);
    const ended = endToTrash(a, [], [], 'main', 9);
    expect(ended.talib.on).toBe(false);
    const back = restoreProgram(ended.talib, ended.talibPrograms, ended.talibTrash, 0);
    expect(back.talib).toEqual(a);
    expect(back.talibPrograms).toEqual([]);
  });

  it('a restored programme whose id was taken meanwhile gets a new one; a full list restores nothing', () => {
    const r = restoreProgram(a, [b], [{ program: { ...b, title: 'قديم' }, endedAt: 1000 }], 0);
    expect(r.talibPrograms).toHaveLength(2);
    expect(new Set([r.talib.id, ...r.talibPrograms.map((p) => p.id)]).size).toBe(3);
    const nine = Array.from({ length: 9 }, (_, i) => ({ ...D, id: `p${i}` }));
    const full = restoreProgram(a, nine, [{ program: b, endedAt: 1 }], 0);
    expect(full.talibPrograms).toHaveLength(9);
    expect(full.talibTrash).toHaveLength(1);
  });
});

describe('which programme a reminder opens (Mohamed, 26 Dec: it opened the page of one he had not finished making)', () => {
  const today = '2026-12-26';
  const running = on({ id: 'main', items: [{ id: 1, learned: '2026-12-20', reviews: ['2026-12-21', '2026-12-24'] }] });
  const draft = { ...DEFAULT_TALIB, id: 'k9', title: 'برنامج الأسرة', guided: true };

  it('opens the running one, never the unfinished one', () => {
    expect(programReminded(draft, [running], today)).toEqual({ open: 'program', id: 'main' });
    // One done today, one still waiting: the waiting one.
    const other = on({ id: 'b2', items: [{ id: 5, learned: today, reviews: [] }] });
    expect(programReminded(other, [draft, running], today)).toEqual({ open: 'program', id: 'main' });
    // Two waiting: the list. None running: home, not the page that makes one.
    expect(programReminded(running, [on({ id: 'b3' })], today)).toEqual({ open: 'list' });
    // A reminder that names its programme opens it, whatever else waits.
    expect(programReminded(running, [on({ id: 'b3' })], today, false, 'b3')).toEqual({ open: 'program', id: 'b3' });
    expect(programReminded(running, [draft], today, false, 'k9')).toEqual({ open: 'program', id: 'main' });
    // A change meant for one touches no other, open or waiting.
    const ch = changeProgram(running, [other, draft], 'b2', (p) => ({ ...p, title: 'x' }));
    expect([ch.talib, ch.talibPrograms[0].title, ch.talibPrograms[1]]).toEqual([running, 'x', draft]);
    expect(programReminded(draft, [], today)).toEqual({ open: 'home' });
    expect(programReminded(DEFAULT_TALIB, [], today, true)).toEqual({ open: 'home' });
  });

  it('gives way to the running one once left, and keeps the unfinished one in «برامجي»', () => {
    const next = settleActive(draft, [running])!;
    expect(next.talib.id).toBe('main');
    expect(next.talibPrograms.map((p) => p.id)).toEqual(['k9']);
    expect(settleActive(running, [draft])).toBeNull();
    expect(settleActive(draft, [])).toBeNull();
  });

  it('waits for nothing in an unfinished programme, nor in one whose lessons are all learned', () => {
    expect(waitsToday(draft, today)).toBe(false);
    expect(waitsToday(running, today)).toBe(true);
    expect(waitsToday({ ...running, finished: true }, today)).toBe(false);
  });
});
