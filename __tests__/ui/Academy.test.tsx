/**
 * «المسابقات والأكاديميات» (Mohamed, 22 Dec; board of that name): the whole way on the made-up
 * academy. A student enters and asks to join, the sheikh accepts and sets his wird, the student
 * opens it on the ayah, recites, and reads the answer; then the contests: registering, his days, the committee and the results.
 */
import { splitPhone } from '../../src/domain/academy';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Share } from 'react-native';
import { SAHABA } from '../../src/data/sahaba';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { Me, MyContest } from '../../src/domain/academy';
import { dateKey } from '../../src/domain/sessions';
import { academyText as A } from '../../src/i18n/academy';
import { AcademyError, type AcademyApi } from '../../src/services/academyApi';
import { demoAcademyApi } from '../../src/services/academyDemo';
import { AppShell } from '../../src/ui/AppShell';
import { academy } from '../../src/ui/academy/store';
import { at, renderWithApp } from '../helpers';


const press = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};
const type = async (id: string, text: string) => {
  await act(async () => {
    fireEvent.changeText(screen.getByTestId(id), text);
  });
};
const see = (id: string) => waitFor(() => expect(screen.getByTestId(id)).toBeTruthy());
const shell = () => <AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />;
const clock = () => at(16, 0);

const openAcademy = async () => {
  await press('tab-more');
  await press('more-academy');
};
const enter = async (role: 'student' | 'teacher' | 'admin') => {
  await see('academy-alnoor');
  await press('academy-alnoor');
  await press(`academy-role-${role}`);
  await press(role === 'student' ? 'academy-sign-up' : 'academy-sign-in');
  await see('academy-phone');
  // The last country stays chosen: back to Egypt by the list.
  await press('phone-country');
  await press('country-EG');
  await type('phone-number', '٠١٠٠١٢٣٤٥٦٧');
  await act(async () => academy.set({ agreed: true }));
  await press('phone-whatsapp');
  await see('academy-confirm');
  await press('confirm-open');
};
/** His request: only who he is. */
const fill = async () => {
  await see('join-name');
  await type('join-name', 'عبدالرحمن محمد علي');
  await type('join-day', '10');
  await type('join-month', '5');
  await type('join-year', '2015');
  await press('join-gender-m');
  await type('join-guardian', 'محمد علي');
  await press('join-guardian-ok');
  // Where he is written to is the number he signed in with, until he writes another; why he joins is a must (27 Dec).
  expect(screen.getByTestId('join-contact-number').props.value).toBe(splitPhone(academy.get().me!.phone)!.local);
  await type('join-message', 'أريد أن أحفظ جزء عمّ مع شيخ');
  await press('join-send');
};
/** His card, once he is in. */
const complete = async (search = 'مسعود', title = 'أحب أن أسمعه من غيري') => {
  await see('my-card');
  await press('my-card');
  await see('academy-join2');
  await press('join-grade');
  await press('grade-p6');
  await press('join-juz-5');
  await press('join-sahabi');
  await see('academy-sahaba');
  await type('sahaba-search', search);
  await press(`sahabi-${SAHABA.findIndex((x) => x.name === 'عبدالله بن مسعود')}`);
  expect(within(screen.getByTestId('sahabi-story')).getByText(title)).toBeTruthy();
  await press('sahabi-choose');
  await see('academy-join2');
  await press('card-save');
  await see('academy-home');
};
/** The manager takes a student who asked into the first circle. */
const accept = async (id: string) => {
  await see('part-pupils');
  await press('part-pupils');
  await see(`accept-${id}`);
  await press(`accept-${id}`);
  await press('place-c:h1');
  await waitFor(() => expect(screen.queryByTestId(`waiting-${id}`)).toBeNull());
  await press('top-back');
  await see('academy-manage');
};
const out = async () => {
  await press('academy-account-row');
  await see('account-out');
  await press('account-out');
  await press('account-out-yes');
  await see('academy-start');
};

beforeEach(() => {
  academy.use(demoAcademyApi(clock, 0));
});

