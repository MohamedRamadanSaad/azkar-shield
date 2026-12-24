/**
 * «المسابقات والأكاديميات» (Mohamed, 22 Dec; board of that name): the whole way on the made-up
 * academy. A student enters and asks to join, the sheikh accepts and sets his wird, the student
 * opens it on the ayah, recites, and reads the answer; then the marks and the contest's number.
 */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Share } from 'react-native';
import { SAHABA } from '../../src/data/sahaba';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { academyText as A } from '../../src/i18n/academy';
import { AcademyError, type AcademyApi } from '../../src/services/academyApi';
import { demoAcademyApi } from '../../src/services/academyDemo';
import { AppShell } from '../../src/ui/AppShell';
import { academy } from '../../src/ui/academy/store';
import { at, renderWithApp } from '../helpers';

let mockTestBuild = true;
jest.mock('../../src/ui/useTestBuild', () => ({ useTestBuild: () => mockTestBuild }));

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
  await see('academy-start');
  await see(`academy-role-${role}`);
  await press(`academy-role-${role}`);
  await press('academy-next');
  await see('academy-phone');
  // The last country stays chosen: back to Egypt by the list.
  await press('phone-country');
  await press('country-EG');
  await type('phone-number', '٠١٠٠١٢٣٤٥٦٧');
  await press('phone-whatsapp');
  await see('academy-confirm');
  await press('confirm-open');
};
const fill = async (search = 'مسعود', title = 'أحب أن أسمعه من غيري') => {
  await see('join-name');
  await type('join-name', 'عبدالرحمن محمد علي');
  await type('join-day', '10');
  await type('join-month', '5');
  await type('join-year', '2015');
  await press('join-grade');
  await press('grade-p6');
  await press('join-gender-m');
  await press('join-teacher');
  await press('teacher-t1');
  await type('join-guardian', 'محمد علي');
  await press('join-guardian-ok');
  await press('join-next');
  await see('academy-join2');
  await press('join-juz-5');
  await press('join-sahabi');
  await see('academy-sahaba');
  await type('sahaba-search', search);
  await press(`sahabi-${SAHABA.findIndex((x) => x.name === 'عبدالله بن مسعود')}`);
  expect(within(screen.getByTestId('sahabi-story')).getByText(title)).toBeTruthy();
  await press('sahabi-choose');
  await see('academy-join2');
  await press('join-send');
};
const out = async () => {
  await press('academy-account-row');
  await press('account-out');
  await see('academy-start');
};

beforeEach(() => {
  mockTestBuild = true;
  academy.use(demoAcademyApi(clock, 0));
});

it('is offered in test builds only, until the server is up', async () => {
  mockTestBuild = false;
  await renderWithApp(shell(), { now: clock() });
  await press('tab-more');
  expect(screen.queryByTestId('more-academy')).toBeNull();
});

