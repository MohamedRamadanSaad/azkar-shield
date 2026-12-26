/** The winners, the jabr's rule, the names, and when the next class is (Mohamed, 26 and 27 Dec 2026). */
import { finishedAs, firstName, tenthsOf, winnersOf } from '../../src/domain/academy';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { SessionRecord } from '../../src/domain/stats';
import { CLASS_MIN, nextMeet } from '../../src/ui/academy/next';

const row = (id: string, quran: number | null, total: number) => ({ id, quran, total });

it('gives equal totals one place, and none to who was not heard', () => {
  const rows = [row('a', 700, 900), row('b', 700, 950), row('c', 700, 950), row('d', null, 990), row('e', 0, 0), row('f', 600, 800)];
  expect(winnersOf(rows, 3, true).map((x) => [x.row.id, x.place])).toEqual([['b', 1], ['c', 1], ['a', 3]]);
  // A contest with no recitation in it: nobody waits for a mark.
  expect(winnersOf(rows, 1, false).map((x) => x.row.id)).toEqual(['d']);
});

it('reads a mark as it is written in either digits, ten at most', () => {
  expect(['1', '١', '1.5', '١٫٥', '0,5', '10', '0'].map(tenthsOf)).toEqual([10, 10, 15, 15, 5, 100, 0]);
  expect(['', '10.1', '11', '-1', 'x', '1.55'].map(tenthsOf)).toEqual([null, null, null, null, null, null]);
});

it('calls him by his first name, though it is of two words', () => {
  expect(['أنس محمد علي', 'عبد الله محمد', 'عبدالله محمد', 'أبو بكر حسن', 'نور الدين علي', 'أنس'].map(firstName)).toEqual(['أنس', 'عبد الله', 'عبدالله', 'أبو بكر', 'نور الدين', 'أنس']);
});

it('says why finished azkar do not count', () => {
  const times = computeDayTimes(new Date(2026, 11, 27), DEFAULT_SETTINGS.location);
  const at = (ms: number, took: number | null): SessionRecord => ({ day: '2026-12-27', kind: 'm', done: 27, total: 27, essentialDone: 7, taps: 90, completedAt: ms, startedAt: took === null ? null : ms - took });
  const inTime = times.fajr.getTime() + 20 * 60_000;
  expect(finishedAs(at(inTime, 10 * 60_000), times)).toBeNull();
  expect(finishedAs(at(inTime, 20_000), times)).toBe('quick');
  expect(finishedAs(at(times.dhuhr.getTime(), 10 * 60_000), times)).toBe('late');
  expect(finishedAs({ ...at(0, null), completedAt: null }, times)).toBeNull();
  expect(finishedAs(undefined, times)).toBeNull();
});

it('finds the next class, or the one that is on, past the holidays', () => {
  // Sunday the 27th of December 2026.
  const now = new Date(2026, 11, 27, 10, 0);
  const fajr = { id: 'a', days: [0, 2], time: '05:30' };
  const noon = { id: 'b', days: [0], time: '12:00' };
  expect(nextMeet([fajr, noon], [], now)).toMatchObject({ circle: { id: 'b' }, day: '2026-12-27', on: false });
  expect(nextMeet([fajr], [], now)).toMatchObject({ day: '2026-12-29', on: false });
  expect(nextMeet([noon], [], new Date(2026, 11, 27, 12, 20))).toMatchObject({ on: true });
  expect(nextMeet([noon], [], new Date(2026, 11, 27, 12, CLASS_MIN + 1))).toMatchObject({ day: '2027-01-03', on: false });
  expect(nextMeet([fajr], [{ id: 'h', name: 'عيد', from: '2026-12-28', to: '2026-12-30' }], now)).toMatchObject({ day: '2027-01-03' });
  expect(nextMeet([{ days: [], time: '' }], [], now)).toBeNull();
});
