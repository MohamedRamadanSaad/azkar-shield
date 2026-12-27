/**
 * What an academy tells its students while the app is closed (Mohamed, 26 Dec): an announcement, his result, and
 * for a winner a notification with his cup. There is no push service yet, so the phone asks the academies' server
 * itself: every half hour or so in the background (Android gives the moment), and whenever the app is opened.
 * Pressed or not, the cup waits for him on the home page.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { CUP, metalOf } from '../art/cup';
import { ACADEMY_URL, ALERT_KINDS, firstName, type AcademyAlert } from '../domain/academy';
import { academyLang, academyText as A, setAcademyLang } from '../i18n/academy';
import { fmt, type Fmt } from '../i18n/format';
import { prayerVibration } from '../../modules/prayer-vibration';
import { httpAcademyApi, loadAcademySession, type AcademyApi } from './academyApi';
import { loadSettings } from './storage';

export const ALERTS_TASK = 'academy-alerts';
export const ACADEMY_CHANNEL = 'academy';
const TOLD = 'academy.told.v1';
const CUPS = 'academy.cups.v1';
/** What is older than this is read in the list, not told. */
const NEWS_SECS = 3 * 86400;
/** No more than this many at once: the rest are in their page. */
const AT_ONCE = 3;

/** The cups he has not seen yet, the newest last. */
let cups: readonly AcademyAlert[] = [];
const listeners = new Set<() => void>();
const setCups = (next: readonly AcademyAlert[]) => {
  cups = next;
  listeners.forEach((f) => f());
};
const read = async <T>(key: string): Promise<readonly T[] | null> => {
  try {
    const x: unknown = JSON.parse((await AsyncStorage.getItem(key)) ?? 'null');
    return Array.isArray(x) ? (x as T[]) : null;
  } catch {
    return null;
  }
};

export const academyCups = {
  get: () => cups,
  subscribe: (f: () => void) => {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
  load: async () => setCups((await read<AcademyAlert>(CUPS)) ?? []),
  /** He saw it: it does not come again. */
  seen: async (id: string) => {
    setCups(cups.filter((x) => x.id !== id));
    prayerVibration.dismissCup(id);
    await AsyncStorage.setItem(CUPS, JSON.stringify(cups)).catch(() => undefined);
  },
  /** He signed out: another's cup is not shown to who comes after him. */
  clear: async () => {
    setFeed(null);
    setCups([]);
    await AsyncStorage.removeItem(CUPS).catch(() => undefined);
  },
};

/** `v`: this app knows the kinds that came after the first bell; one it does not know yet is left out. */
const askAlerts = async (api: AcademyApi) => (await api.get<{ alerts: readonly AcademyAlert[] }>('alerts', { v: '2' })).alerts.filter((x) => ALERT_KINDS.includes(x.kind));

/** «الإشعارات» as the server last gave them; null until it has. */
let feed: readonly AcademyAlert[] | null = null;
const setFeed = (next: readonly AcademyAlert[] | null) => {
  feed = next;
  listeners.forEach((f) => f());
};
export const academyFeed = {
  get: () => feed,
  subscribe: academyCups.subscribe,
  load: async (api: AcademyApi) => setFeed(await askAlerts(api)),
  /** He opened the list: the bell is quiet until something else comes. */
  seen: async (api: AcademyApi) => {
    if (!feed?.some((x) => x.fresh)) return;
    await api.send('POST', 'alerts');
    setFeed((feed ?? []).map((x) => ({ ...x, fresh: false })));
  },
  clear: () => setFeed(null),
};

/** Its words, the same in the list and in the phone's notification. */
export function alertWords(said: AcademyAlert, f: Fmt): { readonly title: string; readonly body: string } {
  // An Arabic name inside another language's line keeps its own direction, and the line keeps its order.
  const own = (text: string) => (text && academyLang !== 'ar' && academyLang !== 'ur' ? `\u2068${text}\u2069` : text);
  const x = { ...said, who: own(said.who), title: said.kind === 'reply' || said.kind === 'examDone' || said.kind === 'news' ? said.title : own(said.title), academyName: own(said.academyName) };
  const t = A.alerts;
  const g = A.gone.alerts;
  const day = (key: string) => (key ? f.dayMonth(new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)))) : '');
  switch (x.kind) {
    case 'news':
      return { title: x.title, body: x.body };
    case 'result':
      return x.place ? { title: A.win.noteTitle(own(firstName(said.who)), A.win.place(x.place, f.num(x.place))), body: A.win.contest(x.title) } : { title: A.win.resultTitle(x.title), body: '' };
    case 'accepted':
      return { title: t.accepted(x.who), body: x.academyName };
    case 'declined':
      return { title: t.declined(x.who), body: x.body };
    case 'contest':
      return { title: t.contest(x.title), body: '' };
    case 'wird':
      return { title: t.wird, body: `${x.n > 1 ? `${t.wirds(x.n, f.num(x.n))}${A.comma}` : ''}${A.home.due(day(x.day))}` };
    case 'reply':
      return { title: x.title === 'tasmee' ? t.replyT : t.replyQ, body: '' };
    case 'exam':
      return { title: t.exam, body: `${A.juz(x.n, f.num(x.n))}${A.comma}${day(x.day)}` };
    case 'examDone':
      return { title: x.title === 'passed' ? t.passed : t.again, body: A.juz(x.n, f.num(x.n)) };
    case 'entry':
      return { title: t.entry(x.who), body: x.title };
    case 'application':
      return { title: t.application(x.title), body: x.who };
    case 'moved':
    case 'sheikh':
    case 'circle':
    case 'time':
      return { title: g[x.kind](x.title), body: '' };
    case 'holiday':
      return { title: g.holiday(x.title), body: g.from(day(x.day)) };
    case 'away':
    case 'late':
    case 'removal':
      return { title: g[x.kind](x.who), body: day(x.day) };
    case 'heard':
    case 'rated':
    case 'back':
      return { title: g[x.kind], body: '' };
    case 'examOff':
      return { title: g.examOff, body: A.juz(x.n, f.num(x.n)) };
    case 'examSet':
      return { title: g.examSet(x.who), body: `${A.juz(x.n, f.num(x.n))}${A.comma}${day(x.day)}` };
    case 'hisExam':
      return { title: g.hisExam(x.who), body: `${said.title === 'passed' ? g.passed : g.again}${A.comma}${A.juz(x.n, f.num(x.n))}` };
    case 'hisResult':
      return { title: g.hisResult(x.who), body: [x.place ? A.win.place(x.place, f.num(x.place)) : '', A.win.contest(x.title)].filter(Boolean).join(A.comma) };
    default:
      return { title: t[x.kind](x.who), body: '' };
  }
}