it('takes a student from his phone to his marks', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
  await renderWithApp(shell(), { now: clock() });
  await openAcademy();
  await see('academy-demo');

  // The phone's box says what is wrong, and the country is found by its number.
  await see('academy-next');
  await press('academy-next');
  await press('phone-whatsapp');
  expect(screen.getByTestId('phone-wrong')).toHaveTextContent(A.phone.problems.empty);
  await press('phone-country');
  await type('country-search', '٩٦٦');
  expect(screen.queryByTestId('country-EG')).toBeNull();
  await press('country-SA');
  expect(screen.getByTestId('phone-country')).toHaveTextContent(/\+966/);
  await type('phone-number', '0501234567');
  await press('phone-whatsapp');
  await see('academy-confirm');
  expect(screen.getByTestId('confirm-code')).toHaveTextContent('٤٨٢٩١٦');
  await press('confirm-open');

  // Nothing filled: every box says so; then the request goes to the sheikh.
  await see('academy-join');
  await see('join-next');
  await press('join-next');
  expect(screen.getAllByTestId('academy-wrong').map((x) => x.props.children)).toEqual([A.join.problems.name, A.join.problems.birth, A.join.problems.grade, A.join.problems.gender, A.join.problems.teacher]);
  await fill();
  await see('academy-waiting');
  await out();

  // The sheikh accepts, and sets the wird.
  await enter('teacher');
  await see('academy-circle');
  await see('circle-tab-requests');
  await press('circle-tab-requests');
  const id = academy.get().me!.students[0].id;
  await press(`request-${id}`);
  expect(screen.getByTestId('request-phone-latin')).toHaveTextContent('+201001234567');
  await press('request-accept');
  await see('academy-circle');
  await waitFor(() => expect(screen.queryByTestId(`request-${id}`)).toBeNull());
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
  const wird = screen.getByTestId(/^wird-w\d+$/);
  expect(wird).toHaveTextContent(/حفظ جديدالجاثية، من ١ إلى ٦يُسمَّع غدًا/);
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

  // The contest: a number from a thousand, kept when the level changes.
  await see('academy-contest-row');
  await press('academy-contest-row');
  await see('contest-juz5');
  await press('contest-enter');
  await see('contest-card');
  expect(screen.getByTestId('contest-number-latin')).toHaveTextContent('RM-2026-1000');
  await press('contest-share');
  expect(share.mock.calls[0][0]).toEqual({ message: expect.stringContaining('RM-2026-1000') });
  await press('contest-change');
  await press('contest-juz10');
  await press('contest-enter');
  await waitFor(() => expect(screen.getByTestId('contest-number-latin')).toHaveTextContent('RM-2026-1000'));
  await press('top-back');
  await see('academy-account-row');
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
  await press('look-results');
  await see(`result-${id}`);
  await press(`result-${id}`);
  // The extra marks are the manager's.
  expect(screen.queryByTestId('mark-extra')).toBeNull();
  await type('mark-hifz', '٧١');
  await press('mark-save');
  await waitFor(() => expect(screen.getByTestId(`result-${id}`)).toHaveTextContent(/٧١/));
  await press('top-back');
  await out();

  await enter('student');
  await see('academy-replies-row');
  expect(screen.getByTestId('academy-replies-row')).toHaveTextContent(/ردّ جديد/);
  await press('academy-replies-row');
  await waitFor(() => expect(screen.getByText('أحسنت، أعد الموضع')).toBeTruthy());
  expect(screen.getByText('أطِل المدّ')).toBeTruthy();
  await press('top-back');
  await press('academy-score-row');
  await see('score-total');
  expect(screen.getByTestId('score-hifz')).toHaveTextContent(/٧١ من ٨٠/);
  share.mockRestore();
}, 60000);

it('gives the manager the extra marks and every circle', async () => {
  await renderWithApp(shell(), { now: clock() });
  await openAcademy();
  await enter('admin');
  await see('look-results');
  expect(screen.getByText(A.circle.teachers)).toBeTruthy();
  await press('look-results');
  const first = (await screen.findAllByTestId(/^result-/))[0];
  await act(async () => {
    fireEvent.press(first);
  });
  await press('mark-extra-9');
  await press('mark-save');
  await waitFor(() => expect(screen.queryByTestId('mark-sheet')).toBeNull());
  await press('top-back');
  await press('circle-tab-requests');
  await act(async () => {
    fireEvent.press(screen.getAllByTestId(/^request-/)[0]);
  });
  await press('request-decline');
  await type('request-reason', 'الحلقة ممتلئة');
  await press('request-decline-yes');
  await see('academy-circle');
  await waitFor(() => expect(screen.getByText(A.circle.noRequests)).toBeTruthy());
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
    await see('academy-role-student');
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
    await press('not-staff-student');
    await see('academy-join');
  });
  it('a key that ended returns to the start', async () => {
    let ended = false;
    academy.use(failing('sign_in', (p) => ended && p === 'circle'));
    await renderWithApp(shell(), { now: clock() });
    await openAcademy();
    await enter('teacher');
    await see('look-results');
    ended = true;
    await press('look-results');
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
    await press('account-remove');
    expect(screen.getByTestId('account-sure')).toHaveTextContent(A.account.removeAsk);
    await press('account-remove-no');
    await press('account-remove');
    await press('account-remove-yes');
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
  expect(screen.getByTestId('more-academy')).toHaveTextContent('Contests and academies');
  await press('more-academy');
  await see('academy-role-student');
  expect(screen.getByTestId('academy-role-student')).toHaveTextContent(/Student/);
  await press('academy-next');
  await see('academy-phone');
  await press('phone-country');
  await type('country-search', 'saudi');
  expect(screen.getByTestId('country-SA')).toHaveTextContent(/Saudi Arabia/);
  await press('country-SA');
  await type('phone-number', '0501234567');
  await press('phone-whatsapp');
  await see('academy-confirm');
  expect(screen.getByText('Send us this message')).toBeTruthy();
  await press('confirm-open');
  await fill('masud', 'I love to hear it from another');
  await see('academy-waiting');
  expect(screen.getByText('Your request is with the teacher')).toBeTruthy();
  expect(sent).toEqual([expect.objectContaining({ sahabi: 'عبدالله بن مسعود' })]);
}, 60000);
