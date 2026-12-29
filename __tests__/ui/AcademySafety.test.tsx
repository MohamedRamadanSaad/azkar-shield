/** The terms, «إبلاغ» and «حظر», and the reviewers' way in: what Google Play asks for (27 Dec 2026). */
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { Me } from '../../src/domain/academy';
import { academyText as A, setAcademyLang } from '../../src/i18n/academy';
import { type AcademyApi } from '../../src/services/academyApi';
import { demoAcademyApi } from '../../src/services/academyDemo';
import { AcademyScreen } from '../../src/ui/academy/AcademyScreen';
import { TOUR_PHONE } from '../../src/ui/academy/entry';
import { academy } from '../../src/ui/academy/store';
import type { AcademyNav, AcademyView } from '../../src/ui/academy/views';
import { at, renderWithApp } from '../helpers';

const clock = () => at(16, 0);
const press = (id: string) => act(async () => void fireEvent.press(screen.getByTestId(id)));
const type = (id: string, text: string) => act(async () => void fireEvent.changeText(screen.getByTestId(id), text));
const see = (id: string) => waitFor(() => expect(screen.getByTestId(id)).toBeTruthy());
const nav: jest.Mocked<AcademyNav> = { go: jest.fn(), back: jest.fn(), home: jest.fn(), openMushaf: jest.fn(), openBook: jest.fn(), openAzkar: jest.fn() };
let sent: { method: string; path: string; body: unknown }[] = [];
const open = async (view: AcademyView, role: 'student' | 'teacher' | 'admin', more: Partial<Me> = {}) => {
  const demo = demoAcademyApi(clock, 0, true);
  const api: AcademyApi = { ...demo, send: (async (method: 'POST', path: string, body: unknown) => {
    sent.push({ method, path, body });
    return demo.send(method, path, body);
  }) as AcademyApi['send'] };
  academy.use(api, { ready: true, me: { ...(await api.get<Me>('me')), ...more }, role, session: { token: 'demo', role, academyId: 'alnoor' } });
  await renderWithApp(<AcademyScreen view={view} nav={nav} />, { now: clock() });
};
beforeEach(() => {
  sent = [];
  jest.clearAllMocks();
});

it('asks for no code before the terms are agreed to', async () => {
  academy.use(demoAcademyApi(clock, 0), { ready: true, phone: '1001234567' });
  await renderWithApp(<AcademyScreen view={{ at: 'phone' }} nav={nav} />, { now: clock() });
  await press('phone-whatsapp');
  expect(screen.getByTestId('phone-agree')).toBeTruthy();
  expect(nav.go).not.toHaveBeenCalled();
  await press('terms-agree');
  expect(screen.getByTestId('terms-agree').props.accessibilityState).toEqual({ checked: true });
  await press('phone-whatsapp');
  expect(nav.go).toHaveBeenCalledWith({ at: 'confirm' });
});

it('stops who came in before the terms, once', async () => {
  await open({ at: 'home' }, 'student', { terms: false });
  expect(screen.getByTestId('academy-terms')).toBeTruthy();
  await press('terms-enter');
  expect(sent).toHaveLength(0);
  await press('terms-agree');
  await press('terms-enter');
  expect(sent[0].path).toBe('me/terms');
  await waitFor(() => expect(screen.queryByTestId('academy-terms')).toBeNull());
});

it('reports an announcement with a reason, and says where it goes', async () => {
  await open({ at: 'news' }, 'student');
  await see('report-news-n1');
  await press('report-news-n1');
  expect(screen.getByText(A.safe.goes)).toBeTruthy();
  await press('report-send');
  expect(sent.filter((x) => x.path === 'reports')).toHaveLength(0);
  await press('report-why-false');
  await type('report-note', ' كلام ');
  await press('report-send');
  await see('report-sent');
  expect(sent.find((x) => x.path === 'reports')!.body).toMatchObject({ kind: 'news', id: 'n1', why: 'false', note: 'كلام', block: false });
});

it('blocks with the report, shows him among the blocked, and lets him back', async () => {
  await open({ at: 'account' }, 'student');
  await press('account-settings');
  expect(screen.queryByTestId('blocks')).toBeNull();
  await press('account-report');
  await press('report-why-abuse');
  await press('report-block');
  await press('report-send');
  await see('report-sent');
  expect(sent.find((x) => x.path === 'reports')!.body).toMatchObject({ kind: 'staff', id: 't1', block: true });
  await press('report-done');
  await press('account-settings');
  await see('unblock-t1');
  await press('unblock-t1');
  await waitFor(() => expect(screen.queryByTestId('blocks')).toBeNull());
});

it('blocks nobody when the academy itself is reported', async () => {
  await open({ at: 'account' }, 'student');
  await press('account-settings');
  await press('account-report');
  await press('report-who-alnoor');
  expect(screen.queryByTestId('report-block')).toBeNull();
});

it('a teacher reports what a student sent', async () => {
  await open({ at: 'review', id: 'b5' }, 'teacher');
  await waitFor(() => expect(screen.getAllByTestId(/^report-(recording|question)-/)).toHaveLength(1));
});

it('lets Google’s reviewers into the made-up academy with their number, with no WhatsApp', async () => {
  academy.use(demoAcademyApi(clock, 0), { ready: true, country: 'US', phone: TOUR_PHONE.slice(2), agreed: true, role: 'student' });
  await renderWithApp(<AcademyScreen view={{ at: 'phone' }} nav={nav} />, { now: clock() });
  await press('phone-whatsapp');
  expect(nav.home).toHaveBeenCalled();
  expect(academy.get().session?.role).toBe('student');
  expect(academy.get().me?.students[0].state).toBe('accepted');
  expect(academy.get().api.demo).toBe(true);
  await act(async () => academy.leave());
  expect(academy.get().session).toBeNull();
  expect(academy.get().phone).toBe('');
});

it('has every word in the six languages', () => {
  for (const lang of ['ar', 'en', 'fr', 'de', 'pt', 'ur'] as const) {
    setAcademyLang(lang);
    expect(A.safe.gate).toHaveLength(3);
    expect(A.error('blocked')).toBe(A.safe.errors.blocked);
  }
  setAcademyLang('ar');
});

it('under 13 the account is the guardian’s, and he says so', async () => {
  const demo = demoAcademyApi(clock, 0);
  academy.use(demo, { ready: true, signUp: true, role: 'student', me: await demo.get<Me>('me'), session: { token: 'demo', role: 'student', academyId: 'alnoor' } });
  await renderWithApp(<AcademyScreen view={{ at: 'join' }} nav={nav} />, { now: clock() });
  const born = async (year: number) => {
    await type('join-day', '1');
    await type('join-month', '1');
    await type('join-year', String(year));
  };
  const y = clock().getFullYear();
  await born(y - 15);
  expect(screen.queryByTestId('join-young')).toBeNull();
  expect(screen.getByTestId('join-guardian-ok').props.accessibilityLabel).toBe(A.join.guardianOk);
  await born(y - 10);
  expect(screen.getByTestId('join-young')).toBeTruthy();
  expect(screen.getByTestId('join-guardian-ok').props.accessibilityLabel).toBe(A.safe.youngOk);
});
