/** The second stage of the academies: attendance, the timetable, the plan and who is drifting away. */
import { classDays, cleanClasses, firstMarks, holidayOn, lostWhy, nextState, planItems, PLAN_MOST, type PlanChoice } from '../../src/domain/academyFollow';
import { ayahIndex } from '../../src/domain/wird';
import { validRange } from '../../src/domain/academy';
import { SURAS } from '../../src/data/quranMeta';

const base: PlanChoice = { from: [78, 1], way: 'down', amount: 1, days: [0, 2, 4], weeks: 4, review: 2 };
const today = '2026-12-26'; // a Saturday
const news = (c: PlanChoice) => planItems(c, today).filter((x) => x.kind === 'new');

it('turns one press into the next state, and starts with everybody here', () => {
  expect(['here', 'late', 'away', 'excused'].map((x) => nextState(x as 'here'))).toEqual(['late', 'away', 'excused', 'here']);
  const row = { name: '', gender: 'm' as const, awayRun: 0, phone: '' };
  expect(firstMarks([{ id: 'a', state: '', ...row }, { id: 'b', state: 'away', ...row }])).toEqual({ a: 'here', b: 'away' });
});

it('leaves the holidays out of the timetable', () => {
  expect(classDays([0, 2], [], today, 8)).toEqual(['2026-12-27', '2026-12-29']);
  const off = [{ from: '2026-12-28', to: '2026-12-30' }];
  expect(classDays([0, 2], off, today, 8)).toEqual(['2026-12-27']);
  expect([holidayOn(off, '2026-12-30'), holidayOn(off, '2026-12-31')]).toEqual([off[0], null]);
});

describe('the plan', () => {
  it('follows on without a gap, one portion a day, on the chosen days', () => {
    const all = news(base);
    expect(all.length).toBe(12);
    expect(all[0]).toMatchObject({ from: [78, 1], due: '2026-12-27' });
    all.slice(1).forEach((x, i) => expect(ayahIndex(...x.from)).toBe(ayahIndex(...all[i].to) + 1));
    expect(new Set(all.map((x) => x.due)).size).toBe(12);
    for (const x of planItems(base, today)) expect([x, validRange(x.from, x.to)]).toEqual([x, true]);
  });
  it('never runs over a sura, and leaves no crumb of it', () => {
    for (const amount of [0.25, 0.5, 1, 2] as const)
      for (const x of news({ ...base, from: [2, 1], amount, weeks: 12 })) {
        expect(x.from[0]).toBe(x.to[0]);
        const left = SURAS[x.to[0] - 1].ayas - x.to[1];
        expect(left === 0 || left >= 1).toBe(true);
      }
  });
  it('goes up through the short suras, each from its start', () => {
    const all = news({ ...base, from: [114, 1], way: 'up' });
    expect(all.slice(0, 4).map((x) => [x.from, x.to])).toEqual([[[114, 1], [114, 6]], [[113, 1], [113, 5]], [[112, 1], [112, 4]], [[111, 1], [111, 5]]]);
    const last = news({ ...base, from: [2, 280], way: 'up', amount: 2, weeks: 12 });
    expect(last.at(-1)!.from[0]).toBe(1);
  });
  it('revises what stands together before the new, and nothing on the first day', () => {
    const items = planItems(base, today);
    expect(items[0].kind).toBe('new');
    expect(items[1]).toMatchObject({ kind: 'review', from: items[0].from, to: items[0].to });
    const [a, b] = news(base);
    expect(items[3]).toMatchObject({ kind: 'review', from: a.from, to: b.to });
    // Going up, the sura before is another place in the mushaf: only the last one is revised.
    const up = planItems({ ...base, from: [114, 1], way: 'up' }, today).filter((x) => x.kind === 'review');
    expect(up[1]).toMatchObject({ from: [113, 1], to: [113, 5] });
  });
  it('ends with the Quran, and never sends more than the server takes', () => {
    expect(news({ ...base, from: [114, 1] })).toHaveLength(1);
    expect(planItems({ ...base, from: [2, 1], days: [0, 1, 2, 3, 4, 5, 6], weeks: 20 }, today).length).toBeLessThanOrEqual(PLAN_MOST);
  });
});

it('says why a student is drifting away', () => {
  const now = 1_800_000_000;
  const old = { decidedAt: now - 30 * 86400 };
  expect(lostWhy({ ...old, lastOpen: today, awayRun: 0, waitingSince: '' }, today, now)).toEqual([]);
  expect(lostWhy({ ...old, lastOpen: '2026-12-10', awayRun: 3, waitingSince: '2026-12-01' }, today, now)).toEqual(['away', 'wird', 'open']);
  expect(lostWhy({ ...old, lastOpen: '', awayRun: 1, waitingSince: '2026-12-25' }, today, now)).toEqual(['open']);
  // Accepted this week: he has had no time to open it.
  expect(lostWhy({ decidedAt: now - 86400, lastOpen: '' }, today, now)).toEqual([]);
  // A server before this stage says nothing.
  expect(lostWhy(old, today, now)).toEqual([]);
});

it('keeps only class times it can read', () => {
  expect(cleanClasses(null)).toEqual([]);
  expect(cleanClasses([{ name: 'الفجر', days: [0, 9], time: '05:30', off: [{ from: '2026-12-28', to: 'x' }] }, { name: 'x', days: [], time: '25:00' }, null])).toEqual([{ id: '', name: 'الفجر', days: [0], time: '05:30', off: [] }]);
});