it('is offered to everyone (Mohamed, 27 Dec), with «مرقوم» dimmed beside it', async () => {
  await renderWithApp(shell(), { now: clock() });
  await press('tab-more');
  expect(screen.getByTestId('more-academy')).toBeTruthy();
  expect(screen.getByTestId('more-marqoom').props.accessibilityState).toMatchObject({ disabled: true });
});

it('takes a student from his phone to his marks', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
  await renderWithApp(shell(), { now: clock() });
  await openAcademy();
  await see('academy-demo');

  // The phone's box says what is wrong, and the country is found by its number.
  await see('academy-alnoor');
  await press('academy-alnoor');
  await press('academy-sign-up');
  await act(async () => academy.set({ agreed: true }));
  await press('phone-whatsapp');
  expect(screen.getByTestId('phone-wrong')).toHaveTextContent(A.phone.problems.empty);
  await press('phone-country');
  await type('country-search', '٩٦٦');
  expect(screen.queryByTestId('country-EG')).toBeNull();
  await press('country-SA');
  expect(screen.getByTestId('phone-country')).toHaveTextContent(/\+966/);
  await type('phone-number', '0501234567');
  await act(async () => academy.set({ agreed: true }));
  await press('phone-whatsapp');
  await see('academy-confirm');
  expect(screen.getByTestId('confirm-code')).toHaveTextContent('٤٨٢٩١٦');
  await press('confirm-open');

  // Nothing filled: every box says so; then the request goes to the sheikh.
  await see('academy-join');
  await see('join-send');
  await press('join-send');
  expect(screen.getAllByTestId('academy-wrong').map((x) => x.props.children)).toEqual([A.join.problems.name, A.join.problems.birth, A.join.problems.gender, A.join.problems.message]);
  await fill();
  await see('academy-waiting');
  const id = academy.get().me!.students[0].id;
  await out();

  // The manager sees his proved number, and takes him into a circle.
  await enter('admin');
  await see('part-pupils');
  // «الآن»: who waits for him, before anything else (27 Dec).
  expect(screen.getByTestId('now-title')).toHaveTextContent(/طلبان ينتظرانك/);
  await accept(id);
  await out();

  // Its sheikh sets the wird.
  await enter('teacher');
  await see('academy-circle');
  await press('circle-tab-students');
  await press(`student-${id}`);
  await see('academy-wird');
  await press('range-from');
  await type('sura-search', 'الجاثية');
  await press('sura-45');
  await type('ayah-number', '99');
  expect(screen.getByTestId('ayah-done')).toBeDisabled();
  await type('ayah-number', '1');
  await press('ayah-done');
  await press('range-to');
  await press('sura-45');
  await type('ayah-number', '6');
  await press('ayah-done');
  expect(screen.getByTestId('range-size')).toHaveTextContent('٦ آيات، في صفحة واحدة');
  await press('wird-send');
  await see('academy-circle');
  await press('circle-tab-look');
  await out();

  // The student finds it, opens the mushaf on its first ayah, and comes back.
  await enter('student');
  await see('academy-home');
  expect(screen.getByTestId('my-circle')).toHaveTextContent(/حلقة الفجر/);
  await complete();
  expect(screen.queryByTestId('my-card')).toBeNull();
  const wird = screen.getByTestId(/^wird-w\d+$/);
  expect(wird).toHaveTextContent(/حفظ جديد الجاثية، من ١ إلى ٦ يُسمَّع غدًا/);
  const wid = String(wird.props.testID).slice(5);
  await press(`wird-open-${wid}`);
  await waitFor(() => expect(screen.queryByTestId('academy-home')).toBeNull());
  await act(async () => {
    fireEvent.press(screen.getByTestId('tab-more'));
  });
  await press('more-academy');
  await see('academy-home');
  await press(`wird-done-${wid}`);
  await waitFor(() => expect(screen.queryByTestId(`wird-done-${wid}`)).toBeNull());

  // A recording and its answer.
  await press('academy-recite');
  await see('academy-send');
  expect(screen.getByTestId('send-go')).toBeDisabled();
  await press('recorder-start');
  await press('recorder-stop');
  expect(screen.getByTestId('recorder-time')).toHaveTextContent('٠:١٢');
  await press('send-go');
  await see('academy-sent');
  await press('sent-done');
  await see('academy-home');

  // The prayers: not before their time, and an excuse with no reason.
  await press('academy-prayers-row');
  await see('prayer-fajr-m');
  expect(screen.queryByTestId('prayer-maghrib-m')).toBeNull();
  await press('prayer-fajr-h');
  await press('prayer-fajr-s');
  await press('prayer-asr-m');
  expect(screen.queryByTestId('prayer-asr-s')).toBeNull();
  await press('top-back');
  await waitFor(() => expect(screen.getByTestId('academy-prayers-row')).toHaveTextContent(/أجبت عن ٢ من ٥/));

  // The extra dhikr.
  await press('academy-dhikr-row');
  await press('dhikr-tap');
  await press('dhikr-tap');
  expect(screen.getByTestId('dhikr-count')).toHaveTextContent('٢');
  await press('top-back');

  // The contests: what this one asks, then a number of his own, and his day in it with no marks.
  await see('academy-contests-row');
  expect(screen.getByTestId('academy-contests-row')).toHaveTextContent(/مسابقتان مفتوحتان للتسجيل/);
  await press('academy-contests-row');
  await see('contest-c1');
  await press('contest-c1');
  await see('contest-began');
  expect(screen.getByText(A.contest.how)).toBeTruthy();
  await press('contest-enter');
  await see('contest-card');
  const number = /RM-2027-1003/;
  expect(screen.getByTestId('contest-number-latin')).toHaveTextContent(number);
  await press('contest-share');
  expect(share.mock.calls[0][0]).toEqual({ message: expect.stringMatching(number) });
  await press('contest-follow');
  await see('contest-days');
  expect(screen.getByTestId('contest-days')).toHaveTextContent('١٩ من ٢٧');
  expect(screen.getByTestId('contest-prayer-fajr')).toHaveTextContent(/البيت\+ السنة/);
  expect(screen.getByTestId('contest-prayer-maghrib')).toHaveTextContent(/لم تحن/);
  expect(screen.getByTestId('contest-dhikr')).toHaveTextContent(/ذكر الجبر: مرتان/);
  expect(screen.getByTestId('contest-day-0-none')).toBeTruthy();
  expect(screen.getByTestId('contest-day-18-part')).toBeTruthy();
  expect(screen.getByTestId('contest-day-19-ahead')).toBeTruthy();
  expect(screen.queryByText(/من ٧٠/)).toBeNull();
  await press('top-back');
  await see('contest-c2');
  await press('top-back');
  await see('academy-account-row');
  // He is reminded of it on his first page.
  expect(screen.getByTestId('contest-c1')).toBeTruthy();
  await out();

  // The sheikh hears it: a word at its moment, a grade, an answer.
  await enter('teacher');
  await see('circle-tab-tasmee');
  await press('circle-tab-tasmee');
  const mine = screen.getAllByTestId(/^inbox-/).find((x) => within(x).queryByText('عبدالرحمن محمد علي'))!;
  await act(async () => {
    fireEvent.press(mine);
  });
  await see('academy-review');
  expect(screen.getByTestId('review-send')).toBeDisabled();
  await press('review-comment');
  await type('review-note', 'أطِل المدّ');
  await press('review-note-add');
  await press('review-grade-repeat');
  await type('review-reply', 'أحسنت، أعد الموضع');
  await press('review-send');
  await see('academy-circle');
  await press('circle-tab-look');
  await press('look-contests');
  await see('contest-c1');
  // A teacher announces nothing, and gives no jabr.
  expect(screen.queryByTestId('contest-new')).toBeNull();
  await press('contest-c1');
  await see(`contestant-${id}`);
  await press(`contestant-${id}`);
  await see('judge-quran');
  expect(screen.queryByTestId('judge-jabr-up')).toBeNull();
  await type('judge-quran', '٧١');
  expect(screen.getByTestId('judge-save')).toBeDisabled();
  await type('judge-quran', '٦١');
  await press('judge-save');
  await see(`contestant-${id}`);
  await waitFor(() => expect(screen.getByTestId(`contestant-${id}`)).toHaveTextContent(/٦١/));
  await press('top-back');
  await press('top-back');
  await out();

  await enter('student');
  await see('academy-replies-row');
  expect(screen.getByTestId('academy-replies-row')).toHaveTextContent(/ردّ جديد/);
  await press('academy-replies-row');
  await waitFor(() => expect(screen.getByText('أحسنت، أعد الموضع')).toBeTruthy());
  expect(screen.getByText('أطِل المدّ')).toBeTruthy();
  share.mockRestore();
}, 60000);

