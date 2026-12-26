/** The third stage's rules: pages by their letters, who came, months, who is behind, and the log's words. */
import { cameShare, isBehind, logWord, monthsBack, pagesDone, reportTotals, type ReportRow } from '../../src/domain/academyShine';

const row = (done: ReportRow['done'], came = { here: 0, late: 0, away: 0, excused: 0 }): ReportRow => ({ id: 'a', name: '', gender: 'm', circleId: '', phone: '', came, done, openDays: 0, azkarDays: 0, juz: [30] });

it('counts pages by what is in them, so portions of one page make one page', () => {
  // The first page of Al-Baqarah's second leaf: 2:6 to 2:16.
  const page = [{ kind: 'new' as const, from: [2, 6] as const, to: [2, 16] as const }];
  const thirds = [[6, 9], [10, 13], [14, 16]].map(([a, b]) => ({ kind: 'new' as const, from: [2, a] as const, to: [2, b] as const }));
  expect(pagesDone(row(thirds), 'new')).toBe(pagesDone(row(page), 'new'));
  expect(Math.abs(pagesDone(row(page), 'new') - 1)).toBeLessThanOrEqual(0.5);
  expect(pagesDone(row(page), 'review')).toBe(0);
  // The last juz is about twenty pages.
  expect(Math.abs(pagesDone(row([{ kind: 'new', from: [78, 1], to: [114, 6] }]), 'new') - 20)).toBeLessThan(4);
});

it('does not hold an excuse against anyone, and says nothing where nothing was written', () => {
  expect(cameShare({ here: 6, late: 1, away: 1, excused: 5 })).toBe(88);
  expect(cameShare({ here: 0, late: 0, away: 0, excused: 3 })).toBeNull();
  expect(reportTotals([row([], { here: 1, late: 0, away: 1, excused: 0 }), row([])])).toMatchObject({ students: 2, came: 50, juz: 2 });
});

it('goes back over the turn of the year', () => {
  expect(monthsBack('2027-02-03', 4)).toEqual(['2027-02', '2027-01', '2026-12', '2026-11']);
});

it('knows who is behind', () => {
  const now = 1_800_000_000;
  const t = { id: '', name: '', phone: '', active: true, students: 5, waiting: 0, oldest: 0, answered: 0, hours: 0, cameDays: 0, seenAt: now - 86400 };
  expect([isBehind(t, now), isBehind({ ...t, oldest: now - 3 * 86400 }, now), isBehind({ ...t, seenAt: 0 }, now), isBehind({ ...t, seenAt: 0, students: 0 }, now), isBehind({ ...t, seenAt: 0, active: false }, now)]).toEqual([false, true, true, false, false]);
});

it('tells each act in a word', () => {
  const w = (act: string, how = '') => logWord({ act, how });
  expect([w('POST requests/*', 'accept'), w('POST requests/*', 'decline'), w('POST students/*', 'gone'), w('POST staff/*', 'stop'), w('POST exams/*', 'repeat'), w('POST exams/*', 'mutqin'), w('POST something')]).toEqual(['accept', 'decline', 'dropStudent', 'stop', 'again', 'pass', 'other']);
});
