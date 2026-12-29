/** «فروع المسابقة» and «الورد من كتاب» (Mohamed, 29 Dec 2026). */
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { byContest, mayEnter, type Contest, type Me, type StaffContest, type StudentHome } from '../../src/domain/academy';
import { firstPart, heldVerses, JAZARIYYA_ID, measureOf, TUHFA_ID, validPart, versesIn, WARAQAT_ID, type BookPart } from '../../src/domain/bookPart';
import { cleanIndex } from '../../src/domain/library';
import { dateKey } from '../../src/domain/sessions';
import { academyText as A } from '../../src/i18n/academy';
import { httpAcademyApi } from '../../src/services/academyApi';
import { demoAcademyApi } from '../../src/services/academyDemo';
import { AcademyScreen } from '../../src/ui/academy/AcademyScreen';
import { academy } from '../../src/ui/academy/store';
import type { AcademyNav, AcademyView } from '../../src/ui/academy/views';
import { setLibrary } from '../../src/ui/library/useLibrary';
import { at, renderWithApp } from '../helpers';

const clock = () => at(16, 0);
const today = dateKey(clock());
const press = (id: string) => act(async () => void fireEvent.press(screen.getByTestId(id)));
const type = (id: string, text: string) => act(async () => void fireEvent.changeText(screen.getByTestId(id), text));
const see = (id: string) => waitFor(() => expect(screen.getByTestId(id)).toBeTruthy());
const off = (id: string) => screen.getByTestId(id).props.accessibilityState?.disabled === true;
const nav: jest.Mocked<AcademyNav> = { go: jest.fn(), back: jest.fn(), home: jest.fn(), openMushaf: jest.fn(), openBook: jest.fn(), openAzkar: jest.fn() };
const BOOKS = cleanIndex({ books: [
  { id: 1880, lib: 'mutun', title: 'العقيدة الواسطية', by: 'ابن تيمية', kind: 'text', ver: 1, toc: [['المقدمة'], ['فصل'], ['خاتمة']] },
  { id: TUHFA_ID, lib: 'mutun', title: 'تحفة الأطفال', by: 'الجمزوري', kind: 'pages', n: 13, ver: 1, toc: [['المقدمة', 1]] },
  { id: 2388, lib: 'fiqh', title: 'ثلاثة الأصول', by: 'محمد بن عبد الوهاب', kind: 'pages', n: 21, ver: 1, toc: [['المقدمة', 1]] },
] })!;
const TUHFA: BookPart = { id: TUHFA_ID, name: 'تحفة الأطفال', unit: 'v', from: 2, to: 4 };

type Api = ReturnType<typeof demoAcademyApi>;
const open = async (view: AcademyView | ((student: string) => AcademyView), role: 'admin' | 'teacher' | 'student', before: (api: Api, student: string) => Promise<unknown> = async () => undefined, birth = '2015-05-10') => {
  setLibrary({ books: BOOKS, state: 'fresh' });
  const api = demoAcademyApi(clock, 0);
  await api.send('POST', 'login/start', { phone: '+201001234567' });
  let student = '';
  if (role === 'student') {
    student = (await api.send<Me>('POST', 'requests', { academy: 'alnoor', name: 'عمر خالد علي', birth, gender: 'm', juz: 3, guardian: 'خالد', guardianOk: true })).students[0].id;
    await api.send('POST', `requests/${student}`, { answer: 'accept', circle: 'h1' });
  }
  await before(api, student);
  academy.use(api, { ready: true, me: await api.get<Me>('me'), role, session: { token: 'demo', role, academyId: 'alnoor', student: student || undefined } });
  await renderWithApp(<AcademyScreen view={typeof view === 'function' ? view(student) : view} nav={nav} />, { now: clock() });
  return { api, student };
};
const branches = async (api: Api) => {
  await api.send('POST', 'contests/c2/branches', { staff: 'a1', first: 'جزء عمّ', branch: 'عشرة أجزاء', from: [29, 46], to: [114, 6], ages: [15, 0], winners: 3 });
  await api.send('POST', 'contests/c2/branches', { staff: 'a1', branch: 'التحفة', book: TUHFA, ages: [0, 0], winners: 2 });
};
const staffList = (api: Api) => api.get<{ contests: StaffContest[] }>('contests', { staff: 'a1' }).then((x) => x.contests);
beforeEach(() => jest.clearAllMocks());

