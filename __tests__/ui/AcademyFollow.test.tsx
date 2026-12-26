/**
 * Following the students from day to day (Mohamed, 25 Dec; the second stage): attendance, who is drifting away, the
 * timetable, announcements, the memorising plan and the guardian.
 */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Linking } from 'react-native';
import type { Me, StudentHome } from '../../src/domain/academy';
import type { SentNews, Sitting } from '../../src/domain/academyFollow';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { planNotifications } from '../../src/domain/notificationPlan';
import { academyText as A } from '../../src/i18n/academy';
import { openTargetOf } from '../../src/services/notifications';
import { demoAcademyApi } from '../../src/services/academyDemo';
import { AppShell } from '../../src/ui/AppShell';
import { openForTarget } from '../../src/ui/routes';
import { academy } from '../../src/ui/academy/store';
import { at, renderWithApp } from '../helpers';

jest.mock('../../src/ui/useTestBuild', () => ({ useTestBuild: () => true }));

const F = A.follow;
const clock = () => at(16, 0);
// A Thursday.
const today = '2026-11-19';
const press = (id: string) => act(async () => void fireEvent.press(screen.getByTestId(id)));
const type = (id: string, text: string) => act(async () => void fireEvent.changeText(screen.getByTestId(id), text));
const see = (id: string) => waitFor(() => expect(screen.getByTestId(id)).toBeTruthy());
const words = (id: string) => within(screen.getByTestId(id));
const start = async () => {
  await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { now: clock() });
  await press('tab-more');
  await press('more-academy');
};
const as = async (role: 'admin' | 'teacher' | 'student') => {
  const api = demoAcademyApi(clock, 0);
  await api.send('POST', 'login/start', { phone: '+201001234567' });
  if (role === 'student') {
    const me = await api.send<Me>('POST', 'requests', { academy: 'alnoor', name: 'عمر خالد علي', birth: '2015-05-10', gender: 'm', guardian: 'خالد', guardianOk: true });
    await api.send('POST', `requests/${me.students[0].id}`, { answer: 'accept', circle: 'h1' });
  }
  const me = await api.get<Me>('me');
  academy.use(api, { ready: true, me, role, session: { token: 'demo', role, academyId: 'alnoor', ...(role === 'student' ? { student: me.students[0].id } : {}) } });
  return api;
};
let opened: jest.SpyInstance;
beforeEach(() => {
  opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  opened.mockClear();
});

it('writes who came with one press each, and tells the family of who did not', async () => {
  const api = await as('teacher');
  await start();
  await press('look-attendance');
  await see('came-s2');
  expect(words('came-s2').getByText(/حاضر/)).toBeTruthy();
  await press('came-s2');
  expect(words('came-s2').getByText(/متأخر/)).toBeTruthy();
  await press('came-s2');
  expect(words('came-s2').getByText(/غائب/)).toBeTruthy();
  // Nobody is told before it is saved.
  expect(screen.queryByTestId('tell-s2')).toBeNull();
  await press('came-save');
  await see('came-saved');
  const { students, written } = await api.get<{ students: Sitting[]; written: boolean }>('attendance', { staff: 't1', circle: 'h1', day: today });
  expect([written, students.map((x) => x.state)]).toEqual([true, ['away', 'here', 'here']]);
  await press('tell-s2');
  const link = decodeURIComponent(opened.mock.calls[0][0]);
  expect(link).toMatch(/^https:\/\/wa\.me\/2010000001/);
  expect(link).toContain('حمزة خالد إبراهيم');
  // The day before is another page, and nothing of today's moves to it.
  await press('came-day-prev');
  await waitFor(() => expect(screen.queryByTestId('tell-s2')).toBeNull());
  await see('came-save');
});

it('shows who is drifting away with the reason, and a kind message ready', async () => {
  await as('teacher');
  await start();
  await press('look-lost');
  await see('lost-s4');
  expect(screen.queryByTestId('lost-s2')).toBeNull();
  expect(words('lost-s4').getByText(new RegExp(`${F.lost.why.away}[\\s\\S]*${F.lost.why.open}`))).toBeTruthy();
  await press('lost-write-s4');
  expect(decodeURIComponent(opened.mock.calls[0][0])).toContain('افتقدنا مازن سعيد محمود');
});

