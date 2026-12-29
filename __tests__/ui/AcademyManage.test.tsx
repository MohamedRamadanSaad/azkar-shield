/**
 * An academy run from the phone (Mohamed, 25 Dec; design «أ»): asking to join with «+», the owner's answer, the manager's
 * panel and its pages, invitations, filters, and stars with no names.
 */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Linking, Share, Text } from 'react-native';
import type { Me } from '../../src/domain/academy';
import type { Application, Applications } from '../../src/domain/academyManage';
import { academyText as A } from '../../src/i18n/academy';
import type { AcademyApi } from '../../src/services/academyApi';
import { demoAcademyApi } from '../../src/services/academyDemo';
import { AppShell } from '../../src/ui/AppShell';
import { AzkarRows } from '../../src/ui/academy/contest';
import { Page, ROWS, useRows } from '../../src/ui/academy/kit';
import { academy } from '../../src/ui/academy/store';
import { at, renderWithApp } from '../helpers';

const mockPick = jest.fn();
jest.mock('../../src/ui/academy/pickLogo', () => ({ pickLogo: () => mockPick(), pickPhoto: () => mockPick() }));

const M = A.manage;
const clock = () => at(16, 0);
const press = (id: string) => act(async () => void fireEvent.press(screen.getByTestId(id)));
const type = (id: string, text: string) => act(async () => void fireEvent.changeText(screen.getByTestId(id), text));
const see = (id: string) => waitFor(() => expect(screen.getByTestId(id)).toBeTruthy());
const gone = (id: string) => waitFor(() => expect(screen.queryByTestId(id)).toBeNull());
const start = async () => {
  await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { now: clock() });
  await press('tab-more');
  await press('more-academy');
};
/** Signed in already, as someone with a place in it. */
const as = async (role: 'admin' | 'teacher' | 'student', wrap: (api: AcademyApi) => AcademyApi = (x) => x) => {
  const api = wrap(demoAcademyApi(clock, 0));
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
  academy.use(demoAcademyApi(clock, 0));
  opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  opened.mockClear();
});

it('asks to join from «+»: four steps, a proved number, and where the request stands', async () => {
  await start();
  await see('academy-plus');
  await press('academy-plus');
  await see('academy-apply');
  // Nothing written: every box says so, and the page stays.
  await press('apply-next');
  expect(screen.getAllByTestId('academy-wrong').map((x) => x.props.children)).toEqual([M.apply.problems.name, M.apply.problems.country, M.apply.problems.city]);
  await press('apply-kind-charity');
  await type('apply-name', 'جمعية  نور الهدى');
  await press('apply-country');
  await press('country-EG');
  await type('apply-city', 'طنطا');
  await press('apply-next');
  await type('apply-boss', 'محمود سالم');
  await type('apply-phone-number', '01001234567');
  await press('apply-next');
  await press('link-fb');
  await type('link-fb-input', 'facebook.com/noor');
  // Each open link has a line of its own, outside the chips' row (Mohamed, 26 Dec: «لاينز تحت بعضها»).
  await press('link-yt');
  const chips = within(screen.getByTestId('links-chips'));
  expect(chips.queryByTestId('link-fb')).toBeNull();
  expect(chips.queryByTestId('link-yt')).toBeNull();
  expect(chips.getByTestId('link-ig')).toBeTruthy();
  expect(within(screen.getByTestId('link-yt-line')).getByTestId('link-yt-input')).toBeTruthy();
  await press('link-yt');
  expect(within(screen.getByTestId('links-chips')).getByTestId('link-yt')).toBeTruthy();
  await press('apply-next');
  await press('color-4');
  // Back is a step back, and what was written stays.
  await press('top-back');
  expect(screen.getByTestId('link-fb-input').props.value).toBe('facebook.com/noor');
  await press('apply-next');
  await press('apply-next');
  await see('academy-confirm');
  // Its three minutes begin now: asked for from here, the code was over a second after it was shown (Mohamed, 26 Dec).
  expect(Date.now() - academy.get().loginAt).toBeLessThan(5000);
  await act(async () => void (await new Promise((r) => setTimeout(r, 1200))));
  expect(screen.queryByTestId('confirm-wrong')).toBeNull();
  // Over, the number is changed where it was written, and nothing else is lost.
  await act(async () => academy.set({ loginAt: Date.now() - 190_000 }));
  await waitFor(() => expect(screen.getByTestId('confirm-wrong')).toBeTruthy(), { timeout: 3000 });
  await press('confirm-change');
  await see('apply-phone-number');
  for (let i = 0; i < 3; i += 1) await press('apply-next');
  await see('academy-confirm');
  await press('confirm-open');
  await see('applications-mine');
  expect(screen.getByTestId('applications-mine')).toHaveTextContent(new RegExp(`جمعية نور الهدى.*${M.apply.state.waiting}`));
});

