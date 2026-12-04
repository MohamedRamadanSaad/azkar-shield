import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { DEFAULT_SETTINGS, withAlert } from '../../src/domain/settings';
import type { PlannedNotification } from '../../src/domain/notificationPlan';
import { ANDROID_SOUND_FILES } from '../../src/data/muezzins';
import {
  CHANNELS,
  adhanChannelId,
  azkarKindOf,
  notificationOpens,
  channelFor,
  ensureChannels,
  ensurePermission,
  reschedule,
  toRequest,
  askExactAlarms,
  exactAlarmsAllowed,
} from '../../src/services/notifications';
import { STORAGE_KEYS, loadProgress, loadSettings, saveProgress, saveSettings } from '../../src/services/storage';

describe('storage', () => {
  beforeEach(() => AsyncStorage.clear());

  it('round-trips progress and settings', async () => {
    const progress = { buckets: { 'm:2026-11-19': new Array(32).fill(0).map((_, i) => (i === 0 ? 1 : 0)) } } as const;
    await saveProgress(progress);
    await saveSettings(withAlert(DEFAULT_SETTINGS, 'fajr', 'notify'));
    expect((await loadProgress()).buckets['m:2026-11-19'][0]).toBe(1);
    expect((await loadSettings()).alerts.fajr).toBe('notify');
  });

  it('returns safe defaults when nothing or garbage is stored', async () => {
    expect(await loadProgress()).toEqual({ buckets: {} });
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);
    await AsyncStorage.setItem(STORAGE_KEYS.progress, '{not json');
    await AsyncStorage.setItem(STORAGE_KEYS.settings, '[]');
    expect(await loadProgress()).toEqual({ buckets: {} });
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);
  });
});

function fakeApi(granted = true, canAskAgain = true) {
  return {
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(async () => null),
    getPermissionsAsync: jest.fn(async () => ({ granted, canAskAgain })),
    requestPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
    cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
    scheduleNotificationAsync: jest.fn(async () => 'id'),
  };
}

