/** The phone's back button inside the academies (Mohamed, 23 Dec): always the page before, never out of the app. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { BackHandler, Linking } from 'react-native';
import { demoAcademyApi } from '../../src/services/academyDemo';
import { AppShell } from '../../src/ui/AppShell';
import { academy } from '../../src/ui/academy/store';
import { at, renderWithApp } from '../helpers';

const press = async (id: string) => act(async () => void fireEvent.press(screen.getByTestId(id)));
const see = (id: string) => waitFor(() => expect(screen.getByTestId(id)).toBeTruthy());
const clock = () => at(16, 0);
let listeners: (() => boolean | null | undefined)[] = [];
let left = false;
const back = async () =>
  act(async () => {
    left = ![...listeners].reverse().some((f) => f());
  });

beforeEach(async () => {
  await AsyncStorage.clear();
  listeners = [];
  left = false;
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, f) => {
    listeners.push(f as () => boolean);
    return { remove: () => void (listeners = listeners.filter((x) => x !== f)) } as never;
  });
  academy.use(demoAcademyApi(clock, 0));
});

const start = () => renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { now: clock() });
/** The same made-up server, treated as the real one: what the phone keeps is written, and WhatsApp opens. */
const real = (more: Partial<ReturnType<typeof demoAcademyApi>> = {}) => ({ ...demoAcademyApi(clock, 0), demo: false, ...more });
const toCode = async (role = 'student') => {
  await press('tab-more');
  await press('more-academy');
  await see('academy-alnoor');
  await press('academy-alnoor');
  await press(`academy-role-${role}`);
  await press(role === 'student' ? 'academy-sign-up' : 'academy-sign-in');
  await see('academy-phone');
  await act(async () => void fireEvent.changeText(screen.getByTestId('phone-number'), '01001234567'));
};

it('goes back page by page before entering', async () => {
  await start();
  await press('tab-more');
  await press('more-academy');
  await see('academy-alnoor');
  // Only the academies first; the roles are on the next page.
  expect(screen.queryByTestId('academy-role-student')).toBeNull();
  await press('academy-alnoor');
  await see('academy-enter');
  await press('academy-sign-in');
  await see('academy-phone');
  await act(async () => void fireEvent.changeText(screen.getByTestId('phone-number'), '01001234567'));
  await act(async () => academy.set({ agreed: true }));
  await press('phone-whatsapp');
  await see('academy-confirm');
  await back();
  expect(screen.getByTestId('academy-phone')).toBeTruthy();
  await back();
  expect(screen.getByTestId('academy-enter')).toBeTruthy();
  await back();
  expect(screen.getByTestId('academy-start')).toBeTruthy();
  await back();
  expect(screen.queryByTestId('academy-start')).toBeNull();
  expect(left).toBe(false);
});

it('leaves the open tab of the circle before the page, by the phone button and by the arrow', async () => {
  await start();
  await toCode('teacher');
  await act(async () => academy.set({ agreed: true }));
  await press('phone-whatsapp');
  await see('confirm-open');
  await press('confirm-open');
  await see('circle-tab-requests');
  for (const leave of [back, () => press('top-back')]) {
    await press('circle-tab-students');
    expect(screen.queryByTestId('look-contests')).toBeNull();
    await leave();
    expect(screen.getByTestId('look-contests')).toBeTruthy();
  }
  // Nothing of the way in is behind it.
  await back();
  expect(screen.queryByTestId('academy-circle')).toBeNull();
  expect(left).toBe(false);
});

it('opens again on the code when the phone closed the app behind WhatsApp', async () => {
  const opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  const waiting = real();
  const send = waiting.send;
  waiting.send = (async (m: never, path: string, b: never) => (path === 'login/poll' ? { state: 'waiting' } : send(m, path, b))) as never;
  academy.use(waiting);
  const app = await start();
  await toCode();
  await act(async () => academy.set({ agreed: true }));
  await press('phone-whatsapp');
  await see('confirm-open');
  await press('confirm-open');
  expect(opened).toHaveBeenCalledTimes(1);
  const kept = await AsyncStorage.getItem('academy.entry.v1');
  // Killed: nothing is told to close, so what was kept stays.
  await act(async () => void app.unmount());
  await AsyncStorage.setItem('academy.entry.v1', kept!);

  academy.use(real());
  await start();
  // The code's page asks at once, the message had arrived, and he is in.
  await see('academy-join');
  expect(academy.get().session?.token).toBeTruthy();
  expect(JSON.parse((await AsyncStorage.getItem('academy.entry.v1'))!)).toEqual({ role: 'student', country: 'EG', phone: '01001234567', academy: expect.objectContaining({ id: 'alnoor' }) });
  expect(await AsyncStorage.getItem('academy.session.v1')).toContain(academy.get().session!.token);
});

it('has the earlier pages behind the code after opening again, and forgets it once left', async () => {
  const login = { id: 'l1', secret: 's', code: '482916', to: '966500000000', secs: 600 };
  const entry = { role: 'student', country: 'EG', phone: '1001234567', academy: { id: 'alnoor', name: 'x', place: '' }, login, until: Date.now() + 60_000 };
  await AsyncStorage.setItem('academy.entry.v1', JSON.stringify(entry));
  academy.use(real({ send: (async () => ({ state: 'waiting' })) as never }));
  await start();
  await see('academy-confirm');
  await back();
  expect(screen.getByTestId('academy-phone')).toBeTruthy();
  await back();
  expect(screen.getByTestId('academy-enter')).toBeTruthy();
  await back();
  expect(screen.getByTestId('academy-start')).toBeTruthy();
  await back();
  expect(screen.queryByTestId('academy-start')).toBeNull();
  expect(left).toBe(false);
  expect(JSON.parse((await AsyncStorage.getItem('academy.entry.v1'))!).login).toBeUndefined();
});

