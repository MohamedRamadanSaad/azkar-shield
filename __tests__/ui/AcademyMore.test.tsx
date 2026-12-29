/** The filter of every list, the contests' first page and «حسابي» (Mohamed, 26 Dec). */
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { dayShare, streakOf, type DayLog, type Me, type StudentHome } from '../../src/domain/academy';
import { dateKey } from '../../src/domain/sessions';
import { addDaysToKey } from '../../src/domain/wird';
import { academyText as A } from '../../src/i18n/academy';
import type { AcademyApi } from '../../src/services/academyApi';
import { demoAcademyApi } from '../../src/services/academyDemo';
import { AcademyScreen } from '../../src/ui/academy/AcademyScreen';
import { academy } from '../../src/ui/academy/store';
import type { AcademyNav, AcademyView } from '../../src/ui/academy/views';
import { at, renderWithApp } from '../helpers';

const mockPick = jest.fn();
jest.mock('../../src/ui/academy/pickLogo', () => ({ pickLogo: () => mockPick(), pickPhoto: () => mockPick() }));

const clock = () => at(16, 0);
const today = dateKey(clock());
const back = (n: number) => addDaysToKey(today, -n);
const press = (id: string) => act(async () => void fireEvent.press(screen.getByTestId(id)));
const type = (id: string, text: string) => act(async () => void fireEvent.changeText(screen.getByTestId(id), text));
const see = (id: string) => waitFor(() => expect(screen.getByTestId(id)).toBeTruthy());
const nav: jest.Mocked<AcademyNav> = { go: jest.fn(), back: jest.fn(), home: jest.fn(), openMushaf: jest.fn(), openBook: jest.fn(), openAzkar: jest.fn() };
const PIC = 'data:image/webp;base64,AAAA';

/** One page, as someone who is in. */
const open = async (view: AcademyView, role: 'admin' | 'teacher' | 'student', { birth = '2015-05-10', gender = 'm', wrap = (x: AcademyApi) => x }: { birth?: string; gender?: 'm' | 'f'; wrap?: (x: AcademyApi) => AcademyApi } = {}) => {
  const demo = demoAcademyApi(clock, 0);
  await demo.send('POST', 'login/start', { phone: '+201001234567' });
  let student: string | undefined;
  if (role === 'admin') for (const name of ['مريم خالد علي', 'سارة محمود علي']) await demo.send('POST', 'students', { phone: '+201000000077', name, birth: '2013-03-01', gender: 'f', juz: 0, guardian: '', circle: 'h2' });
  if (role === 'student') {
    student = (await demo.send<Me>('POST', 'requests', { academy: 'alnoor', name: 'عمر خالد علي', birth, gender, juz: 3, guardian: 'خالد', guardianOk: true })).students[0].id;
    await demo.send('POST', `requests/${student}`, { answer: 'accept', circle: gender === 'f' ? 'h2' : 'h1' });
    for (const [n, x] of [[1, { morning: 2, evening: 2 }], [2, { morning: 1 }], [4, { morning: 2 }]] as const) await demo.send('PUT', 'days', { student, day: back(n), ...x });
  }
  const api = wrap(demo);
  academy.use(api, { ready: true, me: await api.get<Me>('me'), role, session: { token: 'demo', role, academyId: 'alnoor', student } });
  return { api, student: student!, shown: await renderWithApp(<AcademyScreen view={view} nav={nav} />, { now: clock() }) };
};
beforeEach(() => jest.clearAllMocks());

const day = (n: number, x: Partial<DayLog> = {}): DayLog => ({ day: back(n), morning: 0, evening: 0, dhikr: 0, beads: 0, prayers: {}, ...x });
it('counts the days in a row, today not missed while it lasts and an excuse passed over', () => {
  const before = (d: string) => addDaysToKey(d, -1);
  expect(streakOf([], today, before)).toBe(0);
  expect(streakOf([day(1, { morning: 1 }), day(2, { evening: 2 }), day(4, { morning: 2 })], today, before)).toBe(2);
  expect(streakOf([day(0, { morning: 2 }), day(1, { prayers: { excused: true } }), day(2, { morning: 2 })], today, before)).toBe(2);
  expect([dayShare(day(0)), dayShare(day(0, { morning: 2, evening: 1 })), dayShare(day(0, { morning: 2, prayers: { excused: true } }))]).toEqual([0, 2 / 3, 0.5]);
});