it('shows the owner who waits, and takes his yes or his no with its reason', async () => {
  const waiting: Application[] = ['p1', 'p2'].map((id) => ({ id, kind: 'circle', name: `حلقة ${id}`, country: 'SA', city: 'الرياض', boss: 'سعد', way: 'on', links: {}, color: '#1E3A66', phone: '966500000000', state: 'waiting', reason: '', createdAt: 1 }));
  const answers: unknown[] = [];
  await as('admin', (demo) => ({
    ...demo,
    get: async (path, q) => (path === 'applications' ? ({ mine: [], waiting: waiting.filter((x) => !answers.some((y) => (y as { path: string }).path.endsWith(x.id))) } satisfies Applications) : demo.get(path, q)) as never,
    send: async (m, path, b) => (path.startsWith('applications/') ? (answers.push({ path, ...(b as object) }), { ok: true } as never) : demo.send(m, path, b)),
  }));
  academy.set({ choosing: 'academy' });
  await start();
  await see('application-p1');
  await press('application-p1');
  expect(screen.getByTestId('application-sheet')).toHaveTextContent(/\+966500000000/);
  await press('application-yes');
  await gone('application-p1');
  await press('application-p2');
  await press('application-no');
  await type('application-reason', 'لم يصلنا ردّ');
  await press('application-no');
  await gone('application-p2');
  expect(answers).toEqual([{ path: 'applications/p1', answer: 'accept' }, { path: 'applications/p2', answer: 'decline', reason: 'لم يصلنا ردّ' }]);
});

it('narrows the academies by kind, country, students and stars, and says when none is left', async () => {
  await start();
  await see('academy-furqan');
  expect(screen.getByTestId('academy-stars-furqan')).toHaveTextContent('٤٫٣ (٣١)');
  // Nobody has said his yet: five empty stars, and the card says so.
  expect(screen.getByTestId('academy-stars-birr')).toHaveTextContent(A.manage.panel.noRating);
  await press('find-filter');
  await press('find-country-SA');
  await press('find-show');
  expect(screen.queryByTestId('academy-alnoor')).toBeNull();
  await press('find-filter');
  await press('find-kind-charity');
  await press('find-show');
  await see('find-none');
  await press('find-clear');
  await type('find-query', 'البر');
  expect(screen.queryByTestId('academy-furqan')).toBeNull();
  expect(screen.getByTestId('academy-birr')).toBeTruthy();
});

it('takes an invitation\'s code to its circle, and its circle goes with the request', async () => {
  const sent: unknown[] = [];
  const demo = demoAcademyApi(clock, 0);
  academy.use({ ...demo, send: async (m, path, b) => (path === 'requests' ? (sent.push(b), demo.send(m, path, b)) : demo.send(m, path, b)) });
  await start();
  await see('find-code');
  await press('find-code');
  await type('code-input', 'ABCDEF');
  await press('code-go');
  await waitFor(() => expect(within(screen.getByTestId('code-sheet')).getByText(M.errors.bad_code)).toBeTruthy());
  await type('code-input', 'fajr23');
  await press('code-go');
  await see('invite-card');
  expect(screen.getByTestId('invite-card')).toHaveTextContent(/حلقة الفجر.*الشيخ عبدالله/);
  await press('academy-sign-up');
  await see('academy-phone');
  await type('phone-number', '01001234567');
  await act(async () => academy.set({ agreed: true }));
  await press('phone-whatsapp');
  await see('confirm-open');
  await press('confirm-open');
  await see('join-name');
  await type('join-name', 'عمر خالد علي');
  await type('join-day', '10');
  await type('join-month', '5');
  await type('join-year', '2000');
  await press('join-gender-m');
  await type('join-contact-number', '٠١٢٢٢٣٣٣٤٤٤');
  await type('join-message', '  أراجع حفظي مع حلقة الفجر ');
  await press('join-send');
  await see('academy-waiting');
  expect(sent).toEqual([expect.objectContaining({ academy: 'alnoor', code: 'FAJR23', contact: '+201222333444', message: 'أراجع حفظي مع حلقة الفجر' })]);
});

