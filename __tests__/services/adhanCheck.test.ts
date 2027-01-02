import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { planNotifications } from '../../src/domain/notificationPlan';
import { adhanOk, checkAdhan, testAdhan } from '../../src/services/adhanCheck';
import { adhanArrivals, channelFor, isPrayerAlert } from '../../src/services/notifications';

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

  it('on Android the test plays the adhan as the real one comes, so a notification does not cut it', async () => {
    const schedule = jest.fn(async () => 'id');
    const native = { testAdhanScreen: jest.fn(), scheduleAlarms: jest.fn() };
    const go = (granted: boolean) => testAdhan(DEFAULT_SETTINGS, now, { scheduleNotificationAsync: schedule, getExactAlarmPermissionsAsync: async () => ({ granted }) } as never, 5, native, 'android');
    await go(true);
    expect(schedule).toHaveBeenLastCalledWith(expect.objectContaining({ content: expect.objectContaining({ sound: false }), trigger: expect.objectContaining({ channelId: 'adhan_quiet_still' }) }));
    const items = native.scheduleAlarms.mock.calls[0][0];
    expect(items[0]).toMatchObject({ id: 'adhan-test', at: now.getTime() + 5000, soft: true, seconds: 0, stop: 'إيقاف الأذان' });
    // The coming adhans stay set beside it.
    expect(items.filter((x: { open?: string }) => x.open === 'adhan').length).toBeGreaterThan(5);
    await go(false);
    expect(schedule).toHaveBeenLastCalledWith(expect.objectContaining({ trigger: expect.objectContaining({ channelId: channelFor(next, DEFAULT_SETTINGS) }) }));
  });

  it('brings the adhan screen up too when «إظهار شاشة الأذان» is on, and only then', async () => {
    const schedule = jest.fn(async () => 'x');
    const screen = { testAdhanScreen: jest.fn(), scheduleAlarms: jest.fn() };
    await testAdhan(DEFAULT_SETTINGS, now, { scheduleNotificationAsync: schedule } as never, 5, screen);
    expect(screen.testAdhanScreen).not.toHaveBeenCalled();
    await testAdhan({ ...DEFAULT_SETTINGS, adhanScreen: true }, now, { scheduleNotificationAsync: schedule } as never, 5, screen);
    expect(screen.testAdhanScreen).toHaveBeenCalledWith(expect.objectContaining({ at: now.getTime() + 5000, prayer: next.prayer, channel: 'شاشة الأذان' }));
  });

  it('hands over the prayer of an adhan notification that arrives with the app open, nothing else', () => {
    let fire: (n: unknown) => void = () => undefined;
    const api = { addNotificationReceivedListener: jest.fn((f) => ((fire = f), { remove: jest.fn() })) };
    const got: string[] = [];
    const off = adhanArrivals(api as never).subscribe((p) => got.push(p));
    const note = (data: unknown) => ({ request: { content: { data } } });
    fire(note({ kind: 'adhan', prayer: 'asr' }));
    fire(note({ kind: 'sunrise', prayer: null }));
    fire(note({ kind: 'adhan', prayer: 'nope' }));
    fire(note(undefined));
    expect(got).toEqual(['asr']);
    off();
  });
});