it('counts a poem by its verses, a book of pages by its pages and one of words by its chapters', () => {
  const by = (id: number) => measureOf({ ...BOOKS[0], id });
  expect([by(TUHFA_ID), by(JAZARIYYA_ID).last, by(WARAQAT_ID).last]).toEqual([{ unit: 'v', last: 61 }, 109, 211]);
  expect(BOOKS.map((b) => measureOf(b))).toEqual([{ unit: 'c', last: 3 }, { unit: 'v', last: 61 }, { unit: 'p', last: 21 }]);
  expect(firstPart(BOOKS[1])).toEqual({ ...TUHFA, from: 1, to: 10 });
  expect([validPart(TUHFA, 61), validPart({ ...TUHFA, to: 62 }, 61), validPart({ ...TUHFA, from: 5 }, 61), validPart({ ...TUHFA, from: 0 }, 61)]).toEqual([true, false, false, false]);
  expect(heldVerses(TUHFA_ID)).toHaveLength(61);
  expect(heldVerses(1880)).toBeNull();
  expect(versesIn([{ t: 'باب', b: [['p', 'كلام'], ['v', '٨.مِنْ رَبِّنَا', 'وَالنَّفْعَ⟦2⟧'], ['n', 2, 'حاشية']] }])).toEqual([['مِنْ رَبِّنَا', 'وَالنَّفْعَ']]);
});

it('says to the server that it knows them', async () => {
  const seen = jest.fn(async (_url: string, _init?: RequestInit) => ({ ok: true, json: async () => ({}) }) as Response);
  const was = global.fetch;
  global.fetch = seen as never;
  await httpAcademyApi('https://x').get('me');
  global.fetch = was;
  expect(seen.mock.calls[0][1]?.headers).toMatchObject({ 'X-Academy': '2' });
});

describe('a wird out of a book', () => {
  it('is set by the teacher from a verse to a verse', async () => {
    const { api } = await open({ at: 'wird', id: 's2' }, 'teacher');
    await see('amount-source-book');
    await press('amount-source-book');
    await press('part-other');
    // The poems stand first, and a book is found by its author.
    await type('book-search', 'الجمزوري');
    await press(`book-${TUHFA_ID}`);
    await type('part-from', '٢');
    await type('part-to', '٧٠');
    expect(screen.getByTestId('part-wrong')).toHaveTextContent(A.parts.bad('٦١'));
    expect(off('wird-send')).toBe(true);
    await type('part-to', '٤');
    expect(screen.getByTestId('verse-2')).toBeTruthy();
    expect(screen.getByTestId('verse-4')).toBeTruthy();
    expect(screen.queryByTestId('verse-3')).toBeNull();
    const send = jest.spyOn(api, 'send');
    await press('wird-send');
    expect(send).toHaveBeenCalledWith('POST', 'wirds', expect.objectContaining({ students: ['s2'], book: TUHFA }));
    expect(send.mock.calls[0][2]).not.toHaveProperty('from');
  });

  it('goes back to the Quran as it was', async () => {
    const { api } = await open({ at: 'wird', id: 's2' }, 'teacher');
    await see('amount-source-book');
    await press('amount-source-book');
    await press('amount-source-quran');
    const send = jest.spyOn(api, 'send');
    await press('wird-send');
    expect(send.mock.calls[0][2]).toHaveProperty('from');
    expect(send.mock.calls[0][2]).not.toHaveProperty('book');
  });

  it('opens its verses to the student, who recites them or says he has done', async () => {
    const { api, student } = await open({ at: 'home' }, 'student', (a, s) => a.send('POST', 'wirds', { students: [s], kind: 'new', book: TUHFA, due: today }));
    await see('academy-home');
    const [w] = (await api.get<StudentHome>('home', { student, day: today })).wirds;
    expect(screen.getAllByText(/تحفة الأطفال، من البيت ٢ إلى البيت ٤/).length).toBeGreaterThan(0);
    await press(`wird-open-${w.id}`);
    expect(nav.go).toHaveBeenLastCalledWith({ at: 'part', part: TUHFA, wird: w.id });
    expect(nav.openMushaf).not.toHaveBeenCalled();
  });

  it('shows every verse of it, and nothing past it', async () => {
    const { api } = await open({ at: 'part', part: TUHFA, wird: 'w1' }, 'student');
    await see('part-verses');
    expect(screen.getAllByTestId(/^verse-\d+$/)).toHaveLength(3);
    await press('part-recite');
    expect(nav.go).toHaveBeenCalledWith({ at: 'send', kind: 'tasmee', book: TUHFA });
    const send = jest.spyOn(api, 'send').mockResolvedValue({} as never);
    await press('part-done');
    expect(send).toHaveBeenCalledWith('POST', 'wirds/w1');
    expect(nav.back).toHaveBeenCalled();
  });
});

