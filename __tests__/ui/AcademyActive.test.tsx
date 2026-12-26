/**
 * The academies act with who opens them (Mohamed, 26 and 27 Dec): the marks of a contest on one page, its rule and its
 * announcement, the bell, the sheikh's next class, and no word that contradicts what is beside it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { AcademyAlert, Me } from '../../src/domain/academy';
import { dateKey } from '../../src/domain/sessions';
import { academyText as A } from '../../src/i18n/academy';
import { academyCups } from '../../src/services/academyAlerts';
import { demoAcademyApi } from '../../src/services/academyDemo';
import { AppShell } from '../../src/ui/AppShell';
import { academy } from '../../src/ui/academy/store';
import { at, renderWithApp } from '../helpers';

jest.mock('../../src/ui/useTestBuild', () => ({ useTestBuild: () => true }));
const clock = () => at(16, 0);
const press = (id: string) => act(async () => void fireEvent.press(screen.getByTestId(id)));
const type = (id: string, text: string) => act(async () => void fireEvent.changeText(screen.getByTestId(id), text));
const see = (id: string) => waitFor(() => expect(screen.getByTestId(id)).toBeTruthy(), { timeout: 4000 });
const gone = (id: string) => waitFor(() => expect(screen.queryByTestId(id)).toBeNull());

const open = async (role: 'admin' | 'teacher') => {
  const api = demoAcademyApi(clock, 0);
  await api.send('POST', 'login/start', { phone: '+201001234567' });
  academy.use(api, { ready: true, role, me: await api.get<Me>('me'), session: { token: 'demo', role, academyId: 'alnoor' } });
  await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { now: clock });
  await press('tab-more');
  await press('more-academy');
  return api;
};

it('announces a contest with its rule, and takes everyone\'s marks on one page', async () => {
  const api = await open('admin');
  const sent = jest.spyOn(api, 'send');
  await see('part-contests');
  await press('part-contests');
  await see('contest-new');
  await press('contest-new');
  await see('contest-name');
  await type('contest-name', 'مسابقة الشتاء');
  // «كل ٥٠٠ بـ ١٫٥ ٪»
  await type('jabr-per', '٠');
  expect(screen.getByTestId('jabr-wrong')).toBeTruthy();
  expect(screen.getByTestId('contest-save')).toBeDisabled();
  await type('jabr-per', '٥٠٠');
  await type('jabr-gives', '١٫٥');
  expect(screen.getByTestId('jabr-gives').props.value).toBe('١٫٥');
  await press('contest-winners-up');
  expect(screen.getByTestId('contest-tell-body').props.value).toMatch(/المطلوب: .*\nيبدأ الحساب/);
  await press('contest-save');
  await see('contest-new');
  expect(sent).toHaveBeenCalledWith('POST', 'contests', expect.objectContaining({ per: 500, jabr: 15, winners: 4, news: { title: 'مسابقة جديدة: مسابقة الشتاء', body: expect.stringContaining('المطلوب') } }));

  await press('contest-c1');
  await see('contest-marks');
  await press('contest-marks');
  await see('marks-save');
  const boxes = screen.getAllByTestId(/^marks-quran-/).map((x) => String(x.props.testID));
  expect(boxes).toHaveLength(3);
  expect(screen.getByTestId('marks-save')).toBeDisabled();
  await type(boxes[2], '٧١');
  expect(screen.getByTestId('marks-wrong')).toBeTruthy();
  expect(screen.getByTestId('marks-save')).toBeDisabled();
  for (const [i, n] of ['٧٠', '٦٥', '٦٠'].entries()) await type(boxes[i], n);
  await press('marks-save');
  await see('marks-saved');
  const { rows } = await api.get<{ rows: { quran: number }[] }>('contests/c1', { staff: 'a1', day: dateKey(clock()) });
  expect(rows.map((x) => x.quran).sort()).toEqual([600, 650, 700]);
}, 30000);

it('rings for the manager, and opens what he presses', async () => {
  await open('admin');
  await see('academy-bell-count');
  await press('academy-bell');
  await see('academy-alerts');
  const lines = await waitFor(() => screen.getAllByTestId(/^alert-request-/));
  expect(lines[0]).toHaveTextContent(/طلب اشتراك: /);
  await press(String(lines[0].props.testID));
  await see('academy-pupils');
  await press('top-back');
  await see('academy-alerts');
  await press('top-back');
  // He opened the list: the bell is quiet.
  await see('academy-bell');
  await gone('academy-bell-count');
}, 30000);

it('shows the sheikh his next class first, and marks what he heard in its place', async () => {
  const api = await open('teacher');
  await see('next-class');
  const first = screen.getAllByTestId(/^next-(?!class|students|attendance|enter|all)/)[0];
  expect(first).toHaveTextContent(new RegExp(`${A.next.nothing}|يُسمّع|يراجع`));
  const id = String(first.props.testID).slice(5);
  await act(async () => void (await api.send('POST', 'wirds', { students: [id], kind: 'new', from: [67, 1], to: [67, 14], due: dateKey(clock()) })));
  await press(`next-${id}`);
  await see('academy-wird');
  await press('top-back');
  await see(`heard-${id}`);
  expect(screen.getByTestId(`next-${id}`)).toHaveTextContent(/يُسمّع الملك/);
  await press(`heard-${id}`);
  await gone(`heard-${id}`);
}, 30000);

it('brings the cup over home with his place, once', async () => {
  const won: AcademyAlert = { id: 'result-c1-s1', kind: 'result', student: 's1', staff: '', academy: 'alnoor', academyName: '', who: 'أنس محمد علي', ref: 'c1', title: 'مسابقة الشتاء', body: '', place: 2, total: 920, n: 0, day: '', at: 1, fresh: true };
  const get = jest.spyOn(academyCups, 'get').mockReturnValue([won]);
  const seen = jest.spyOn(academyCups, 'seen').mockResolvedValue();
  academy.use(demoAcademyApi(clock, 0), { ready: true });
  await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { now: clock });
  await see('winner-cup');
  expect(screen.getByTestId('winner-place')).toHaveTextContent('المركز الثاني');
  await press('winner-close');
  expect(seen).toHaveBeenCalledWith('result-c1-s1');
  get.mockRestore();
  seen.mockRestore();
}, 20000);

it('squeezes no button beside another: each in a row has its share', () => {
  const dir = join(__dirname, '../../src/ui/academy');
  for (const file of readdirSync(dir).filter((x) => x.endsWith('.tsx'))) {
    const text = readFileSync(join(dir, file), 'utf8');
    for (const at_ of [...text.matchAll(/<View style=\{k\.buttons\}>/g)].map((m) => m.index!)) {
      const block = text.slice(at_, text.indexOf('</View>', at_));
      for (const b of block.match(/<Button\b[^>]*/g) ?? []) expect([file, b.slice(0, 60), /\sflex\s/.test(b)]).toEqual([file, b.slice(0, 60), true]);
    }
  }
});

it('never says «بلا حلقة» of a student', () => {
  expect(JSON.stringify(A)).not.toContain('بلا حلقة');
});