describe('notifications service', () => {
  const planned = (kind: PlannedNotification['kind'], prayer?: PlannedNotification['prayer']): PlannedNotification => ({
    id: `2026-11-19:${prayer ?? kind}`,
    at: new Date(2026, 10, 19, 14, 44),
    kind,
    prayer,
    title: 't',
    body: 'b',
  });
  const tobar = { ...DEFAULT_SETTINGS, muezzin: 'tobar' as const };

  it('routes adhan to the chosen muezzin channel and sound', () => {
    expect(channelFor(planned('adhan', 'asr'), DEFAULT_SETTINGS)).toBe('adhan_mulla');
    expect(channelFor(planned('adhan', 'asr'), tobar)).toBe('adhan_tobar');
    expect(channelFor(planned('notify', 'asr'), tobar)).toBe('adhan_tobar_short');
    expect(channelFor(planned('azkar-m'), tobar)).toBe(CHANNELS.azkar);
    const req = toRequest(planned('adhan', 'asr'), tobar, 'android');
    expect(req.content.sound).toBe('adhan_tobar.mp3');
    expect(req.identifier).toBe('2026-11-19:asr');
    expect(req.trigger).toMatchObject({ type: Notifications.SchedulableTriggerInputTypes.DATE, channelId: 'adhan_tobar' });
  });

  it('uses the Fajr recording for Fajr, and the 30 s clip on iOS', () => {
    expect(toRequest(planned('adhan', 'fajr'), tobar, 'android').content.sound).toBe('adhan_tobar_fajr.mp3');
    expect(toRequest(planned('adhan', 'fajr'), tobar, 'ios').content.sound).toBe('adhan_tobar_fajr_ios.wav');
    expect(toRequest(planned('adhan', 'maghrib'), tobar, 'android').content.sound).toBe('adhan_tobar.mp3');
    // "Takbir" alert: the opening takbeers of the chosen voice.
    expect(toRequest(planned('notify', 'fajr'), tobar, 'android').content.sound).toBe('adhan_tobar_short.mp3');
    expect(toRequest(planned('notify', 'fajr'), tobar, 'ios').content.sound).toBe('adhan_tobar_short_ios.wav');
    expect(toRequest(planned('azkar-m'), tobar, 'android').content.sound).toBe('default');
  });

  it('schedules prayer, sunrise and azkar alerts as alarm-clock alarms on Android so they are never deferred', () => {
    expect(toRequest(planned('adhan', 'maghrib'), tobar, 'android').trigger).toMatchObject({ delivery: 'alarmClock' });
    expect(toRequest(planned('notify', 'maghrib'), tobar, 'android').trigger).toMatchObject({ delivery: 'alarmClock' });
    expect(toRequest(planned('adhan', 'maghrib'), tobar, 'ios').trigger).not.toHaveProperty('delivery');
    // The azkar reminder too: a deferred reminder could come after the azkar time.
    expect(toRequest(planned('azkar-m'), tobar, 'android').trigger).toMatchObject({ delivery: 'alarmClock' });
    expect(toRequest(planned('azkar-e'), tobar, 'ios').trigger).not.toHaveProperty('delivery');
  });

  it('checks and asks for the exact-alarm permission', async () => {
    const api = {
      getExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: false })),
      requestExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: true })),
    };
    expect(await exactAlarmsAllowed(api as never)).toBe(false);
    expect(await askExactAlarms(api as never)).toBe(true);
    api.getExactAlarmPermissionsAsync.mockRejectedValueOnce(new Error('ios'));
    expect(await exactAlarmsAllowed(api as never)).toBe(true);
    api.requestExactAlarmPermissionsAsync.mockRejectedValueOnce(new Error('not declared'));
    expect(await askExactAlarms(api as never)).toBe(false);
  });

  it('names channels after their sound files', () => {
    expect(adhanChannelId('adhan_abdulbasit_fajr.mp3')).toBe('adhan_abdulbasit_fajr');
    expect(adhanChannelId('chime.wav')).toBe('chime');
  });

  it('replaces all pending notifications with the new plan', async () => {
    const api = fakeApi();
    const count = await reschedule(DEFAULT_SETTINGS, new Date(2026, 10, 19, 13), api as never, 'android');
    expect(api.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(count);
    expect(count).toBe(60);
    const cancelOrder = api.cancelAllScheduledNotificationsAsync.mock.invocationCallOrder[0];
    const firstSchedule = api.scheduleNotificationAsync.mock.invocationCallOrder[0];
    expect(cancelOrder).toBeLessThan(firstSchedule);
  });

  it('creates two Android channels per adhan sound (with and without vibration), plus prayer and azkar', async () => {
    const api = fakeApi();
    await ensureChannels(api as never, 'ios');
    expect(api.setNotificationChannelAsync).not.toHaveBeenCalled();
    await ensureChannels(api as never, 'android');
    expect(api.setNotificationChannelAsync).toHaveBeenCalledTimes(ANDROID_SOUND_FILES.length * 2 + 6);
    expect(api.setNotificationChannelAsync).toHaveBeenCalledWith('adhan_tobar_fajr', expect.objectContaining({ sound: 'adhan_tobar_fajr.mp3', enableVibrate: true }));
    expect(api.setNotificationChannelAsync).toHaveBeenCalledWith('adhan_tobar_fajr_still', expect.objectContaining({ sound: 'adhan_tobar_fajr.mp3', enableVibrate: false }));
  });

  it('asks for permission only when needed and possible', async () => {
    const granted = fakeApi(true);
    expect(await ensurePermission(granted as never)).toBe(true);
    expect(granted.requestPermissionsAsync).not.toHaveBeenCalled();

    const askable = fakeApi(false, true);
    expect(await ensurePermission(askable as never)).toBe(true);
    expect(askable.requestPermissionsAsync).toHaveBeenCalled();

    const blocked = fakeApi(false, false);
    expect(await ensurePermission(blocked as never)).toBe(false);
    expect(blocked.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe('vibration at prayer time', () => {
  const tobar = { ...DEFAULT_SETTINGS, muezzin: 'tobar' as const };
  const planned = (kind: PlannedNotification['kind'], prayer?: PlannedNotification['prayer']): PlannedNotification => ({
    id: `2026-11-19:${prayer ?? kind}`,
    at: new Date(2026, 10, 19, 14, 44),
    kind,
    prayer,
    title: 't',
    body: 'b',
  });

  it('uses vibrating channels by default and still ones when vibration is off', () => {
    expect(toRequest(planned('adhan', 'maghrib'), tobar, 'android').trigger).toMatchObject({ channelId: 'adhan_tobar' });
    const noAdhanVib = { ...tobar, vibration: { ...tobar.vibration, adhan: false } };
    expect(toRequest(planned('adhan', 'maghrib'), noAdhanVib, 'android').trigger).toMatchObject({ channelId: 'adhan_tobar_still' });
    expect(toRequest(planned('notify', 'fajr'), noAdhanVib, 'android').trigger).toMatchObject({ channelId: 'adhan_tobar_short_still' });
    // reminders follow "with notifications", not "at prayer time"
    expect(toRequest(planned('azkar-m'), noAdhanVib, 'android').trigger).toMatchObject({ channelId: 'azkar_v2' });
    const noNotifVib = { ...tobar, vibration: { ...tobar.vibration, notifications: false } };
    expect(toRequest(planned('azkar-m'), noNotifVib, 'android').trigger).toMatchObject({ channelId: 'azkar_still' });
    // sunrise with the takbir vibrates like the prayers
    expect(toRequest(planned('sunrise-notify'), noNotifVib, 'android').trigger).toMatchObject({ channelId: 'adhan_tobar_short' });
    expect(toRequest(planned('sunrise-notify'), noAdhanVib, 'android').trigger).toMatchObject({ channelId: 'adhan_tobar_short_still' });
    expect(toRequest(planned('adhan', 'maghrib'), noNotifVib, 'android').trigger).toMatchObject({ channelId: 'adhan_tobar' });
  });

  it('hands every prayer alert time to the muted-phone vibrator, and nothing when off', async () => {
    const api = fakeApi();
    const sink = { schedule: jest.fn(), scheduleNudges: jest.fn(), scheduleAlarms: jest.fn() };
    const now = new Date(2026, 10, 19, 1);
    await reschedule(tobar, now, api as never, 'android', sink);
    const times: number[] = sink.schedule.mock.calls[0][0];
    expect(times.length).toBeGreaterThan(0);
    const calls = api.scheduleNotificationAsync.mock.calls as unknown as [{ content: { data: { prayer: string | null } } }][];
    const prayerCalls = calls.filter((c) => c[0].content.data.prayer || (c[0].content.data as { kind?: string }).kind === 'sunrise-notify');
    expect(times).toHaveLength(prayerCalls.length);
    await reschedule({ ...tobar, vibration: { ...tobar.vibration, adhan: false } }, now, api as never, 'android', sink);
    expect(sink.schedule).toHaveBeenLastCalledWith([]);
    // a sunrise chosen as "vibrate" still vibrates when muted
    await reschedule({ ...tobar, vibration: { ...tobar.vibration, adhan: false }, sunrise: { alert: 'vibrate', showInWidget: false } }, now, api as never, 'android', sink);
    expect(sink.schedule.mock.calls.at(-1)![0]).toHaveLength(8); // one sunrise per planned day
    await reschedule(tobar, now, api as never, 'ios', sink);
    expect(sink.schedule).toHaveBeenCalledTimes(3);
  });

  it('arms the vibrating azkar reminders only when chosen, each until its azkar time ends', async () => {
    const api = fakeApi();
    const sink = { schedule: jest.fn(), scheduleNudges: jest.fn(), scheduleAlarms: jest.fn() };
    const now = new Date(2026, 10, 19, 1);
    await reschedule(tobar, now, api as never, 'android', sink);
    expect(sink.scheduleNudges).toHaveBeenLastCalledWith([]);
    await reschedule({ ...tobar, azkarNudge: true }, now, api as never, 'android', sink);
    const nudges: { at: number; until: number }[] = sink.scheduleNudges.mock.calls.at(-1)![0];
    const calls = api.scheduleNotificationAsync.mock.calls as unknown as [{ content: { data: { kind: string } }; trigger: { date: Date } }][];
    const azkar = calls.filter((c) => c[0].content.data.kind.startsWith('azkar-')).slice(-nudges.length);
    expect(nudges.length).toBeGreaterThan(0);
    expect(nudges.map((n) => n.at)).toEqual(azkar.map((c) => c[0].trigger.date.getTime()));
    for (const n of nudges) expect(n.until).toBeGreaterThan(n.at);
  });
});

describe('sunrise notifications', () => {
  const tobar = { ...DEFAULT_SETTINGS, muezzin: 'tobar' as const };
  const sunrise = (kind: 'sunrise-notify' | 'sunrise-vibrate'): PlannedNotification => ({ id: '2026-11-19:sunrise', at: new Date(2026, 10, 19, 6, 5), kind, title: 't', body: 'b' });

  it('uses the takbir for "notify" and a soundless vibrating channel for "vibrate"', () => {
    const takbir = toRequest(sunrise('sunrise-notify'), tobar, 'android');
    expect(takbir.content.sound).toBe('adhan_tobar_short.mp3');
    expect(takbir.trigger).toMatchObject({ channelId: 'adhan_tobar_short', delivery: 'alarmClock' });
    const vib = toRequest(sunrise('sunrise-vibrate'), tobar, 'android');
    expect(vib.content.sound).toBe(false);
    expect(vib.content.vibrate).toBeTruthy();
    expect(vib.trigger).toMatchObject({ channelId: 'vibrate_only' });
  });

  it('creates the azkar channels with and without vibration, and the vibrate-only channel', async () => {
    const api = fakeApi();
    await ensureChannels(api as never, 'android');
    expect(api.setNotificationChannelAsync).toHaveBeenCalledWith('azkar_v2', expect.objectContaining({ enableVibrate: true }));
    expect(api.setNotificationChannelAsync).toHaveBeenCalledWith('azkar_still', expect.objectContaining({ enableVibrate: false }));
    expect(api.setNotificationChannelAsync).toHaveBeenCalledWith('vibrate_only', expect.objectContaining({ sound: null, enableVibrate: true }));
  });
});

describe('tapping an azkar reminder', () => {
  it('maps the notification to the right session', () => {
    expect(azkarKindOf({ kind: 'azkar-m', prayer: null })).toBe('m');
    expect(azkarKindOf({ kind: 'azkar-e' })).toBe('e');
    expect(azkarKindOf({ kind: 'adhan', prayer: 'asr' })).toBeNull();
    expect(azkarKindOf(null)).toBeNull();
  });

  it('opens the session from a cold start and from later taps, until unsubscribed', async () => {
    let listener: ((r: unknown) => void) | null = null;
    const response = (kind: string) => ({ notification: { request: { content: { data: { kind } } } } });
    const remove = jest.fn();
    const api = {
      getLastNotificationResponseAsync: jest.fn(async () => response('azkar-e')),
      clearLastNotificationResponseAsync: jest.fn(async () => undefined),
      addNotificationResponseReceivedListener: jest.fn((cb: (r: unknown) => void) => {
        listener = cb;
        return { remove };
      }),
    };
    const opened: string[] = [];
    const stop = notificationOpens(api as never).subscribe((k) => opened.push(k));
    await Promise.resolve();
    await Promise.resolve();
    expect(opened).toEqual(['e']);
    expect(api.clearLastNotificationResponseAsync).toHaveBeenCalled();
    listener!(response('azkar-m'));
    listener!(response('adhan'));
    expect(opened).toEqual(['e', 'm']);
    stop();
    expect(remove).toHaveBeenCalled();
  });
});
