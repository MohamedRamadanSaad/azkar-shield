/**
 * 4 Dec (Mohamed): an alarm before each prayer, with its sound and length, and the adhan
 * from the user's own file or cut short. These are played by the app itself (AlarmSound),
 * never by a notification channel.
 */
import { alarmItems, customAdhan, planNotifications } from '../../src/domain/notificationPlan';
import { addDays, computeDayTimes } from '../../src/domain/prayerTimes';
import { DEFAULT_PRE_ALARM, DEFAULT_SETTINGS, cleanPreAlarm, mergeSettings } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { CHANNELS, channelFor, reschedule, soundFor, toRequest } from '../../src/services/notifications';

const NOW = new Date(2026, 10, 19, 13, 0);
const withAlarm = (over: Partial<Settings['preAlarms']['asr']> = {}): Settings => ({ ...DEFAULT_SETTINGS, preAlarms: { ...DEFAULT_SETTINGS.preAlarms, asr: { ...DEFAULT_PRE_ALARM, on: true, ...over } } });

describe('المنبّه قبل الصلاة', () => {
  it('is off by default, 10 minutes before, a takbir for a minute', () => {
    expect(DEFAULT_PRE_ALARM).toEqual({ on: false, minutes: 10, sound: 'takbir', pick: null, seconds: 60 });
    expect(DEFAULT_SETTINGS.adhanSeconds).toBe(0);
    expect(DEFAULT_SETTINGS.adhanSource).toBe('muezzin');
  });

  it('cleans stored values: any whole minutes from 1 to 120 are kept, a ringtone never picked becomes a takbir', () => {
    expect(cleanPreAlarm({ on: true, minutes: 7, sound: 'ringtone', pick: null, seconds: 45 })).toEqual({ on: true, minutes: 7, sound: 'takbir', pick: null, seconds: 60 });
    expect(cleanPreAlarm({ minutes: 500 }).minutes).toBe(120);
    expect(cleanPreAlarm({ minutes: 0 }).minutes).toBe(1);
    expect(cleanPreAlarm({ minutes: 'x' }).minutes).toBe(10);
    expect(cleanPreAlarm({ on: true, minutes: 20, sound: 'file', pick: { uri: 'file:///a.mp3', name: 'a' }, seconds: 0 }).sound).toBe('file');
    expect(mergeSettings({ adhanSource: 'file', adhanFile: null } as never).adhanSource).toBe('muezzin');
  });

  it('plans the alarm the chosen minutes before the prayer, with its own title', () => {
    const s = withAlarm({ minutes: 15 });
    const plan = planNotifications(NOW, s, 1);
    const asr = computeDayTimes(NOW, s.location, s.offsets, s.method).asr;
    const pre = plan.find((p) => p.kind === 'pre' && p.prayer === 'asr')!;
    expect(pre.at.getTime()).toBe(asr.getTime() - 15 * 60_000);
    expect(pre.title).toBe('بقي على أذان العصر ١٥ دقيقة');
    expect(plan.filter((p) => p.kind === 'pre')).toHaveLength(1);
  });

  it('turns the alarm into a sound item: the takbir, the adhan, or the picked uri, for its seconds', () => {
    const plan = planNotifications(NOW, withAlarm(), 1);
    expect(alarmItems(plan, withAlarm())[0]).toMatchObject({ kind: 'raw', source: 'adhan_mulla_short', seconds: 60 });
    expect(alarmItems(plan, withAlarm({ sound: 'adhan', seconds: 0 }))[0]).toMatchObject({ kind: 'raw', source: 'adhan_mulla', seconds: 0 });
    const ring = withAlarm({ sound: 'ringtone', pick: { uri: 'content://media/ringtone/7', name: 'Bell' }, seconds: 30 });
    expect(alarmItems(plan, ring)[0]).toMatchObject({ kind: 'uri', source: 'content://media/ringtone/7', seconds: 30 });
  });

  it('the adhan itself is played by the app when it is a file or cut short, and its notification goes quiet', () => {
    const file: Settings = { ...DEFAULT_SETTINGS, adhanSource: 'file', adhanFile: { uri: 'file:///sounds/1.mp3', name: 'أذان' } };
    const cut: Settings = { ...DEFAULT_SETTINGS, adhanSeconds: 180 };
    expect(customAdhan(DEFAULT_SETTINGS, 'dhuhr')).toBe(false);
    expect(customAdhan(file, 'dhuhr')).toBe(true);
    expect(customAdhan(cut, 'dhuhr')).toBe(true);
    const plan = planNotifications(NOW, cut, 1);
    const adhan = plan.find((p) => p.kind === 'adhan')!;
    expect(alarmItems(plan, cut).find((i) => i.id === adhan.id)).toMatchObject({ kind: 'raw', seconds: 180 });
    expect(alarmItems(plan, file).find((i) => i.id === adhan.id)).toMatchObject({ kind: 'uri', source: 'file:///sounds/1.mp3', seconds: 0 });
    expect(channelFor(adhan, cut)).toBe(CHANNELS.adhanQuietStill);
    expect(soundFor(adhan, cut, 'android')).toBe(false);
    expect(channelFor(adhan, DEFAULT_SETTINGS)).toBe('adhan_mulla_still');
    expect(toRequest(adhan, file, 'android').content.sound).toBe(false);
  });

  it('reschedule hands the alarms to the native player and does not schedule them as notifications', async () => {
    const api = { setNotificationHandler: jest.fn(), setNotificationChannelAsync: jest.fn(), getPermissionsAsync: jest.fn(), requestPermissionsAsync: jest.fn(), getAllScheduledNotificationsAsync: jest.fn(async () => []), cancelScheduledNotificationAsync: jest.fn(), scheduleNotificationAsync: jest.fn() };
    const sink = { schedule: jest.fn(), scheduleNudges: jest.fn(), scheduleAlarms: jest.fn() };
    const n = await reschedule(withAlarm(), NOW, api as never, 'android', sink);
    const ids = api.scheduleNotificationAsync.mock.calls.map((c) => c[0].identifier as string);
    expect(ids.some((id) => id.endsWith(':pre'))).toBe(false);
    expect(n).toBe(ids.length);
    const items = sink.scheduleAlarms.mock.calls[0][0];
    expect(items.length).toBeGreaterThan(0);
    // The adhans beside it are the app's to play too (2 Jan 2027).
    expect(items.filter((i: { open?: string }) => i.open !== 'adhan').every((i: { id: string }) => i.id.endsWith(':asr:pre'))).toBe(true);
    expect(items.some((i: { id: string }) => i.id.endsWith(':asr:pre'))).toBe(true);
  });

  it('times each day\'s alarm from that day\'s prayer time, which moves day by day (Mohamed, 14 Dec)', () => {
    const settings = { ...DEFAULT_SETTINGS, preAlarms: { ...DEFAULT_SETTINGS.preAlarms, fajr: { ...DEFAULT_SETTINGS.preAlarms.fajr, on: true, minutes: 15 } } };
    const start = new Date(2026, 11, 14, 0, 30);
    const plan = planNotifications(start, settings, 10);
    const pres = plan.filter((p) => p.kind === 'pre' && p.prayer === 'fajr');
    expect(pres.length).toBeGreaterThanOrEqual(7);
    expect(pres[0].title).toBe('بقي على أذان الفجر ١٥ دقيقة');
    const gaps = new Set<number>();
    pres.forEach((p, i) => {
      const fajr = computeDayTimes(addDays(start, i), settings.location, settings.offsets, settings.method, settings.asr).fajr;
      expect(fajr.getTime() - p.at.getTime()).toBe(15 * 60_000);
      gaps.add(fajr.getHours() * 60 + fajr.getMinutes());
    });
    // Fajr in Riyadh moves through December, so the alarm moves with it.
    expect(gaps.size).toBeGreaterThan(1);
    expect(pres.map((p) => p.title).includes('بقي على أذان الفجر ١٥ دقائق')).toBe(false);
  });
});

describe('the alarm title says how long is left until which adhan (15 Dec)', () => {
  const { STRINGS } = jest.requireActual('../../src/i18n/strings') as typeof import('../../src/i18n/strings');
  it('in Arabic, with the right number words', () => {
    const t = STRINGS.ar.notif;
    expect(t.preTitle('المغرب', '١')).toBe('بقي على أذان المغرب دقيقة واحدة');
    expect(t.preTitle('المغرب', '٢')).toBe('بقي على أذان المغرب دقيقتان');
    expect(t.preTitle('العصر', '١٠')).toBe('بقي على أذان العصر ١٠ دقائق');
  });
});