it('adds a holiday to the timetable, and takes it back after asking', async () => {
  const api = await as('admin');
  await start();
  await press('part-table');
  await see('academy-table');
  await waitFor(() => expect(screen.getByTestId('table-6')).toBeTruthy());
  await press('holiday-new');
  await type('holiday-name', 'إجازة العيد');
  await press('holiday-save');
  await waitFor(() => expect(screen.getByText(/إجازة العيد ?$/)).toBeTruthy());
  const { holidays } = await api.get<{ holidays: { id: string; name: string; from: string }[] }>('manage', { staff: 'a1' });
  const mine = holidays.find((x) => x.name === 'إجازة العيد')!;
  expect(mine.from).toBe(today);
  await press(`holiday-remove-${mine.id}`);
  expect((await api.get<{ holidays: unknown[] }>('manage', { staff: 'a1' })).holidays).toHaveLength(2);
  await press(`holiday-remove-${mine.id}`);
  await waitFor(() => expect(screen.queryByTestId(`holiday-${mine.id}`)).toBeNull());
});

it('sends an announcement to a circle, and counts who read it', async () => {
  const api = await as('teacher');
  await start();
  await press('look-news');
  await see('news-new');
  await press('news-new');
  await type('news-title', 'اختبار جزء تبارك');
  await press('news-send');
  await waitFor(async () => expect((await api.get<{ news: SentNews[] }>('news', { staff: 't1' })).news[0]).toMatchObject({ title: 'اختبار جزء تبارك', circle: 'h1', reached: 3, read: 0 }));
});

it('lays a plan over the days, starts it, and stops it', async () => {
  const api = await as('teacher');
  await start();
  await press('circle-tab-students');
  await press('student-s2');
  await see('wird-plan');
  await press('wird-plan');
  await see('plan-preview');
  // The circle's own days come chosen: Saturday, Monday and Wednesday.
  expect([6, 1, 3, 0].map((d) => screen.getByTestId(`plan-days-${d}`).props.accessibilityState.checked)).toEqual([true, true, true, false]);
  await press('plan-weeks-8');
  await press('plan-start');
  const { items } = await api.get<{ items: { kind: string; due: string }[] }>('plans/s2');
  expect(items.filter((x) => x.kind === 'new').length).toBe(20); // 24 days less four of the holiday
  await see('wird-plan');
  await press('wird-plan');
  await see('plan-now');
  await press('plan-stop');
  await press('plan-stop');
  await waitFor(() => expect(screen.queryByTestId('plan-now')).toBeNull());
  expect((await api.get<{ items: unknown[] }>('plans/s2')).items).toHaveLength(0);
});

it('gives the student his announcements, his circle, and his guardian’s number', async () => {
  const api = await as('student');
  await start();
  await see('academy-news-row');
  expect(screen.getByTestId('next-circle').props.children).toContain('السبت');
  await press('academy-news-row');
  await see('news-n1');
  const id = academy.get().session!.student!;
  await waitFor(async () => expect((await api.get<StudentHome>('home', { student: id, day: today })).news!.every((x) => x.seen)).toBe(true));
  await press('top-back');
  await see('academy-guardian-row');
  await press('academy-guardian-row');
  await press('guardian-save');
  expect(screen.getByTestId('academy-wrong')).toBeTruthy();
  await type('guardian-phone-number', '01055555555');
  await press('guardian-save');
  await waitFor(() => expect(academy.get().me!.students[0].guardianPhone).toBe('201055555555'));
});

it('opens a child’s page to his guardian, who has no student of his own', async () => {
  const api = await as('admin');
  await api.send('PUT', 'students/s2/guardian', { phone: '+201001234567' });
  const me = await api.get<Me>('me');
  academy.use(api, { ready: true, me, role: 'student', session: { token: 'demo', role: 'student', academyId: 'alnoor' } });
  await start();
  await see('child-s2');
  await press('child-s2');
  await see('academy-child');
  await see('came-card');
  expect(screen.queryByTestId('came-save')).toBeNull();
});

it('reminds half an hour before the circle, on its days, and never on a holiday', () => {
  const list = [{ id: 'h1', name: 'حلقة الفجر', days: [0, 1], time: '05:30', off: [{ from: '2026-11-23', to: '2026-11-23' }] }];
  const plan = (on: boolean) => planNotifications(clock(), { ...DEFAULT_SETTINGS, classes: { on, list } }).filter((x) => x.kind === 'class');
  const first = plan(true)[0];
  expect([first.at.getDate(), first.at.getHours(), first.at.getMinutes()]).toEqual([22, 5, 0]);
  expect(first.body).toContain('حلقة الفجر');
  expect(plan(true).some((x) => x.at.getDate() === 23)).toBe(false);
  expect(plan(false)).toEqual([]);
  expect(openTargetOf({ kind: 'class' })).toBe('academy');
  expect(openForTarget('academy')).toMatchObject({ route: { name: 'academy' } });
});