it('gives the manager a teacher, his circle, its invitation, and a student in it', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
  await as('admin');
  await start();
  await see('academy-manage');
  await press('part-teachers');
  await see('staff-new');
  await press('staff-new');
  await press('staff-save');
  expect(screen.getAllByTestId('academy-wrong')).toHaveLength(2);
  await type('staff-name', 'الشيخ حسن');
  await type('staff-phone-number', '01155555555');
  await press('staff-who-m');
  await press('staff-save');
  await gone('staff-form');
  expect(screen.getByText('الشيخ حسن')).toBeTruthy();
  await press('top-back');
  await see('part-circles');
  await press('part-circles');
  await see('circle-new');
  await press('circle-new');
  await type('circle-name', 'حلقة العصر');
  await press('circle-teacher');
  await act(async () => void fireEvent.press(within(screen.getByTestId('circle-teacher-list')).getByText('الشيخ حسن')));
  await press('circle-days-1');
  await press('circle-time');
  await press('circle-time-list-04:30');
  await press('circle-save');
  await gone('circle-form');
  const circle = screen.getAllByTestId(/^circle-h\d+$/).at(-1)!;
  expect(circle).toHaveTextContent(/حلقة العصر.*الشيخ حسن.*الاثنين.*٤:٣٠/s);
  const id = String(circle.props.testID).slice(7);
  await press(`circle-invite-${id}`);
  expect(screen.getByTestId('invite-qr')).toBeTruthy();
  const code = String(screen.getByTestId('invite-code-latin').props.children);
  await press('invite-share');
  expect(share.mock.calls[0][0]).toEqual({ message: expect.stringContaining(`https://sabil-elmomneen.org/join/${code}`) });
  // Back closes the sheet first, then leaves the page.
  await press('top-back');
  await gone('invite-qr');
  await press('top-back');
  await see('part-pupils');
  await press('part-pupils');
  await see('pupil-new');
  await press('pupil-new');
  await type('pupil-phone-number', '01066666666');
  await type('join-name', 'ياسر محمد علي');
  await type('join-day', '1');
  await type('join-month', '1');
  await type('join-year', '1999');
  await press('join-gender-m');
  await press('pupil-next');
  await press(`place-c:${id}`);
  await gone('pupil-form');
  await waitFor(() => expect(screen.getByText('ياسر محمد علي')).toBeTruthy());
  share.mockRestore();
});

it('writes to a student who asked, remembers that he was written to, and moves a teacher\'s students before he goes', async () => {
  await as('admin');
  await start();
  await see('part-pupils');
  await press('part-pupils');
  await waitFor(() => expect(screen.getAllByTestId(/^write-/).length).toBeGreaterThan(0));
  const write = String(screen.getAllByTestId(/^write-/)[0].props.testID);
  await press(write);
  expect(opened.mock.calls[0][0]).toMatch(/^https:\/\/wa\.me\/20\d+\?text=/);
  await waitFor(() => expect(screen.getByTestId(write.replace('write', 'waiting'))).toHaveTextContent(new RegExp(M.students.written('').trim().split(' ')[0])));
  await press('top-back');
  await press('part-teachers');
  await see('staff-t1');
  await press('staff-t1');
  await press('staff-settings');
  await press('staff-remove');
  expect(screen.getByTestId('staff-remove-warn')).toHaveTextContent(A.gone.staffAsk);
  await press('staff-remove-agree');
  await press('staff-remove-send');
  await waitFor(() => expect(within(screen.getByTestId('staff-sheet')).getByText(M.errors.has_students)).toBeTruthy());
  await press('staff-back');
  await press('staff-back');
  await press('staff-move');
  await press('staff-move-to-t2');
  await press('staff-settings');
  await press('staff-remove');
  await press('staff-remove-agree');
  await press('staff-remove-send');
  // Stopped, and still in the list until the manager says yes in «طلبات الحذف».
  await waitFor(() => expect(within(screen.getByTestId('staff-t1')).getByText(A.gone.pending)).toBeTruthy());
  await press('top-back');
  await waitFor(() => expect(screen.getByTestId('part-removals')).toHaveTextContent(new RegExp(A.gone.countN(1, '١'))));
  await press('part-removals');
  const one = String((await screen.findAllByTestId(/^removal-r\d+$/))[0].props.testID).replace('removal-', '');
  await press(`removal-yes-${one}`);
  expect(screen.getByTestId(`removal-sure-${one}`)).toHaveTextContent(A.gone.sure);
  await press(`removal-yes-${one}`);
  await waitFor(() => expect(screen.getByText(A.gone.none)).toBeTruthy());
  await press('top-back');
  await press('part-teachers');
  await see('staff-t2');
  await gone('staff-t1');
});