it('gives the manager the contests: a new one, a change, the jabr, and the results on their day', async () => {
  const now = clock();
  await renderWithApp(shell(), { now });
  await openAcademy();
  await enter('admin');
  await see('part-contests');
  await press('part-contests');
  await see('contest-new');
  await press('contest-new');
  await see('contest-name');
  expect(screen.getByTestId('contest-save')).toBeDisabled();
  await type('contest-name', 'مسابقة الشتاء');
  await press('weight-0-down');
  expect(screen.getByTestId('contest-sum')).toHaveTextContent('المجموع ٩٥');
  expect(screen.getByTestId('contest-sum-wrong')).toBeTruthy();
  expect(screen.getByTestId('contest-save')).toBeDisabled();
  await press('weight-2-up');
  await press('contest-test');
  await press('contest-test-next');
  const day = screen.getAllByTestId(/^contest-test-\d{4}-\d\d-15$/)[0];
  await act(async () => {
    fireEvent.press(day);
  });
  expect(screen.getByTestId('contest-test')).toHaveTextContent(/١٥/);
  await press('contest-save');
  await see('contest-new');
  await waitFor(() => expect(screen.getByText('مسابقة الشتاء')).toBeTruthy());

  // The jabr starts from what a thousand suggest, in halves, and is his to change.
  await press('contest-c1');
  await see('academy-contestants');
  expect(screen.getByTestId('contest-publish')).toBeDisabled();
  expect(screen.getByTestId('publish-from')).toBeTruthy();
  const last = screen.getAllByTestId(/^contestant-/).at(-1)!;
  const who = String(last.props.testID);
  await press(who);
  await see('judge-jabr-value');
  await press('judge-jabr-up');
  await type('judge-quran', '٥٠');
  await press('judge-prayers-step-up');
  await press('judge-save');
  await see('academy-contestants');
  await waitFor(() => expect(screen.getByTestId(who)).toHaveTextContent(/٥٠/));

  // Moved to today, it can be announced.
  await press('contest-edit');
  await see('contest-start');
  await waitFor(() => expect(screen.getByTestId('contest-name').props.value).toBe('مسابقة رمضان'));
  await press('contest-test');
  await press(`contest-test-${dateKey(now)}`);
  await press('contest-save');
  await see('academy-contestants');
  await waitFor(() => expect(screen.getByTestId('contest-publish')).toBeEnabled());
  await press('contest-publish');
  await press('publish-yes');
  await waitFor(() => expect(screen.getByText(A.committee.announced)).toBeTruthy());
  await press('top-back');
  await press('top-back');
  // A request refused with two presses on the same button.
  await see('part-pupils');
  await press('part-pupils');
  await waitFor(() => expect(screen.getAllByTestId(/^refuse-/)).toHaveLength(1));
  await act(async () => {
    fireEvent.press(screen.getAllByTestId(/^refuse-/)[0]);
  });
  await act(async () => {
    fireEvent.press(screen.getAllByTestId(/^refuse-/)[0]);
  });
  // None waits any more: the page turns to those who are in.
  await waitFor(() => expect(screen.queryByTestId(/^refuse-/)).toBeNull());
  expect(screen.getAllByTestId(/^pupil-(?!new)/).length).toBeGreaterThan(0);
}, 30000);

