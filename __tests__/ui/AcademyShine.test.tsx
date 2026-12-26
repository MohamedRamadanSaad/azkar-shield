/** The academies' third stage (Mohamed, 25 Dec): tests and certificates, the report, branches, the log and the cup. */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Linking } from 'react-native';
import type { Me } from '../../src/domain/academy';
import type { StaffExam } from '../../src/domain/academyShine';
import { academyText as A } from '../../src/i18n/academy';
import { demoAcademyApi } from '../../src/services/academyDemo';
import { AppShell } from '../../src/ui/AppShell';
import { academy } from '../../src/ui/academy/store';
import { at, renderWithApp } from '../helpers';

const mockCapture = jest.fn(async (..._a: unknown[]) => 'file:///card.png');
const mockShare = jest.fn(async (..._a: unknown[]) => undefined);
jest.mock('react-native-view-shot', () => ({ captureRef: (...a: unknown[]) => mockCapture(...a) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: (...a: unknown[]) => mockShare(...a) }));
jest.mock('../../src/ui/useTestBuild', () => ({ useTestBuild: () => true }));

const S = A.shine;
const clock = () => at(16, 0);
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

it('sets a test for a student, then writes its result', async () => {
  const api = await as('teacher');
  await start();
  await press('look-exams');
  await see('exam-new');
  await press('exam-new');
  expect(screen.getByTestId('exam-save').props.accessibilityState.disabled).toBe(true);
  await press('exam-who');
  await press('who-s4');
  await press('who-done');
  await press('exam-save');
  const all = async () => (await api.get<{ exams: StaffExam[] }>('exams', { staff: 't1' })).exams;
  const mine = (await all()).find((x) => x.student === 's4')!;
  expect(mine).toMatchObject({ juz: 30, day: '2026-11-20', state: 'set' });
  await see(`exam-${mine.id}`);
  await press(`exam-${mine.id}`);
  await press('exam-grade-jayyid2');
  await press('exam-send');
  await waitFor(async () => expect((await all()).find((x) => x.id === mine.id)).toMatchObject({ state: 'passed', grade: 'jayyid2' }));
  expect(words(`exam-${mine.id}`).getByText(new RegExp(A.grade.jayyid2))).toBeTruthy();
});

it('gives the student his certificate, shares it as a picture, and shows the board without marks', async () => {
  const api = await as('student');
  const id = academy.get().session!.student!;
  await api.send('POST', 'exams', { students: [id], juz: 30, day: '2026-11-19', time: '', committee: '' });
  const exam = (await api.get<{ exams: StaffExam[] }>('exams', { staff: 'a1' })).exams.at(-1)!;
  await api.send('POST', `exams/${exam.id}`, { grade: 'mutqin' });
  await start();
  await see('honor-card');
  expect(words('honor-card').getByText(/عمر خالد/)).toBeTruthy();
  expect(words('honor-card').queryByText(new RegExp(A.grade.mutqin))).toBeNull();
  await press('academy-certs-row');
  await see('cert-share');
  expect(words('academy-certs').getAllByText(/عمر خالد علي/).length).toBeGreaterThan(0);
  await press('cert-share');
  await waitFor(() => expect(mockShare).toHaveBeenCalled());
  expect(mockCapture.mock.calls[0][1]).toMatchObject({ width: 1240, height: 1754 });
});

it('reports the month, and has each student’s ready for his guardian', async () => {
  await as('admin');
  await start();
  await press('part-report');
  await see('report-card');
  await press('report-send-s2');
  const text = decodeURIComponent(opened.mock.calls[0][0]);
  expect(text).toContain('حمزة خالد إبراهيم');
  expect(text).toContain(S.report.lineJuz(S.exams.juzN('٣٠')));
  // By branch: only its circles' students.
  await press('report-branch-f1');
  expect(screen.getByTestId('report-s2')).toBeTruthy();
});

it('shows the manager who is behind, the branches, the log and the cup', async () => {
  const api = await as('admin');
  await start();
  await press('part-watch');
  await see('watch-t1');
  expect(words('watch-t1').getByText(new RegExp(S.watch.behind))).toBeTruthy();
  await press('top-back');
  await see('part-branches');
  await press('part-branches');
  await see('branch-f1');
  await press('branch-new');
  await type('branch-name', 'فرع الرياض');
  await press('branch-save');
  await waitFor(() => expect(screen.getByText(/فرع الرياض/)).toBeTruthy());
  await press('top-back');
  await see('part-log');
  await press('part-log');
  await see('log-g3');
  expect(words('log-g3').getByText(/حذف حلقة: حلقة العصر/)).toBeTruthy();
  await press('top-back');
  await see('part-cups');
  await press('part-cups');
  await see('cup-enter');
  await press('cup-enter');
  await see('cup-mine');
  expect((await api.get<{ cups: { entered: boolean }[] }>('cups', { staff: 'a1' })).cups[0].entered).toBe(true);
});
