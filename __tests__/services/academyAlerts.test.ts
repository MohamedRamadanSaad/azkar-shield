/** What the phone tells while the app is closed: once, only what is new, and a winner's cup kept until he sees it. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ALERT_KINDS, type AcademyAlert } from '../../src/domain/academy';
import { setAcademyLang } from '../../src/i18n/academy';
import { fmt } from '../../src/i18n/format';
import { saveAcademySession, type AcademyApi } from '../../src/services/academyApi';
import { academyCups, academyFeed, alertWords, checkAcademyAlerts } from '../../src/services/academyAlerts';
import { openTargetOf } from '../../src/services/notifications';
import { alertTarget, openForTarget, parseDeepLink } from '../../src/ui/routes';

const NOW = Date.UTC(2026, 11, 27, 9);
const one = (id: string, more: Partial<AcademyAlert>): AcademyAlert => ({ id, kind: 'news', student: 's1', staff: '', academy: 'a', academyName: 'النور', who: 'أنس محمد علي', ref: '', title: 'مسابقة جديدة: الشتاء', body: 'سجّل الآن', place: 0, total: 0, n: 0, day: '', at: NOW / 1000 - 60, fresh: true, ...more });
let list: AcademyAlert[] = [];
const server = { get: async () => ({ alerts: list }), send: jest.fn(async () => ({ ok: true })), setToken: jest.fn() } as unknown as AcademyApi;
const phone = { scheduleNotificationAsync: jest.fn(async () => ''), setNotificationChannelAsync: jest.fn(async () => null), getPermissionsAsync: jest.fn(async () => ({ granted: true })) } as never as Parameters<typeof checkAcademyAlerts>[2] & { scheduleNotificationAsync: jest.Mock; getPermissionsAsync: jest.Mock };
const check = (open = false) => checkAcademyAlerts(open, server, phone, () => NOW);
const said = () => phone.scheduleNotificationAsync.mock.calls.map(([x]) => (x as { content: { title: string } }).content.title);

beforeEach(async () => {
  await AsyncStorage.clear();
  await academyCups.load();
  phone.scheduleNotificationAsync.mockClear();
  await saveAcademySession({ token: 't', role: 'student', academyId: 'a' });
});

it('tells each thing once, and nothing that was read or is old', async () => {
  list = [one('news-1', {}), one('news-2', { title: 'قرأه', fresh: false }), one('news-3', { title: 'قديم', at: NOW / 1000 - 9 * 86400 }), one('request-1', { kind: 'request', staff: 'f', student: '', who: 'بلال خالد حسن' })];
  await check();
  expect(said()).toEqual(['مسابقة جديدة: الشتاء', 'طلب اشتراك: بلال خالد حسن']);
  await check();
  expect(said()).toHaveLength(2);
  expect(academyFeed.get()).toHaveLength(4);
  await academyFeed.seen(server);
  expect(academyFeed.get()?.some((x) => x.fresh)).toBe(false);
});

it('keeps a winner\'s cup until it is seen, with the app closed or open', async () => {
  list = [one('result-c1', { kind: 'result', title: 'مسابقة الشتاء', place: 1, total: 1000, ref: 'c1' })];
  await check();
  expect(said()).toEqual(['مبارك يا أنس، المركز الأول']);
  // The app was closed in between.
  await academyCups.load();
  expect(academyCups.get().map((x) => x.id)).toEqual(['result-c1']);
  await academyCups.seen('result-c1');
  await check(true);
  expect(academyCups.get()).toEqual([]);
  // Open before him, the cup comes with no notification.
  list = [one('result-c2', { kind: 'result', title: 'مسابقة رمضان', place: 2, ref: 'c2' }), one('result-c3', { kind: 'result', title: 'مسابقة العيد', ref: 'c3' })];
  phone.scheduleNotificationAsync.mockClear();
  await check(true);
  expect(academyCups.get().map((x) => x.place)).toEqual([2]);
  expect(said()).toEqual(['ظهرت نتيجة مسابقة العيد']);
});

it('says nothing signed out, without the permission, or to a server that does not know it', async () => {
  list = [one('news-9', {})];
  phone.getPermissionsAsync.mockResolvedValueOnce({ granted: false });
  await check();
  await saveAcademySession(null);
  await check();
  await checkAcademyAlerts(false, { ...server, get: async () => { throw new Error('not_found'); } } as AcademyApi, phone);
  expect(said()).toEqual([]);
});

it('opens what it is about', () => {
  expect(openTargetOf({ kind: 'academy-cup' })).toBe('cup');
  expect(openForTarget('cup')).toEqual({ route: { name: 'home' } });
  expect(alertTarget(openTargetOf({ kind: 'academy-alert', alert: { id: 'news-new-c1-s1' } })!)).toBe('news-new-c1-s1');
  expect(openTargetOf({ kind: 'academy-alert', alert: { id: '../x' } })).toBe('academy');
  expect(alertTarget('academy')).toBeNull();
  expect(parseDeepLink('muslimshield://cup').cup).toBe(true);
  expect(parseDeepLink('muslimshield://cupboard').cup).toBeUndefined();
});

it('knows what reaches each one, and leaves out a kind it does not know', async () => {
  const f = fmt('ar');
  list = [one('x', { kind: 'tomorrow' as never }), one('away-1', { kind: 'away', day: '2026-12-27' }), one('rated-1', { kind: 'rated', staff: 'f', student: '' })];
  const ask = jest.fn(async (_path: string, _q?: Record<string, string>) => ({ alerts: list }));
  await academyFeed.load({ ...server, get: ask as never } as AcademyApi);
  expect(ask).toHaveBeenCalledWith('alerts', { v: '2' });
  expect(academyFeed.get()?.map((x) => x.kind)).toEqual(['away', 'rated']);
  expect(alertWords(one('a', { kind: 'removal' }), f).title).toBe('طلب حذف: أنس محمد علي');
  expect(alertWords(one('a', { kind: 'moved', title: 'حلقة الفجر' }), f).title).toBe('حلقتك الآن: حلقة الفجر');
  expect(alertWords(one('a', { kind: 'hisExam', title: 'passed', n: 1 }), f)).toEqual({ title: 'نتيجة اختبار: أنس محمد علي', body: 'اجتاز الاختبار، جزء واحد' });
  // Every kind says something, in every language.
  for (const lang of ['ar', 'en', 'ur', 'fr', 'de', 'pt'] as const) {
    setAcademyLang(lang);
    for (const kind of ALERT_KINDS) expect(alertWords(one('a', { kind, title: 'x', day: '2026-12-27', n: 2 }), f).title).toBeTruthy();
  }
  setAcademyLang('ar');
});
