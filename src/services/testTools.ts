/**
 * «أدوات التجربة» (Mohamed, 16 Dec): on test builds only (domain/appUpdate isTestBuild), the
 * «طالب العلم» notifications on demand, 15 seconds after the button (time to lock the phone: one seen while unlocked is not kept on the lock screen), exactly as the real ones
 * are sent (same channel, same buttons), so they can be checked on the lock screen.
 */
import * as Notifications from 'expo-notifications';
import type { PlannedNotification } from '../domain/notificationPlan';
import type { TalibQuiz } from '../domain/talib';
import type { Settings } from '../domain/types';
import { STRINGS } from '../i18n/strings';
import { pendingTests, QUIZ_ACTION, quizCategory, toRequest } from './notifications';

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