it('asks a girl neither where she prayed nor why she is excused, and shows her the result', async () => {
  const api = demoAcademyApi(clock, 0);
  academy.use(api);
  await api.send('POST', 'login/start', { phone: '+201001234567' });
  let me = await api.send<Me>('POST', 'requests', { academy: 'alnoor', name: 'مريم محمد علي', birth: '2017-02-02', gender: 'f', grade: 'p4', teacher: 't3', guardian: 'محمد', guardianOk: true, juz: 3, mutun: [], sahabi: 'عائشة بنت أبي بكر' });
  const id = me.students[0].id;
  await api.send('POST', `requests/${id}`, { answer: 'accept', circle: 'h2' });
  me = await api.get<Me>('me');
  await api.send('POST', 'contests/c1/enter', { student: id });
  await api.send('PUT', 'contests/c1/marks', { student: id, quran: 610, jabr: 45 });
  academy.use(api, { ready: true, me, role: 'student', session: { token: 'demo', role: 'student', academyId: 'alnoor', student: id } });
  await renderWithApp(shell(), { now: clock() });
  await openAcademy();
  await see('academy-prayers-row');
  await press('academy-prayers-row');
  await see('prayer-fajr-h');
  expect(screen.queryByTestId('prayer-fajr-m')).toBeNull();
  expect(screen.queryByText(A.prayers.mosque)).toBeNull();
  expect(screen.getByTestId('prayer-fajr-h')).toHaveTextContent(A.prayers.prayed);
  expect(screen.getByTestId('prayers-guardian')).toBeTruthy();
  await press('prayer-fajr-h');
  await press('prayer-fajr-h');
  expect(screen.queryByTestId('prayer-fajr-s')).toBeNull();
  expect(screen.getByTestId('prayers-excused')).toHaveTextContent(/لا يطلع عليه غيرك، ولا يدخله التطبيق في الحساب/);
  await press('prayers-excused');
  expect(screen.queryByTestId('prayer-fajr-h')).toBeNull();
  await press('top-back');
  await see('contest-c1');

  const c1 = (await api.get<{ contests: MyContest[] }>('home', { student: id, day: dateKey(clock()) })).contests[0];
  await api.send('POST', 'contests', { ...c1, test: dateKey(clock()) });
  await api.send('POST', 'contests/c1/results');
  await press('contest-c1');
  await see('academy-result');
  expect(screen.getByTestId('result-total')).toHaveTextContent('٦٥٫٥');
  expect(screen.getByTestId('result-quran')).toHaveTextContent(/٦١ من ٧٠/);
  expect(screen.getByText('+ ٤٫٥')).toBeTruthy();
}, 30000);

