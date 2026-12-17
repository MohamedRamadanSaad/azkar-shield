/**
 * «أدوات التجربة» (Mohamed, 16 Dec): on test builds only (domain/appUpdate isTestBuild), the
 * «طالب العلم» notifications on demand, 15 seconds after the button (time to lock the phone: one seen while unlocked is not kept on the lock screen), exactly as the real ones
 * are sent (same channel, same buttons), so they can be checked on the lock screen.
 */
import * as Notifications from 'expo-notifications';
import { nudgesAt, type PlannedNotification } from '../domain/notificationPlan';
import type { TalibQuiz } from '../domain/talib';
import type { Settings } from '../domain/types';
import { STRINGS } from '../i18n/strings';
import { liveTestNudges, pendingTests, QUIZ_ACTION, quizCategory, testNudges, toRequest, type VibrationSink } from './notifications';
import { prayerVibration } from '../../modules/prayer-vibration';

type Api = Pick<typeof Notifications, 'scheduleNotificationAsync'> & Partial<Pick<typeof Notifications, 'setNotificationCategoryAsync'>>;

/** The day's lesson reminder, with this opening of a hadith (or the general line when none). */
export async function testTalibReminder(settings: Settings, opening: string | null, now: Date = new Date(), api: Api = Notifications, seconds = 15): Promise<void> {
  const t = STRINGS[settings.language];
  const p: PlannedNotification = {
    id: 'test-talib',
    at: new Date(now.getTime() + seconds * 1000),
    kind: 'talib',
    title: t.talib.notifTitle,
    body: opening ? t.talib.notifSaid(opening) : t.talib.popupTitle,
  };
  const req = toRequest(p, settings);
  pendingTests.set(p.id, req);
  await api.scheduleNotificationAsync(req);
}

/** The question after the prayer, with its three answers as buttons. */
export async function testTalibQuiz(settings: Settings, q: TalibQuiz, now: Date = new Date(), api: Api = Notifications, seconds = 15): Promise<void> {
  const t = STRINGS[settings.language];
  const p: PlannedNotification = {
    id: 'test-talibquiz',
    at: new Date(now.getTime() + seconds * 1000),
    kind: 'talib-quiz',
    title: t.talib.quizTitle,
    body: `«${q.text}»`,
    options: q.options,
  };
  try {
    await api.setNotificationCategoryAsync?.(
      quizCategory(p),
      q.options.map((o, i) => ({ identifier: QUIZ_ACTION(i), buttonTitle: o, options: { opensAppToForeground: true } })),
    );
  } catch {
    // Without the buttons it still opens the question.
  }
  const req = toRequest(p, settings);
  // Kept until it shows: saving the question reschedules everything (notifications pendingTests).
  pendingTests.set(p.id, req);
  await api.scheduleNotificationAsync(req);
}

/**
 * «تنبيه باهتزاز حتى فتح الأذكار» on demand (Mohamed, 17 Dec): 15 seconds after the button, the
 * azkar reminder of this half of the day (morning before noon, evening after) and the taps every
 * second. Tapping the reminder, or opening any azkar list, stops them; else they end after five
 * minutes. It works whether the setting is on or off.
 */
export async function testAzkarNudge(
  settings: Settings,
  now: Date = new Date(),
  api: Api = Notifications,
  vibration: Pick<VibrationSink, 'scheduleNudges'> = prayerVibration,
  seconds = 15,
  minutes = 5,
): Promise<{ at: number; until: number }> {
  const t = STRINGS[settings.language];
  const morning = now.getHours() < 12;
  const at = now.getTime() + seconds * 1000;
  const until = at + minutes * 60_000;
  const p: PlannedNotification = {
    id: 'test-azkar',
    at: new Date(at),
    kind: morning ? 'azkar-m' : 'azkar-e',
    title: morning ? t.notif.morningTitle : t.notif.eveningTitle,
    body: morning ? t.notif.morningBody : t.notif.eveningBody,
  };
  testNudges.set('test', { at, until });
  vibration.scheduleNudges([...nudgesAt(now, settings), ...liveTestNudges(now.getTime())]);
  const req = toRequest(p, settings);
  pendingTests.set(p.id, req);
  await api.scheduleNotificationAsync(req);
  return { at, until };
}