it('changes the academy\'s card, and its panel shows it at once', async () => {
  mockPick.mockResolvedValue('data:image/webp;base64,AAAA');
  const sent: Record<string, unknown>[] = [];
  await as('admin', (demo) => ({ ...demo, send: async (m, path, b) => (path === 'academy' ? (sent.push(b as never), demo.send(m, path, b)) : demo.send(m, path, b)) }));
  await start();
  await see('part-look');
  await press('part-look');
  await see('look-name');
  await type('look-name', 'أكاديمية النور الجديدة');
  await press('look-logo');
  // Taking the mark away is the last of the page, and asks first.
  await press('look-logo-remove');
  await press('look-logo-yes');
  expect(screen.getByTestId('look-logo-gone')).toBeTruthy();
  expect(screen.queryByTestId('look-logo-remove')).toBeNull();
  await press('look-logo');
  await press('look-motion-waves');
  await type('look-registered', '٣٢٠');
  await press('look-save');
  await see('look-saved');
  expect(sent).toEqual([expect.objectContaining({ name: 'أكاديمية النور الجديدة', motion: 'waves', registered: 320, logo: 'data:image/webp;base64,AAAA' })]);

  await press('top-back');
  await see('academy-manage');
  expect(screen.getByText('أكاديمية النور الجديدة')).toBeTruthy();
  // What its manager wrote; «النشطون» is not shown at the start (Mohamed, 27 Dec).
  expect(screen.getByTestId('academy-registered-alnoor')).toHaveTextContent('٣٢٠');
  expect(screen.getByTestId('academy-counts-alnoor')).toHaveTextContent(/^الطلاب المسجّلون.*٣٢٠$/);
});

it('shows a supervisor only what he was handed', async () => {
  await as('admin', (demo) => ({ ...demo, get: async (path, q) => (path === 'me' ? { ...(await demo.get<Me>('me')), staff: [{ id: 'a1', role: 'super', name: 'مشرف', students: '', academyId: 'alnoor', academy: 'أكاديمية النور المبين', perms: ['circles'] }] } : demo.get(path, q)) as never }));
  await start();
  await see('academy-manage');
  expect(screen.getAllByTestId(/^part-/).map((x) => x.props.testID)).toEqual(['part-circles', 'part-branches']);
  expect(screen.queryByTestId('manage-steps')).toBeNull();
});

it('takes a student\'s stars, and says whose they are to nobody', async () => {
  const sent: unknown[] = [];
  await as('student', (demo) => ({ ...demo, send: async (m, path, b) => (path === 'rating' ? (sent.push(b), demo.send(m, path, b)) : demo.send(m, path, b)) }));
  await start();
  await see('rate-card');
  await press('rate-4');
  await waitFor(() => expect(sent).toEqual([{ academy: 'alnoor', stars: 4 }]));
  expect(screen.getByTestId('rate-4')).toBeSelected();
  expect(screen.getByTestId('rate-card')).toHaveTextContent(new RegExp(M.rate.yours));
});

it('leaves the academy by a request: stopped at once, his to take back, erased when the manager agrees', async () => {
  const api = await as('student');
  await start();
  await see('academy-account-row');
  expect(screen.getByTestId('academy-who')).toHaveTextContent('طالب عمر خالد');
  const leave = async () => {
    await press('academy-account-row');
    await see('account-settings');
    await press('account-settings');
    await press('account-leave');
    expect(screen.getByTestId('account-leave-warn')).toHaveTextContent(A.gone.leave);
    await press('account-leave-send');
    expect(academy.get().me!.students[0].state).toBe('accepted');
    await press('account-leave-agree');
    await press('account-leave-send');
    await see('academy-stopped');
  };
  await leave();
  expect(academy.get().me!.students[0].state).toBe('removing');
  expect(screen.getByText(A.gone.stoppedOwn)).toBeTruthy();
  await press('stopped-stay');
  await see('academy-account-row');
  await gone('academy-stopped');
  await leave();
  const { removals } = await api.get<{ removals: { id: string; own: boolean }[] }>('removals');
  expect(removals.map((x) => x.own)).toEqual([true]);
  await api.send('POST', `removals/${removals[0].id}`, { answer: 'remove' });
  await press('stopped-check');
  await see('academy-no-student');
});