describe('when something is wrong', () => {
  const failing = (word: string, when: (path: string) => boolean): AcademyApi => {
    const demo = demoAcademyApi(clock, 0);
    return {
      ...demo,
      get: async (path, q) => {
        if (when(path)) throw new AcademyError(word);
        return demo.get(path, q);
      },
      send: async (m, path, b) => {
        if (when(path)) throw new AcademyError(word);
        return demo.send(m, path, b);
      },
    };
  };
  it('says there is no network, and tries again', async () => {
    let down = true;
    academy.use(failing('offline', () => down));
    await renderWithApp(shell(), { now: clock() });
    await openAcademy();
    await see('academy-error');
    expect(screen.getByText(A.error('offline'))).toBeTruthy();
    down = false;
    await press('academy-retry');
    await see('academy-alnoor');
  });
  it('a phone nobody added as a teacher is told so, and may enter as a student', async () => {
    const demo = demoAcademyApi(clock, 0);
    academy.use({ ...demo, send: async (m, path, b) => {
      const r = await demo.send<Record<string, unknown>>(m, path, b);
      return (path === 'login/poll' ? { ...r, staff: [] } : r) as never;
    } });
    await renderWithApp(shell(), { now: clock() });
    await openAcademy();
    await enter('teacher');
    await see('academy-not-staff');
    // Measured with room to spare, or a Samsung phone drops the last word of a button.
    expect(within(screen.getByTestId('not-staff-other')).getByText(A.notStaff.other).props.children).toBe(`${A.notStaff.other} `);
    await press('not-staff-student');
    await see('academy-join');
  });
  it('a key that ended returns to the start', async () => {
    let ended = false;
    academy.use(failing('sign_in', (p) => ended && p === 'circle'));
    await renderWithApp(shell(), { now: clock() });
    await openAcademy();
    await enter('teacher');
    await see('look-contests');
    ended = true;
    await press('look-contests');
    await press('top-back');
    await see('academy-start');
  });
  it.each(['other', 'hidden'] as const)('the message came %s', async (state) => {
    const demo = demoAcademyApi(clock, 0);
    academy.use({ ...demo, send: async (m, path, b) => (path === 'login/poll' ? { state } : demo.send(m, path, b)) as never });
    await renderWithApp(shell(), { now: clock() });
    await openAcademy();
    await enter('student');
    await see('confirm-wrong');
    expect(screen.getByTestId('confirm-wrong')).toHaveTextContent(A.confirm[state]);
    await press('confirm-change');
    await see('academy-phone');
  });
  it('counts the code’s three minutes down, its circle turning, and says when they are over (25 Dec)', async () => {
    const demo = demoAcademyApi(clock, 60 * 60_000);
    academy.use({ ...demo, send: async (m, path, b) => (path === 'login/poll' ? { state: 'waiting' } : demo.send(m, path, b)) as never });
    await renderWithApp(shell(), { now: clock() });
    await openAcademy();
    await press('academy-alnoor');
    await press('academy-sign-in');
    await type('phone-number', '1001234567');
    await act(async () => academy.set({ agreed: true }));
    await press('phone-whatsapp');
    await see('academy-confirm');
    expect(screen.getByTestId('confirm-left')).toHaveTextContent('٣:٠٠');
    expect(screen.queryByTestId('academy-spin')).toBeNull();
    await press('confirm-open');
    await see('academy-spin');
    await act(async () => academy.set({ loginAt: Date.now() - 100_000 }));
    await waitFor(() => expect(screen.getByTestId('confirm-left')).toHaveTextContent(/١:(٢٠|١٩)/), { timeout: 3000 });
    await act(async () => academy.set({ loginAt: Date.now() - 190_000 }));
    await waitFor(() => expect(screen.getByTestId('confirm-wrong')).toHaveTextContent(A.confirm.expired), { timeout: 3000 });
    expect(screen.queryByTestId('confirm-code')).toBeNull();
    // Another code begins its own three minutes, and WhatsApp is to be opened again with it (26 Dec).
    await press('confirm-fresh');
    await waitFor(() => expect(screen.getByTestId('confirm-left')).toHaveTextContent('٣:٠٠'));
    expect(screen.queryByTestId('confirm-wrong')).toBeNull();
    expect(screen.queryByTestId('academy-spin')).toBeNull();
    // Or another number.
    await act(async () => academy.set({ loginAt: Date.now() - 190_000 }));
    await waitFor(() => expect(screen.getByTestId('confirm-wrong')).toBeTruthy(), { timeout: 3000 });
    await press('confirm-change');
    await see('academy-phone');
  });
  it("shows each academy in the look the owner gave it, and its own mark", async () => {
    const demo = demoAcademyApi(clock, 0);
    const logo = 'a'.repeat(32);
    const academies = [
      { id: 'x1', name: 'الأولى', place: '', look: { color: '#1E3A66', motion: 'waves', logo } },
      { id: 'x2', name: 'الثانية', place: '', look: { color: 'red', motion: 'fire', logo: '../me' } },
      { id: 'x3', name: 'الثالثة', place: '' },
    ];
    academy.use({ ...demo, logo: (x) => `https://site/v1/logos/${x}`, get: async (p, q) => (p === 'academies' ? { academies, sms: false } : demo.get(p, q)) as never });
    await renderWithApp(shell(), { now: clock() });
    await openAcademy();
    await see('academy-x1');
    const first = within(screen.getByTestId('academy-x1'));
    expect(first.getByTestId('look-waves')).toBeTruthy();
    expect(first.getByTestId('academy-mark').props.source).toEqual({ uri: `https://site/v1/logos/${logo}` });
    // A value this build does not know, or a name that is not a mark's, is not trusted.
    const second = within(screen.getByTestId('academy-x2'));
    expect(second.getByTestId('look-still')).toBeTruthy();
    expect(second.queryByTestId('academy-mark')).toBeNull();
    expect(within(screen.getByTestId('academy-x3')).getByTestId('look-stars')).toBeTruthy();
    // A mark that does not load leaves the book in its place.
    await act(async () => {
      fireEvent(first.getByTestId('academy-mark'), 'error');
    });
    expect(first.queryByTestId('academy-mark')).toBeNull();
  });
  it('deletes the account only after a clear yes', async () => {
    await renderWithApp(shell(), { now: clock() });
    await openAcademy();
    await enter('student');
    await fill();
    await see('academy-waiting');
    await press('academy-account-row');
    await see('account-settings');
    // Nothing that cannot be undone is on the page itself.
    expect(screen.queryByTestId('account-remove')).toBeNull();
    await press('account-settings');
    await press('account-remove');
    expect(screen.getByTestId('account-remove-warn')).toHaveTextContent(A.gone.all);
    await press('account-no');
    await press('account-remove');
    expect(screen.getByTestId('account-remove-send')).toBeDisabled();
    await press('account-remove-agree');
    // Nobody accepted him yet, so nobody is asked: it is gone at once.
    await press('account-remove-send');
    await see('academy-start');
    expect(academy.get().me).toBeNull();
  });
});