describe('the filter', () => {
  const pupils = () => screen.queryAllByTestId(/^pupil-[a-z]+\d+$/).length;
  it('narrows the students by circle and by name, says how many, and is still there when he comes back', async () => {
    const { shown } = await open({ at: 'pupils' }, 'admin');
    await see('pupils-tab');
    await press('pupils-tab-all');
    const all = pupils();
    expect(all).toBeGreaterThan(1);
    await press('list-filter');
    // Only what is in the list is offered.
    expect(screen.getByTestId('by-gender-m')).toBeTruthy();
    await press('by-gender-f');
    await press('list-show');
    const girls = pupils();
    expect(girls).toBeGreaterThan(0);
    expect(girls).toBeLessThan(all);
    expect(screen.getByTestId('list-count')).toBeTruthy();
    await type('list-query', 'لا أحد بهذا الاسم');
    expect(screen.getByTestId('list-none')).toHaveTextContent(A.more.filter.none);
    await press('list-clear');
    expect(pupils()).toBe(all);
    await press('list-filter');
    await press('by-gender-f');
    await shown.unmount();
    await renderWithApp(<AcademyScreen view={{ at: 'pupils' }} nav={nav} />, { now: clock() });
    await see('pupils-tab');
    await press('pupils-tab-all');
    expect(pupils()).toBe(girls);
  });
  it('leaves a student in his place while he is being marked', async () => {
    const { api } = await open({ at: 'attendance' }, 'admin');
    await see('came-s2');
    await press('came-s2');
    await press('came-s2');
    await press('came-save');
    await waitFor(() => expect(screen.getByTestId('came-saved')).toBeTruthy());
    expect(api.demo).toBe(true);
    await press('quick-state:away');
    expect(screen.getByTestId('came-s2')).toBeTruthy();
    expect(screen.queryByTestId('came-s3')).toBeNull();
    await press('came-s2');
    expect(screen.getByTestId('came-s2')).toBeTruthy();
  });
  it('is on the tests, the log, the announcements, the circles and the teachers', async () => {
    for (const [view, chip] of [['exams', 'quick-state:set'], ['log', 'list-filter'], ['news', 'list-query'], ['circles', 'list-query'], ['teachers', 'list-query'], ['contests', 'list-query'], ['watch', 'list-query']] as const) {
      const { shown } = await open({ at: view } as AcademyView, 'admin');
      await see(chip);
      await shown.unmount();
    }
  });
});

describe('the contests', () => {
  const only = (keep: (id: string) => boolean) => (api: AcademyApi): AcademyApi => ({
    ...api,
    get: async <T,>(path: string, q?: Record<string, string>) => {
      const got = await api.get<T>(path, q);
      return path === 'home' ? ({ ...got, contests: (got as unknown as StudentHome).contests.filter((x) => keep(x.id)) } as T) : got;
    },
  });
  it('opens straight into the one there is', async () => {
    await open({ at: 'contests' }, 'student', { wrap: only((id) => id === 'c1') });
    await see('academy-contest');
    await press('contest-enter');
    await see('contest-card');
    await press('contest-follow');
    await see('contest-head');
  });
  it('offers him to recite where there is none', async () => {
    await open({ at: 'contests' }, 'student', { wrap: only(() => false) });
    await see('contests-none');
    await press('contests-recite');
    expect(nav.go).toHaveBeenCalledWith({ at: 'send', kind: 'tasmee' });
  });
});

describe('«حسابي»', () => {
  it('shows his numbers, and going out asks first', async () => {
    await open({ at: 'account' }, 'student');
    await waitFor(() => expect(screen.getByTestId('stat-streak')).toHaveTextContent(/٢/));
    expect(screen.getByTestId('stat-juz')).toHaveTextContent(/٣/);
    expect(screen.getByTestId('account-name')).toHaveTextContent(/عمر خالد علي/);
    await press('account-out');
    expect(academy.get().session).not.toBeNull();
    await press('account-out-yes');
    expect(academy.get().session).toBeNull();
    expect(nav.home).toHaveBeenCalled();
  });
  it('takes a young one’s picture only with his guardian’s yes, and he takes it off', async () => {
    const { student } = await open({ at: 'account' }, 'student');
    mockPick.mockResolvedValue(PIC);
    await see('account-photo');
    await press('account-photo');
    expect(screen.getByTestId('photo-who')).toHaveTextContent(A.more.account.photoWho);
    expect(screen.getByTestId('photo-pick')).toBeDisabled();
    await press('photo-ok');
    await press('photo-pick');
    await waitFor(() => expect(screen.getAllByTestId(`photo-${student}`, { includeHiddenElements: true }).length).toBeGreaterThan(0));
    await press('account-photo');
    await press('photo-remove');
    await waitFor(() => expect(screen.queryByTestId(`photo-${student}`, { includeHiddenElements: true })).toBeNull());
  });
  it('says a picture that cannot be read was not accepted, and a girl’s is hers alone', async () => {
    await open({ at: 'account' }, 'student', { birth: '1996-05-10', gender: 'f' });
    mockPick.mockRejectedValue(new Error('no'));
    await see('account-photo');
    await press('account-photo');
    expect(screen.getByTestId('photo-who')).toHaveTextContent(A.more.account.photoGirl);
    await press('photo-pick');
    expect(screen.getByTestId('academy-wrong')).toHaveTextContent(A.more.account.photoBad);
  });
  it('asks for no picture where the server keeps none', async () => {
    const old = (api: AcademyApi): AcademyApi => ({
      ...api,
      get: async <T,>(path: string, q?: Record<string, string>) => {
        const got = await api.get<T>(path, q);
        return path === 'me' ? ({ ...got, students: (got as unknown as Me).students.map(({ photo: _p, ...s }) => s) } as T) : got;
      },
    });
    await open({ at: 'account' }, 'student', { wrap: old });
    await see('account-name');
    expect(screen.queryByTestId('account-photo')).toBeNull();
  });
  it('is the teacher’s too, with his circles and what waits for him', async () => {
    await open({ at: 'account' }, 'teacher');
    await see('stat-students');
    expect(screen.getByTestId('stat-inbox')).toHaveTextContent(/٢/);
    expect(screen.queryByTestId('account-add')).toBeNull();
  });
});