describe('the branches of a contest', () => {
  it('are one contest in the lists, and he enters one of them', async () => {
    const { api, student } = await open({ at: 'contest', id: 'c2' }, 'student', branches);
    await waitFor(() => expect(screen.getByTestId('branch-c2')).toBeTruthy());
    const list = (await api.get<StudentHome>('home', { student, day: today })).contests.filter((x) => x.group === 'c2');
    expect(list.map((x) => x.branch)).toEqual(['جزء عمّ', 'عشرة أجزاء', 'التحفة']);
    expect(off('contest-enter')).toBe(true);
    // Too young for the second.
    expect(off(`branch-${list[1].id}`)).toBe(true);
    await press(`branch-${list[2].id}`);
    await press('contest-enter');
    await see('contest-card');
    expect(screen.getAllByText(/التحفة/).length).toBeGreaterThan(0);
    await expect(api.send('POST', 'contests/c2/enter', { student, day: today })).rejects.toThrow('in_branch');
  });

  it('open on the one he is in', async () => {
    await open({ at: 'contest', id: 'c2' }, 'student', async (api, s) => {
      await branches(api);
      const matn = (await staffList(api)).find((x) => x.branch === 'التحفة')!;
      await api.send('POST', `contests/${matn.id}/enter`, { student: s });
    });
    await see('contest-head');
    expect(screen.getByTestId('contest-head')).toHaveTextContent(/التحفة/);
  });

  it('are added by the manager, the first with a name of its own', async () => {
    const { api } = await open({ at: 'contestPart', id: 'c2' }, 'admin');
    await see('part-first');
    await type('part-title', 'التحفة');
    expect(off('part-save')).toBe(true);
    await type('part-first', 'جزء عمّ');
    await press('amount-source-book');
    await press('part-age-from-up');
    expect(off('part-save')).toBe(false);
    await press('part-save');
    const mine = (await staffList(api)).filter((x) => x.group === 'c2').reverse();
    expect(mine.map((x) => [x.branch, x.book?.id ?? 0, x.ages])).toEqual([['جزء عمّ', 0, undefined], ['التحفة', TUHFA_ID, [1, 0]]]);
    expect(nav.back).toHaveBeenCalled();
  });

  it('stand on a page of their own, each with its students and its own changes', async () => {
    const { api } = await open({ at: 'contestParts', id: 'c2' }, 'admin', branches);
    await see('contest-c2');
    const matn = (await staffList(api)).find((x) => x.branch === 'التحفة')!;
    await press(`part-edit-${matn.id}`);
    expect(nav.go).toHaveBeenLastCalledWith({ at: 'contestPart', id: matn.id, part: matn.id });
    await press('part-add');
    expect(nav.go).toHaveBeenLastCalledWith({ at: 'contestPart', id: 'c2' });
  });

  it('open from the list of contests as one', async () => {
    await open({ at: 'contests' }, 'admin', branches);
    await see('contest-c1');
    expect(screen.getAllByTestId(/^contest-c?\w+\d+$/)).toHaveLength(2);
    await press((await waitFor(() => screen.getAllByTestId(/^contest-c?\w+\d+$/))).map((x) => x.props.testID as string).find((x) => x !== 'contest-c1')!);
    expect(nav.go).toHaveBeenCalledWith(expect.objectContaining({ at: 'contestParts' }));
  });

  it('are announced together, with the winners of each', async () => {
    const { api } = await open({ at: 'contest', id: 'c1' }, 'admin', async (a) => {
      await a.send('POST', 'contests/c1/branches', { staff: 'a1', first: 'خمسة أجزاء', branch: 'التحفة', book: TUHFA, ages: [0, 0], winners: 1 });
      const c1 = (await staffList(a)).find((x) => x.id === 'c1')!;
      await a.send('POST', 'contests', { ...c1, test: today });
    });
    await see('contest-publish');
    await press('contest-publish');
    await see('publish-together');
    expect(screen.getByTestId('publish-tell-body').props.value).toContain('خمسة أجزاء');
    await press('publish-yes');
    expect((await staffList(api)).filter((x) => x.group === 'c1').map((x) => x.done)).toEqual([true, true]);
  });

  it('keep to the ages on the day of the test', () => {
    const c = { id: 'a', test: '2027-05-01', ages: [10, 12] } as unknown as Contest;
    expect([mayEnter(c, '2017-05-01'), mayEnter(c, '2017-05-02'), mayEnter(c, '2014-05-02'), mayEnter(c, '2014-05-01')]).toEqual([true, false, true, false]);
    expect(byContest([{ id: '1' }, { id: '2', group: '2' }, { id: '3', group: '2' }] as Contest[]).map((g) => g.length)).toEqual([1, 2]);
  });
});