type Api = Pick<typeof Notifications, 'scheduleNotificationAsync' | 'setNotificationChannelAsync' | 'getPermissionsAsync'>;

/** One notification: the winner's own with his cup, else a plain one that opens its page. */
async function tell(x: AcademyAlert, f: Fmt, api: Api): Promise<void> {
  const num = f.num;
  if (x.kind === 'result' && x.place) {
    const place = A.win.place(x.place, num(x.place));
    const title = A.win.noteTitle(firstName(x.who), place);
    const body = A.win.noteBody(x.title);
    if (prayerVibration.showCup({ id: x.id, title, body, place, number: num(x.place), link: 'muslimshield://cup', channel: ACADEMY_CHANNEL, channelName: A.win.channel, cup: CUP, metal: metalOf(x.place) })) return;
    await api.scheduleNotificationAsync({ identifier: x.id, content: { title, body, sound: true, data: { kind: 'academy-cup' } }, trigger: { channelId: ACADEMY_CHANNEL } });
    return;
  }
  const { title, body } = alertWords(x, f);
  await api.scheduleNotificationAsync({
    identifier: x.id,
    content: { title, body: x.kind === 'result' ? A.win.resultBody(firstName(x.who)) : body, sound: true, data: { kind: 'academy-alert', alert: x } },
    trigger: { channelId: ACADEMY_CHANNEL },
  });
}

let going: Promise<void> | null = null;
/** Asks the server and tells what is new. `open`: the app is in front of him, so a cup is shown there with no notification. */
export function checkAcademyAlerts(open: boolean, server?: AcademyApi, api: Api = Notifications, now: () => number = Date.now): Promise<void> {
  going ??= check(open, server, api, now)
    // No network, or a server older than this: asked again next time.
    .catch(() => undefined)
    .finally(() => {
      going = null;
    });
  return going;
}

async function check(open: boolean, server: AcademyApi | undefined, api: Api, now: () => number): Promise<void> {
  const session = await loadAcademySession();
  if (!session || (!server && !ACADEMY_URL)) return;
  const from = server ?? httpAcademyApi(ACADEMY_URL!);
  from.setToken(session.token);
  const alerts = await askAlerts(from);
  setFeed(alerts);
  const told = (await read<string>(TOLD)) ?? [];
  // What he already saw in the list is not told, but a cup he has not been shown still is.
  const fresh = alerts.filter((x) => (x.fresh || (x.kind === 'result' && x.place > 0)) && !told.includes(x.id));
  if (!fresh.length) return;
  // Kept first: whatever happens next, nobody is told the same thing twice.
  await AsyncStorage.setItem(TOLD, JSON.stringify([...told, ...fresh.map((x) => x.id)].slice(-300)));
  const won = fresh.filter((x) => x.kind === 'result' && x.place > 0);
  if (won.length) {
    setCups([...((await read<AcademyAlert>(CUPS)) ?? cups), ...won]);
    await AsyncStorage.setItem(CUPS, JSON.stringify(cups));
  }
  const say = fresh.filter((x) => x.at > now() / 1000 - NEWS_SECS && !(open && x.place > 0)).slice(0, AT_ONCE);
  if (!say.length || !(await api.getPermissionsAsync()).granted) return;
  const settings = await loadSettings();
  const f = fmt(settings.language);
  setAcademyLang(settings.language);
  await api.setNotificationChannelAsync(ACADEMY_CHANNEL, { name: A.win.channel, importance: Notifications.AndroidImportance.HIGH });
  for (const x of say) await tell(x, f, api);
}

/** Signed in, the phone asks by itself; signed out, it stops. Loaded here: neither module is in the tests. */
export async function keepAcademyAlerts(on: boolean): Promise<void> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Tasks = require('expo-task-manager') as typeof import('expo-task-manager');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Background = require('expo-background-task') as typeof import('expo-background-task');
    const is = await Tasks.isTaskRegisteredAsync(ALERTS_TASK);
    if (on && !is) await Background.registerTaskAsync(ALERTS_TASK, { minimumInterval: 30 });
    else if (!on && is) await Background.unregisterTaskAsync(ALERTS_TASK);
  } catch {
    // Not on this phone: he is told when he opens the app.
  }
}
