/** Running an academy from the app (Mohamed, 25 Dec): the rules its screens stand on. */
import type { Academy } from '../../src/domain/academy';
import { applyProblems, circlesFor, EMPTY_APPLY, FIND_ALL, findAcademies, findCount, inviteCode, letterOf, may, waLink, type CircleInfo } from '../../src/domain/academyManage';

const list: Academy[] = [
  { id: 'a', name: 'أكاديمية النور', place: 'السادات', kind: 'academy', country: 'EG', members: 12, rating: { stars: 47, raters: 9 } },
  { id: 'b', name: 'جمعية البر', place: 'طنطا', kind: 'charity', country: 'EG', members: 60, rating: { stars: 0, raters: 0 } },
  { id: 'c', name: 'حلقة الفرقان', place: 'الرياض', kind: 'circle', country: 'SA', members: 5, rating: { stars: 41, raters: 4 } },
  // From a server before the kinds: an academy like any other.
  { id: 'd', name: 'دار القرآن', place: '' },
];
const ids = (f: Partial<typeof FIND_ALL>) => findAcademies(list, { ...FIND_ALL, ...f }).map((a) => a.id);

it('finds by name, city, kind, country, students and stars, and sorts', () => {
  expect(ids({ query: 'فرقان' })).toEqual(['c']);
  expect(ids({ query: 'طنطا' })).toEqual(['b']);
  expect(ids({ kind: 'academy' }).sort()).toEqual(['a', 'd']);
  expect(ids({ country: 'EG' }).sort()).toEqual(['a', 'b']);
  expect(ids({ members: 10 }).sort()).toEqual(['a', 'b']);
  expect(ids({ stars: 45 })).toEqual(['a']);
  expect(ids({ sort: 'members' }).slice(0, 3)).toEqual(['b', 'a', 'c']);
  // One that wrote its students goes by them: its card shows that number.
  expect(findAcademies([{ ...list[0]!, registered: 300 }, list[1]!], { ...FIND_ALL, sort: 'members' }).map((a) => a.id)).toEqual(['a', 'b']);
  expect(ids({ sort: 'stars' }).slice(0, 2)).toEqual(['a', 'c']);
  expect(findCount({ ...FIND_ALL, kind: 'charity', stars: 30 })).toBe(2);
});

it('reads a code however it was typed or pasted', () => {
  expect(['FAJR23', 'fajr 23', 'https://sabil-elmomneen.org/join/fajr23', 'fa'].map(inviteCode)).toEqual(['FAJR23', 'FAJR23', 'FAJR23', 'FA']);
});

it('gives a manager all, a supervisor what he was handed, and a teacher nothing of it', () => {
  expect([may({ role: 'admin' }, 'academy'), may({ role: 'super', perms: ['students'] }, 'students'), may({ role: 'super', perms: ['students'] }, 'circles'), may({ role: 'super' }, 'students'), may({ role: 'teacher' }, 'students')]).toEqual([true, true, false, false, false]);
});

it('offers a student only the circles that suit him and have a place', () => {
  const c = (id: string, students: '' | 'm' | 'f', seats: number, count: number) => ({ id, students, seats, count }) as CircleInfo;
  expect(circlesFor([c('any', '', 0, 90), c('girls', 'f', 0, 0), c('full', 'm', 5, 5), c('one', 'm', 5, 4)], { gender: 'm' }).map((x) => x.id)).toEqual(['any', 'one']);
});

it('asks for what a request needs, step by step, and for a number only while it is not proved', () => {
  expect(applyProblems(EMPTY_APPLY, 0)).toEqual(['name', 'country', 'city']);
  expect(applyProblems(EMPTY_APPLY, 1, { code: '20', typed: '010' })).toEqual(['boss', 'phone']);
  expect(applyProblems({ ...EMPTY_APPLY, boss: 'محمود سالم' }, 1)).toEqual([]);
  expect([applyProblems(EMPTY_APPLY, 2), applyProblems(EMPTY_APPLY, 3)]).toEqual([[], []]);
});

it('knows the letter of a name, and writes to a number in WhatsApp', () => {
  expect(['أكاديمية الفرقان', 'جمعية البر', 'النور'].map(letterOf)).toEqual(['ف', 'ب', 'ن']);
  expect(waLink('+20 100', 'سلام')).toBe(`https://wa.me/20100?text=${encodeURIComponent('سلام')}`);
});