it('does not come back to a code whose time ended', async () => {
  const login = { id: 'l1', secret: 's', code: '482916', to: '966500000000', secs: 600 };
  await AsyncStorage.setItem('academy.entry.v1', JSON.stringify({ role: 'teacher', country: 'SA', phone: '501234567', academy: null, login, until: Date.now() - 1 }));
  academy.use(real());
  await start();
  await waitFor(() => expect(academy.get().ready).toBe(true));
  expect(screen.queryByTestId('academy-confirm')).toBeNull();
  // Only the number and the choices are remembered.
  expect(academy.get()).toMatchObject({ role: 'teacher', country: 'SA', phone: '501234567', login: null });
});

it('keeps nothing on the phone when he does not want to be remembered', async () => {
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  academy.use(real());
  await start();
  await toCode();
  expect(screen.getByTestId('phone-remember')).toBeChecked();
  await press('phone-remember');
  expect(screen.getByTestId('phone-remember')).not.toBeChecked();
  await act(async () => academy.set({ agreed: true }));
  await press('phone-whatsapp');
  await see('confirm-open');
  await press('confirm-open');
  await see('academy-join');
  await waitFor(async () => expect(await AsyncStorage.getItem('academy.entry.v1')).toBeNull());
  expect(await AsyncStorage.getItem('academy.session.v1')).toBeNull();
  expect(academy.get().session).toBeTruthy();
});

it('goes back to the choice of role from the form, and enters as another with no new code', async () => {
  await start();
  await toCode();
  await act(async () => academy.set({ agreed: true }));
  await press('phone-whatsapp');
  await see('confirm-open');
  await press('confirm-open');
  await see('academy-join');
  const { token } = academy.get().session!;
  for (const leave of [back, () => press('top-back')]) {
    await leave();
    expect(screen.getByTestId('academy-enter')).toBeTruthy();
    await press('academy-role-student');
    await press('academy-sign-up');
    await see('academy-join');
  }
  await back();
  await press('academy-role-teacher');
  await press('academy-sign-in');
  await see('academy-circle');
  expect(academy.get().session).toMatchObject({ token, role: 'teacher' });
  expect(screen.queryByTestId('academy-phone')).toBeNull();
});

it('changes the role from the account, and back leaves everything as it was', async () => {
  await start();
  await toCode('teacher');
  await act(async () => academy.set({ agreed: true }));
  await press('phone-whatsapp');
  await see('confirm-open');
  await press('confirm-open');
  await see('academy-circle');
  await press('academy-account-row');
  await see('account-settings');
  await press('account-settings');
  await press('account-role');
  await see('academy-enter');
  // Another academy, and back again.
  await press('academy-other');
  await see('academy-start');
  await back();
  await press('academy-role-admin');
  await back();
  expect(screen.getByTestId('academy-circle')).toBeTruthy();
  expect(academy.get()).toMatchObject({ role: 'teacher', session: { role: 'teacher' }, choosing: false });
});

it('goes back to the choice of role when the number is on no list', async () => {
  await start();
  await toCode('teacher');
  await act(async () => academy.set({ agreed: true }));
  await press('phone-whatsapp');
  await see('confirm-open');
  await press('confirm-open');
  await see('academy-circle');
  await act(async () => academy.set({ me: { ...academy.get().me!, staff: [] } }));
  await see('academy-not-staff');
  await back();
  expect(screen.getByTestId('academy-enter')).toBeTruthy();
  await back();
  expect(screen.getByTestId('academy-start')).toBeTruthy();
  await back();
  expect(screen.queryByTestId('academy-start')).toBeNull();
  expect(left).toBe(false);
});

it('says a number has no student when he signs in, and opens the form when he asks for an account (Mohamed, 25 Dec)', async () => {
  await start();
  await press('tab-more');
  await press('more-academy');
  await see('academy-alnoor');
  await press('academy-alnoor');
  // A teacher or a manager is added by the owner: nothing to create.
  await press('academy-role-teacher');
  expect(screen.queryByTestId('academy-sign-up')).toBeNull();
  await press('academy-role-student');
  await press('academy-sign-in');
  await act(async () => void fireEvent.changeText(screen.getByTestId('phone-number'), '01001234567'));
  await act(async () => academy.set({ agreed: true }));
  await press('phone-whatsapp');
  await see('confirm-open');
  await press('confirm-open');
  await see('academy-no-student');
  await press('no-student-sign-up');
  await see('academy-join');
  await back();
  expect(screen.getByTestId('academy-enter')).toBeTruthy();
});

it('shows an academy\'s site and Facebook page only when they were written, and opens them (Mohamed, 25 Dec)', async () => {
  const opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  opened.mockClear();
  const demo = demoAcademyApi(clock, 0);
  const list = [
    { id: 'one', name: 'الأولى', place: '', links: { web: 'https://one.example.org', fb: 'https://www.facebook.com/one' } },
    { id: 'two', name: 'الثانية', place: '', links: { fb: 'javascript:alert(1)' } },
  ];
  academy.use({ ...demo, get: async (path, q) => (path === 'academies' ? { academies: list } : demo.get(path, q)) as never });
  await start();
  await press('tab-more');
  await press('more-academy');
  await see('academy-link-web-one');
  await press('academy-link-web-one');
  await press('academy-link-fb-one');
  expect(opened.mock.calls.map((c) => c[0])).toEqual(['https://one.example.org', 'https://www.facebook.com/one']);
  // Opening a link does not choose the academy.
  expect(screen.getByTestId('academy-start')).toBeTruthy();
  expect(screen.queryByTestId('academy-link-web-two')).toBeNull();
  expect(screen.queryByTestId('academy-link-fb-two')).toBeNull();
});