it('is there in the English app too, in English, and the server still gets the names it keeps', async () => {
  const demo = demoAcademyApi(clock, 0);
  const sent: unknown[] = [];
  academy.use({ ...demo, send: async (m, path, b) => (path === 'requests' ? (sent.push(b), demo.send(m, path, b)) : demo.send(m, path, b)) });
  await renderWithApp(shell(), { now: clock(), settings: { ...DEFAULT_SETTINGS, onboarded: true, language: 'en' } });
  await press('tab-more');
  expect(screen.getByTestId('more-academy')).toHaveTextContent('Academies and contests');
  await press('more-academy');
  await see('academy-alnoor');
  await press('academy-alnoor');
  expect(screen.getByTestId('academy-role-student')).toHaveTextContent(/Student/);
  expect(screen.getByTestId('academy-sign-in')).toHaveTextContent('Sign in');
  await press('academy-sign-up');
  await see('academy-phone');
  await press('phone-country');
  await type('country-search', 'saudi');
  expect(screen.getByTestId('country-SA')).toHaveTextContent(/Saudi Arabia/);
  await press('country-SA');
  await type('phone-number', '0501234567');
  await act(async () => academy.set({ agreed: true }));
  await press('phone-whatsapp');
  await see('academy-confirm');
  expect(screen.getByText('Send us this message')).toBeTruthy();
  await press('confirm-open');
  await fill();
  await see('academy-waiting');
  expect(screen.getByText('The academy received the request')).toBeTruthy();
  expect(sent).toEqual([expect.objectContaining({ academy: 'alnoor', gender: 'm' })]);
  // In, and his card: the companion shown in English, kept by the name the server knows.
  const id = academy.get().me!.students[0].id;
  await act(async () => {
    await demo.send('POST', `requests/${id}`, { answer: 'accept', circle: 'h1' });
    await academy.refresh();
  });
  await complete('masud', 'I love to hear it from another');
  expect(academy.get().me!.students[0]).toMatchObject({ sahabi: 'عبدالله بن مسعود', grade: 'p6', juz: 5 });
}, 60000);
