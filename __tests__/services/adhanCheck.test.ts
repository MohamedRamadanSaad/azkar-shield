import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { planNotifications } from '../../src/domain/notificationPlan';
import { adhanOk, checkAdhan, testAdhan } from '../../src/services/adhanCheck';
import { channelFor, isPrayerAlert } from '../../src/services/notifications';

const now = new Date(2026, 10, 19, 13, 0);
const next = planNotifications(now, DEFAULT_SETTINGS, 2).find(isPrayerAlert)!;
const api = (over: Partial<Record<string, unknown>> = {}) => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getNotificationChannelAsync: jest.fn(async () => ({ importance: 5 })),
  getAllScheduledNotificationsAsync: jest.fn(async () => [{ identifier: next.id }]),
  ...over,
});
const battery = (free = true) => ({ batteryUnrestricted: () => free });

describe('فحص الأذان', () => {
  it('all fine: the next adhan (Asr after 1 PM) is scheduled on its own channel', async () => {
    const a = api();
    const c = await checkAdhan(DEFAULT_SETTINGS, now, a as never, battery());
    expect(c.next?.prayer).toBe('asr');
    expect(c.channel?.id).toBe(channelFor(next, DEFAULT_SETTINGS));
    expect(a.getNotificationChannelAsync).toHaveBeenCalledWith(channelFor(next, DEFAULT_SETTINGS));
    expect(adhanOk(c)).toBe(true);
  });

  it('finds each thing that can stop it', async () => {
    const off = await checkAdhan(DEFAULT_SETTINGS, now, api({ getPermissionsAsync: async () => ({ granted: false }) }) as never, battery());
    expect(off.notifications).toBe(false);
    expect(adhanOk(off)).toBe(false);
    // Turned down to "default" (3): no pop-up; deleted or never made: null.
    expect((await checkAdhan(DEFAULT_SETTINGS, now, api({ getNotificationChannelAsync: async () => ({ importance: 3 }) }) as never, battery())).channel?.ok).toBe(false);
    expect((await checkAdhan(DEFAULT_SETTINGS, now, api({ getNotificationChannelAsync: async () => null }) as never, battery())).channel?.ok).toBe(false);
    expect((await checkAdhan(DEFAULT_SETTINGS, now, api({ getExactAlarmPermissionsAsync: async () => ({ granted: false }) }) as never, battery())).exact).toBe(false);
    expect((await checkAdhan(DEFAULT_SETTINGS, now, api() as never, battery(false))).battery).toBe(false);
    expect((await checkAdhan(DEFAULT_SETTINGS, now, api({ getAllScheduledNotificationsAsync: async () => [] }) as never, battery())).next?.scheduled).toBe(false);
  });

  it('every prayer silent: no adhan to check', async () => {
    const silent = { ...DEFAULT_SETTINGS, alerts: { fajr: 'silent', dhuhr: 'silent', asr: 'silent', maghrib: 'silent', isha: 'silent' } as typeof DEFAULT_SETTINGS.alerts };
    const c = await checkAdhan(silent, now, api() as never, battery());
    expect(c.allSilent).toBe(true);
    expect(c.next).toBeNull();
  });

  it('the test posts the next adhan in 5 seconds with its own channel and sound, at the highest priority', async () => {
    const schedule = jest.fn(async () => 'id');
    expect(await testAdhan(DEFAULT_SETTINGS, now, { scheduleNotificationAsync: schedule } as never)).toBe(true);
    const req = (schedule.mock.calls[0] as unknown[])[0] as { identifier: string; content: { priority?: string; sound: unknown }; trigger: { date: Date; channelId: string } };
    expect(req.identifier).toBe('adhan-test');
    expect(req.trigger.date.getTime()).toBe(now.getTime() + 5000);
    expect(req.trigger.channelId).toBe(channelFor(next, DEFAULT_SETTINGS));
    expect(req.content.priority).toBe('max');
  });
});