it('stops the whole account from its settings, and shows who is in under the title', async () => {
  await as('student');
  await start();
  await see('academy-account-row');
  await press('academy-account-row');
  await see('account-settings');
  await press('account-settings');
  await press('account-remove');
  await press('account-remove-agree');
  await press('account-remove-send');
  await see('academy-stopped');
  expect(academy.get().me!.removing).toBeTruthy();
  expect(screen.getByText(A.title)).toBeTruthy();
  await press('stopped-stay');
  await gone('academy-stopped');
  expect(academy.get().me!.removing).toBeNull();
});

it('does not let the manager refuse a person his own request', async () => {
  const api = await as('admin');
  const { students } = await api.get<{ students: { id: string; name: string }[] }>('manage', { staff: 'a1' });
  await api.send('DELETE', `students/${students.find((x) => x.name)!.id}`);
  await api.send('POST', `students/s3`, { staff: 'a1', gone: true });
  await start();
  await see('part-removals');
  expect(screen.getByTestId('academy-who')).toHaveTextContent(/^مدير/);
  await press('part-removals');
  const { removals } = await api.get<{ removals: { id: string; own: boolean }[] }>('removals');
  await see(`removal-${removals[0].id}`);
  for (const x of removals) expect(!!screen.queryByTestId(`removal-keep-${x.id}`)).toBe(!x.own);
  const mine = removals.find((x) => !x.own)!;
  await press(`removal-keep-${mine.id}`);
  await gone(`removal-${mine.id}`);
});

describe('a long list (Mohamed, 27 Dec: nothing freezes where there is a lot of data)', () => {
  const Rows = ({ n }: { n: number }) => <>{useRows(Array.from({ length: n }, (_, i) => i)).map((i) => <Text key={i} testID={`r-${i}`}>{i}</Text>)}</>;
  it('draws its first rows, and more as the page’s end comes near', async () => {
    await renderWithApp(<Page testID="long"><Rows n={100} /></Page>);
    expect(screen.getAllByTestId(/^r-/)).toHaveLength(ROWS);
    const scroll = (y: number) => act(async () => void fireEvent.scroll(screen.getByTestId('long'), { nativeEvent: { contentOffset: { x: 0, y }, layoutMeasurement: { width: 360, height: 700 }, contentSize: { width: 360, height: 4000 } } }));
    await scroll(100);
    expect(screen.getAllByTestId(/^r-/)).toHaveLength(ROWS);
    await scroll(2700);
    expect(screen.getAllByTestId(/^r-/)).toHaveLength(2 * ROWS);
    await scroll(2700);
    expect(screen.getAllByTestId(/^r-/)).toHaveLength(100);
  });
});

// Mohamed, 27 Dec: «مكتوب جنب أذكار المساء ابدأ ليه ولسه وقتها مجاش».
describe('the azkar of the day', () => {
  const day = { day: '2026-12-27', morning: 0 as const, evening: 0 as const, dhikr: 0, beads: 0, prayers: {} };
  const nav = { go: jest.fn(), back: jest.fn(), home: jest.fn(), openMushaf: jest.fn(), openBook: jest.fn(), openAzkar: jest.fn() };
  it.each([
    [new Date(2026, 11, 27, 4, 0), 'بعد الفجر', 'بعد العصر'],
    [new Date(2026, 11, 27, 6, 55), 'ابدأ', 'بعد العصر'],
    [new Date(2026, 11, 27, 16, 0), 'ابدأ', 'ابدأ'],
  ])('at %s', async (now, morning, evening) => {
    await renderWithApp(<AzkarRows day={day} finished={{ m: null, e: null }} nav={nav} />, { now });
    expect(screen.getByTestId('academy-azkar-m')).toHaveTextContent(new RegExp(`${morning}$`));
    expect(screen.getByTestId('academy-azkar-e')).toHaveTextContent(new RegExp(`${evening}$`));
  });
});
