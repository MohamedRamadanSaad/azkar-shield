import { computeDayTimes } from '../../src/domain/prayerTimes';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { DEFAULT_SETTINGS, withAlert } from '../../src/domain/settings';
import { planNotifications, type PlannedNotification } from '../../src/domain/notificationPlan';
import { ANDROID_SOUND_FILES } from '../../src/data/muezzins';
import {
  CHANNELS,
  adhanChannelId,
  azkarKindOf,
  notificationOpens,
  channelFor,
  vibrationTimes,
  ensureChannels,
  ensurePermission,
  GUARD_DAYS, guardList, reschedule,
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
    getAllScheduledNotificationsAsync: jest.fn(async () => [] as { identifier: string }[]),
    cancelScheduledNotificationAsync: jest.fn(async (_id: string) => undefined),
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
  const tobar = { ...DEFAULT_SETTINGS, muezzin: 'tobar' as const, prayerAdhan: { ...DEFAULT_SETTINGS.prayerAdhan, fajr: null } };

  it('routes adhan to the chosen muezzin channel and sound', () => {
    // Still channels: the native helper does the (strong) vibrating.
    expect(channelFor(planned('adhan', 'asr'), DEFAULT_SETTINGS)).toBe('adhan_mulla_still');
    expect(channelFor(planned('adhan', 'asr'), tobar)).toBe('adhan_tobar_still');
    expect(channelFor(planned('notify', 'asr'), tobar)).toBe('adhan_tobar_short_still');
    expect(channelFor(planned('azkar-m'), tobar)).toBe(CHANNELS.azkarStill);
    const req = toRequest(planned('adhan', 'asr'), tobar, 'android');
    expect(req.content.sound).toBe('adhan_tobar.mp3');
    expect(req.identifier).toBe('2026-11-19:asr');
    expect(req.trigger).toMatchObject({ type: Notifications.SchedulableTriggerInputTypes.DATE, channelId: 'adhan_tobar_still' });
  });

  it('uses the Fajr recording for Fajr, and the 30 s clip on iOS', () => {
    // Fajr's own adhan from the start is Sheikh Mohamed Omran's (Mohamed, 1 Jan), whatever the voice.
    expect(toRequest(planned('adhan', 'fajr'), { ...tobar, prayerAdhan: DEFAULT_SETTINGS.prayerAdhan }, 'android').content.sound).toBe('adhan_october_fajr.mp3');
    expect(toRequest(planned('notify', 'fajr'), { ...tobar, prayerAdhan: DEFAULT_SETTINGS.prayerAdhan }, 'android').content.sound).toBe('adhan_october_short.mp3');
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

  it('writes the new plan first and takes off only what is no longer wanted, so closing the app midway leaves no day without an adhan (Mohamed, 26 Dec)', async () => {
    const api = fakeApi();
    api.getAllScheduledNotificationsAsync.mockResolvedValue([{ identifier: '2026-11-19:asr' }, { identifier: '2026-11-18:isha' }]);
    const sink = { schedule: jest.fn(), scheduleNudges: jest.fn(), scheduleAlarms: jest.fn(), setGuard: jest.fn() };
    const count = await reschedule(DEFAULT_SETTINGS, new Date(2026, 10, 19, 13), api as never, 'android', sink);
    expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(count);
    // The cap, and the regular sunnah of the next adhans above it.
    expect(count).toBe(65);
    expect(api.cancelScheduledNotificationAsync.mock.calls).toEqual([['2026-11-18:isha']]);
    expect(api.cancelScheduledNotificationAsync.mock.invocationCallOrder[0]).toBeGreaterThan(api.scheduleNotificationAsync.mock.invocationCallOrder[count - 1]);
    // The phone's own list comes before any of it.
    expect(sink.setGuard.mock.invocationCallOrder[0]).toBeLessThan(api.scheduleNotificationAsync.mock.invocationCallOrder[0]);
  });

  it('writes one plan at a time', async () => {
    const api = fakeApi();
    let open = 0;
    let most = 0;
    api.getAllScheduledNotificationsAsync.mockImplementation(async () => {
      open -= 1;
      return [];
    });
    api.scheduleNotificationAsync.mockImplementationOnce(async () => ((open += 1), (most = Math.max(most, open)), 'id'));
    const sink = { schedule: jest.fn(), scheduleNudges: jest.fn(), scheduleAlarms: jest.fn() };
    const now = new Date(2026, 10, 19, 13);
    const first = reschedule(DEFAULT_SETTINGS, now, api as never, 'android', sink);
    // Begun: one asked for before that would take its place (28 Dec).
    for (let i = 0; i < 3; i++) await Promise.resolve();
    const second = reschedule(tobar, now, api as never, 'android', sink);
    await first;
    expect(sink.schedule).toHaveBeenCalledTimes(1);
    await second;
    expect(sink.schedule).toHaveBeenCalledTimes(2);
    expect(most).toBe(1);
  });

  it('of the plans asked for while one is written, writes only the newest, for all of them (28 Dec)', async () => {
    const api = fakeApi();
    const sink = { schedule: jest.fn(), scheduleNudges: jest.fn(), scheduleAlarms: jest.fn(), nudgeTexts: jest.fn() };
    const now = new Date(2026, 10, 19, 13);
    const first = reschedule(DEFAULT_SETTINGS, now, api as never, 'android', sink);
    await Promise.resolve();
    await new Promise((go) => setImmediate(go));
    expect(sink.schedule).toHaveBeenCalledTimes(1);
    const second = reschedule(tobar, now, api as never, 'android', sink);
    const third = reschedule({ ...DEFAULT_SETTINGS, language: 'en' }, now, api as never, 'android', sink);
    expect(third).toBe(second);
    await Promise.all([first, second, third]);
    expect(sink.schedule).toHaveBeenCalledTimes(2);
    expect(sink.nudgeTexts.mock.calls[1]).not.toEqual(sink.nudgeTexts.mock.calls[0]);
  });

  it('holds every adhan of two months for whoever does not open the app', () => {
    const now = new Date(2026, 11, 26, 16);
    const kept = planNotifications(now, DEFAULT_SETTINGS);
    const g = guardList(now, DEFAULT_SETTINGS, kept);
    const adhans = g.items.filter((x) => x.line);
    // The first day has only what is left of it.
    expect(adhans.length).toBeGreaterThanOrEqual(5 * GUARD_DAYS - 5);
    expect(new Set(g.items.map((x) => x.id)).size).toBe(g.items.length);
    expect(adhans.at(-1)!.at - now.getTime()).toBeGreaterThan((GUARD_DAYS - 1) * 86_400_000);
    // The week the schedule holds is only watched; after it the guard gives the adhan itself.
    expect([adhans[0].kept, adhans.at(-1)!.kept, g.service]).toEqual([true, false, false]);
    expect(adhans[0]).toMatchObject({ channel: 'adhan_mulla_still', link: expect.stringMatching(/^muslimshield:\/\/adhan\//), line: expect.stringMatching(/، /) });
    expect(JSON.stringify(g).length).toBeLessThan(400_000);
  });

  it('plays every adhan itself, so another notification does not cut it, where the phone allows it (Mohamed, 2 Jan 2027)', async () => {
    const now = new Date(2026, 11, 26, 16);
    const plan = async (granted: boolean) => {
      const api = { ...fakeApi(), getExactAlarmPermissionsAsync: async () => ({ granted }) };
      const sink = { schedule: jest.fn(), scheduleNudges: jest.fn(), scheduleAlarms: jest.fn(), setGuard: jest.fn() };
      await reschedule(DEFAULT_SETTINGS, now, api as never, 'android', sink);
      const isha = (api.scheduleNotificationAsync.mock.calls as unknown as [{ identifier: string; content: { sound: unknown }; trigger: { channelId: string } }][]).map(([x]) => x).find((x) => x.identifier.endsWith(':isha'))!;
      return { isha, item: sink.scheduleAlarms.mock.calls[0][0].find((x: { id: string }) => x.id === isha.identifier), guard: sink.setGuard.mock.calls[0][0].items.find((x: { id: string }) => x.id === isha.identifier) };
    };
    const own = await plan(true);
    expect([own.isha.content.sound, own.isha.trigger.channelId, own.guard.channel]).toEqual([false, 'adhan_quiet_still', 'adhan_quiet_still']);
    // Whole, and as quiet as its notification would be.
    expect(own.item).toMatchObject({ kind: 'raw', source: 'adhan_mulla', seconds: 0, open: 'adhan', prayer: 'isha', soft: true });
    expect(own.guard.sound).toEqual(own.item);
    const not = await plan(false);
    expect([not.isha.trigger.channelId, not.guard.channel, not.item, not.guard.sound]).toEqual(['adhan_mulla_still', 'adhan_mulla_still', undefined, undefined]);
  });

  it('gives the guard the sound the app plays itself, and a pre-alarm as a sound alone', () => {
    const now = new Date(2026, 11, 26, 16);
    const s = { ...DEFAULT_SETTINGS, adhanSeconds: 60, adhanScreen: true, preAlarms: { ...DEFAULT_SETTINGS.preAlarms, isha: { ...DEFAULT_SETTINGS.preAlarms.isha, on: true } } };
    const g = guardList(now, s, []);
    const isha = g.items.find((x) => x.id.endsWith(':isha'))!;
    expect(isha).toMatchObject({ kept: false, sound: { seconds: 60, open: 'adhan', prayer: 'isha' }, screen: { prayer: 'isha' } });
    expect(g.items.find((x) => x.id.endsWith(':isha:pre'))).toMatchObject({ channel: '', sound: { kind: 'raw' } });
    expect(g.service).toBe(false);
  });

  it('creates two Android channels per adhan sound (with and without vibration), plus prayer and azkar', async () => {
    const api = fakeApi();
    await ensureChannels(api as never, 'ios');
    expect(api.setNotificationChannelAsync).not.toHaveBeenCalled();
    await ensureChannels(api as never, 'android');
    expect(api.setNotificationChannelAsync).toHaveBeenCalledTimes(ANDROID_SOUND_FILES.length * 2 + 9);
    // An azkar reminder whose suggested sound the app plays itself (25 Dec): it pops up, silent.
    expect(api.setNotificationChannelAsync).toHaveBeenCalledWith('azkar_quiet', expect.objectContaining({ sound: null, enableVibrate: false }));
    // The regular sunnah after the adhan: quiet, it may come during the prayer.
    expect(api.setNotificationChannelAsync).toHaveBeenCalledWith('rawatib', expect.objectContaining({ sound: null, enableVibrate: false }));
    // «طالب العلم» pops up and shows in full on the lock screen, silently (Mohamed, 16 Dec: it only sat
    // as an icon in the status bar on the old DEFAULT channel, which is removed).
    expect(api.setNotificationChannelAsync).toHaveBeenCalledWith('talib_v2', expect.objectContaining({ importance: 6, lockscreenVisibility: 1, sound: null, enableVibrate: false }));
    expect(api.setNotificationChannelAsync).not.toHaveBeenCalledWith('talib_quiet', expect.anything());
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

  it('never vibrates through a channel: every notification is still, with no vibrate pattern (13 Dec)', () => {
    for (const p of [planned('adhan', 'maghrib'), planned('notify', 'fajr'), planned('azkar-m'), planned('sunrise-notify')]) {
      const req = toRequest(p, tobar, 'android');
      expect(String((req.trigger as { channelId: string }).channelId)).toMatch(/_still$/);
      expect(req.content.vibrate).toBeUndefined();
    }
  });

  it('hands every moment that should vibrate to the strong native vibration, per the settings', async () => {
    const api = fakeApi();
    const sink = { schedule: jest.fn(), scheduleNudges: jest.fn(), scheduleAlarms: jest.fn() };
    const now = new Date(2026, 10, 19, 1);
    await reschedule(tobar, now, api as never, 'android', sink);
    const times: number[] = sink.schedule.mock.calls[0][0];
    const calls = api.scheduleNotificationAsync.mock.calls as unknown as [{ content: { data: { kind: string; prayer: string | null } } }][];
    // The regular sunnah never vibrates (it may come during the prayer).
    const kinds = calls.map((c) => c[0].content.data.kind).filter((k) => k !== 'rawatib');
    // Defaults: vibrate at prayer time and with notifications, so every other notification vibrates.
    expect(times).toHaveLength(kinds.length);
    // «At prayer time» off: only the reminders vibrate.
    await reschedule({ ...tobar, vibration: { ...tobar.vibration, adhan: false } }, now, api as never, 'android', sink);
    const reminders = kinds.filter((k) => k !== 'adhan' && k !== 'notify' && k !== 'sunrise-notify').length;
    expect(sink.schedule.mock.calls.at(-1)![0]).toHaveLength(reminders);
    // Both off: nothing, except a sunrise chosen as a vibration.
    // (The vibration until the azkar are opened, on by default, vibrates its reminder whatever these say.)
    const off = { ...tobar, azkarNudge: false, vibration: { ...tobar.vibration, adhan: false, notifications: false } };
    await reschedule(off, now, api as never, 'android', sink);
    expect(sink.schedule).toHaveBeenLastCalledWith([]);
    await reschedule({ ...off, sunrise: { alert: 'vibrate', showInWidget: false } }, now, api as never, 'android', sink);
    expect(sink.schedule.mock.calls.at(-1)![0]).toHaveLength(8); // one sunrise per planned day
    await reschedule(tobar, now, api as never, 'ios', sink);
    expect(sink.schedule).toHaveBeenCalledTimes(4);
  });

  it('arms the vibrating azkar reminders only when chosen, each until its azkar time ends', async () => {
    const api = fakeApi();
    const sink = { schedule: jest.fn(), scheduleNudges: jest.fn(), scheduleAlarms: jest.fn() };
    const now = new Date(2026, 10, 19, 1);
    await reschedule({ ...tobar, azkarNudge: false }, now, api as never, 'android', sink);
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

describe('the vibrating azkar reminder under way (15 Dec)', () => {
  it('is handed to the phone again when the app re-plans before sunrise, so it keeps going', async () => {
    const api = fakeApi();
    const sink = { schedule: jest.fn(), scheduleNudges: jest.fn(), scheduleAlarms: jest.fn() };
    const on = { ...DEFAULT_SETTINGS, azkarNudge: true, reminders: { ...DEFAULT_SETTINGS.reminders, m: { on: true, anchor: 'before' as const, minutes: 30 } } };
    const day = new Date(2026, 10, 19, 12);
    const times = computeDayTimes(day, on.location, on.offsets, on.method);
    const during = new Date(times.sunrise.getTime() - 10 * 60000);
    await reschedule(on, during, api as never, 'android', sink);
    const nudges: { at: number; until: number }[] = sink.scheduleNudges.mock.calls.at(-1)![0];
    expect(nudges[0]).toEqual({ at: times.sunrise.getTime() - 30 * 60000, until: times.sunrise.getTime() });
    // No notification is scheduled in the past for it: only the vibration carries on.
    const calls = api.scheduleNotificationAsync.mock.calls as unknown as [{ trigger: { date: Date } }][];
    for (const c of calls) expect(c[0].trigger.date.getTime()).toBeGreaterThan(during.getTime());
  });

  it('hands the phone the words of its notification, with how to stop it, in the app language (20 Dec)', async () => {
    const api = fakeApi();
    const sink = { schedule: jest.fn(), scheduleNudges: jest.fn(), scheduleAlarms: jest.fn(), nudgeTexts: jest.fn() };
    await reschedule({ ...DEFAULT_SETTINGS, azkarNudge: true }, new Date(2026, 10, 19, 13), api as never, 'android', sink);
    expect(sink.nudgeTexts).toHaveBeenLastCalledWith({ title: 'تنبيه الأذكار بالاهتزاز', body: 'يقف حين تفتح الأذكار، أو تسحب التذكير، أو تضغط زر الصوت.', stop: 'إيقاف الاهتزاز' });
    await reschedule({ ...DEFAULT_SETTINGS, azkarNudge: true, language: 'en' }, new Date(2026, 10, 19, 13), api as never, 'android', sink);
    expect(sink.nudgeTexts.mock.calls.at(-1)![0].stop).toBe('Stop vibrating');
    // Not on iOS: no vibrating reminder there.
    sink.nudgeTexts.mockClear();
    await reschedule({ ...DEFAULT_SETTINGS, azkarNudge: true }, new Date(2026, 10, 19, 13), api as never, 'ios', sink);
    expect(sink.nudgeTexts).not.toHaveBeenCalled();
  });
});

describe('sunrise notifications', () => {
  const tobar = { ...DEFAULT_SETTINGS, muezzin: 'tobar' as const };
  const sunrise = (kind: 'sunrise-notify' | 'sunrise-vibrate'): PlannedNotification => ({ id: '2026-11-19:sunrise', at: new Date(2026, 10, 19, 6, 5), kind, title: 't', body: 'b' });

  it('uses the takbir for "notify" and a silent channel for "vibrate", the helper vibrating', () => {
    const takbir = toRequest(sunrise('sunrise-notify'), tobar, 'android');
    expect(takbir.content.sound).toBe('adhan_tobar_short.mp3');
    expect(takbir.trigger).toMatchObject({ channelId: 'adhan_tobar_short_still', delivery: 'alarmClock' });
    const vib = toRequest(sunrise('sunrise-vibrate'), tobar, 'android');
    expect(vib.content.sound).toBe(false);
    expect(vib.trigger).toMatchObject({ channelId: 'sunrise_quiet' });
    expect(vibrationTimes([sunrise('sunrise-vibrate')], { ...tobar, vibration: { ...tobar.vibration, adhan: false, notifications: false } })).toHaveLength(1);
  });

  it('keeps the azkar reminder\'s strong vibration with the taps on too (Mohamed, 17 Dec: nothing before sunrise)', () => {
    const morning: PlannedNotification = { id: '2026-12-17:azkar-m', at: new Date(2026, 11, 17, 6, 20), endsAt: new Date(2026, 11, 17, 6, 35), kind: 'azkar-m', title: 't', body: 'b' };
    const evening: PlannedNotification = { id: '2026-12-16:azkar-e', at: new Date(2026, 11, 16, 16, 47), endsAt: new Date(2026, 11, 16, 17, 7), kind: 'azkar-e', title: 't', body: 'b' };
    const on = { ...tobar, vibration: { ...tobar.vibration, notifications: true } };
    expect(vibrationTimes([morning, evening], { ...on, azkarNudge: true })).toEqual([morning.at.getTime(), evening.at.getTime()]);
    // Asked for with «الاهتزاز حتى الفتح», even with «vibrate with notifications» off.
    const off = { ...tobar, vibration: { ...tobar.vibration, notifications: false } };
    expect(vibrationTimes([morning], { ...off, azkarNudge: true })).toEqual([morning.at.getTime()]);
    expect(vibrationTimes([morning], { ...off, azkarNudge: false })).toEqual([]);
    expect(vibrationTimes([evening], { ...on, azkarNudge: false })).toEqual([evening.at.getTime()]);
  });

  it('creates the azkar channels with and without vibration, and the vibrate-only channel', async () => {
    const api = fakeApi();
    await ensureChannels(api as never, 'android');
    expect(api.setNotificationChannelAsync).toHaveBeenCalledWith('azkar_v2', expect.objectContaining({ enableVibrate: true }));
    expect(api.setNotificationChannelAsync).toHaveBeenCalledWith('azkar_still', expect.objectContaining({ enableVibrate: false }));
    expect(api.setNotificationChannelAsync).toHaveBeenCalledWith('sunrise_quiet', expect.objectContaining({ sound: null, enableVibrate: false }));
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
