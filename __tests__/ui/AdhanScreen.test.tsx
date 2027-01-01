import { act, fireEvent, screen } from '@testing-library/react-native';
import { ADHAN_DUA, ADHAN_SOUND_MS, SKIES, adhanPrayerOf, sceneOf } from '../../src/domain/adhanScreen';
import { adhanScreenItems, alarmItems, planNotifications } from '../../src/domain/notificationPlan';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { adhanSound, playingAdhan } from '../../src/services/adhanPlayback';
import { openTargetOf, reschedule, toRequest } from '../../src/services/notifications';
import { AdhanScreen } from '../../src/ui/components/AdhanScreen';
import { HISN } from '../../src/data/hisn';
import { at, renderWithApp } from '../helpers';

const fakeSound = (playing: boolean) => ({ playing: jest.fn(async () => playing), stop: jest.fn(async () => undefined) });

describe('adhan screen: what it shows', () => {
  it('draws the muezzin’s own mosque, a plain one for a file', () => {
    expect(sceneOf('mulla')).toBe('haram');
    expect(sceneOf('surayhi')).toBe('madinah');
    expect(sceneOf('qassas')).toBe('madinah');
    expect(sceneOf('abdulbasit')).toBe('egypt');
    expect(sceneOf('tobar')).toBe('egypt');
    expect(sceneOf(null)).toBe('plain');
  });

  it('has a sky for every prayer: stars at dawn and night, no sun at noon', () => {
    expect(SKIES.fajr.stars && SKIES.isha.stars).toBe(true);
    expect(SKIES.dhuhr.stars || SKIES.asr.stars || SKIES.maghrib.stars).toBe(false);
    expect(SKIES.dhuhr.orb).toBeNull();
    // Maghrib comes in once the whole disc has set: no sun in its sky.
    expect(SKIES.maghrib.orb).toBeNull();
    for (const sky of Object.values(SKIES)) {
      expect(sky.stops[0][0]).toBe(0);
      expect(sky.stops.at(-1)![0]).toBe(1);
    }
  });

  it('carries the dua after the adhan in al-Bukhari’s wording, without later additions', () => {
    expect(ADHAN_DUA.startsWith('اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ')).toBe(true);
    expect(ADHAN_DUA).toContain('وَابْعَثْهُ مَقَامًا مَحْمُودًا');
    expect(ADHAN_DUA).not.toContain('المِيعَادَ');
    // The same dua in the Hisn data: hamzat al-wasl, as in al-Bukhari.
    const all = JSON.stringify(HISN);
    expect(all).toContain('وَابْعَثْهُ');
    expect(all).not.toContain('وَأبْعَثْهُ');
  });

  it('knows an adhan from its notification or from the alarm the app plays, and nothing else', () => {
    expect(adhanPrayerOf({ kind: 'adhan', prayer: 'fajr' })).toBe('fajr');
    expect(adhanPrayerOf({ open: 'adhan', prayer: 'isha', id: 'x' })).toBe('isha');
    expect(adhanPrayerOf({ kind: 'notify', prayer: 'fajr' })).toBeNull();
    expect(adhanPrayerOf({ kind: 'pre', prayer: 'fajr' })).toBeNull();
    expect(adhanPrayerOf({ kind: 'adhan', prayer: 'sunrise' })).toBeNull();
    expect(adhanPrayerOf(null)).toBeNull();
    expect(openTargetOf({ kind: 'adhan', prayer: 'maghrib' })).toBe('adhan:maghrib');
    expect(openTargetOf({ kind: 'azkar-m' })).toBe('m');
  });

  it('a tapped adhan notification stays, so its sound goes on until «إيقاف الأذان»', () => {
    const plan = planNotifications(at(3, 0), DEFAULT_SETTINGS, 1);
    const adhan = plan.find((p) => p.kind === 'adhan')!;
    expect(toRequest(adhan, DEFAULT_SETTINGS, 'android').content.autoDismiss).toBe(false);
    const other = plan.find((p) => p.kind !== 'adhan')!;
    expect(toRequest(other, DEFAULT_SETTINGS, 'android').content.autoDismiss).toBeUndefined();
  });

  it('marks the adhan the app plays itself (not the pre-prayer alarm) so the screen can open', () => {
    const cut: Settings = { ...DEFAULT_SETTINGS, adhanSeconds: 180 };
    const plan = planNotifications(at(3, 0), cut, 1);
    const items = alarmItems(plan, cut);
    const adhan = items.find((i) => i.open === 'adhan')!;
    expect(adhan.prayer).toBeTruthy();
    expect(items.filter((i) => i.id.endsWith(':pre')).every((i) => i.open === undefined)).toBe(true);
  });
});

describe('«إظهار شاشة الأذان»: the screen by itself at each adhan', () => {
  it('plans one moment per adhan only when the setting is on, off by default', () => {
    expect(DEFAULT_SETTINGS.adhanScreen).toBe(false);
    const plan = planNotifications(at(3, 0), DEFAULT_SETTINGS, 1);
    expect(adhanScreenItems(plan, DEFAULT_SETTINGS, 'x')).toEqual([]);
    const on: Settings = { ...DEFAULT_SETTINGS, adhanScreen: true, alerts: { ...DEFAULT_SETTINGS.alerts, asr: 'notify', isha: 'silent' } };
    const items = adhanScreenItems(planNotifications(at(3, 0), on, 1), on, 'شاشة الأذان');
    expect(items.map((i) => i.prayer)).toEqual(['fajr', 'dhuhr', 'maghrib']);
    expect(items[0]).toEqual(expect.objectContaining({ channel: 'شاشة الأذان', title: expect.any(String), at: expect.any(Number) }));
  });

  it('hands them to the native alarms when rescheduling, and an empty list when off', async () => {
    const api = { getAllScheduledNotificationsAsync: jest.fn(async () => []), cancelScheduledNotificationAsync: jest.fn(), scheduleNotificationAsync: jest.fn(async () => 'id') };
    const sink = { schedule: jest.fn(), scheduleNudges: jest.fn(), scheduleAlarms: jest.fn(), scheduleAdhanScreens: jest.fn() };
    await reschedule({ ...DEFAULT_SETTINGS, adhanScreen: true }, at(3, 0), api as never, 'android', sink);
    expect(sink.scheduleAdhanScreens.mock.calls[0][0].length).toBeGreaterThan(0);
    await reschedule(DEFAULT_SETTINGS, at(3, 0), api as never, 'android', sink);
    expect(sink.scheduleAdhanScreens).toHaveBeenLastCalledWith([]);
  });

  it('keeps the setting through saving and loading', () => {
    expect(mergeSettings({ ...DEFAULT_SETTINGS, adhanScreen: true }).adhanScreen).toBe(true);
    expect(mergeSettings({ ...DEFAULT_SETTINGS, adhanScreen: 'yes' as never }).adhanScreen).toBe(false);
  });
});

describe('adhan screen: the sound', () => {
  const notif = (prayer: string, date: number, id = `d:${prayer}`) => ({ date, request: { identifier: id, content: { data: { kind: 'adhan', prayer } } } });

  it('plays while the app’s alarm plays that adhan, or its notification is fresh', async () => {
    const now = 1_000_000_000;
    const api = { getPresentedNotificationsAsync: jest.fn(async () => [notif('fajr', now - 60000)]), dismissNotificationAsync: jest.fn(async () => undefined) };
    const idle = { playingAlarm: () => null, stopSound: jest.fn() };
    const s = adhanSound(api as never, idle);
    expect(await s.playing('fajr', now)).toBe(true);
    expect(await s.playing('fajr', now + ADHAN_SOUND_MS)).toBe(false);
    expect(await s.playing('dhuhr', now)).toBe(false);
    const busy = { playingAlarm: () => ({ open: 'adhan', prayer: 'dhuhr', id: 'd:dhuhr' }), stopSound: jest.fn() };
    expect(await adhanSound({ ...api, getPresentedNotificationsAsync: jest.fn(async () => []) } as never, busy).playing('dhuhr', now)).toBe(true);
  });

  it('stop silences both ways: the alarm and the notification', async () => {
    const api = { getPresentedNotificationsAsync: jest.fn(async () => [notif('asr', 0), notif('isha', 0)]), dismissNotificationAsync: jest.fn(async () => undefined) };
    const alarm = { playingAlarm: () => ({ open: 'adhan', prayer: 'asr', id: 'd:asr' }), stopSound: jest.fn() };
    await adhanSound(api as never, alarm).stop('asr');
    expect(alarm.stopSound).toHaveBeenCalledTimes(1);
    expect(api.dismissNotificationAsync).toHaveBeenCalledWith('d:asr');
    expect(api.dismissNotificationAsync).not.toHaveBeenCalledWith('d:isha');
  });

  it('a pre-prayer alarm or a preview is not an adhan', () => {
    expect(playingAdhan({ playingAlarm: () => ({ id: 'preview', kind: 'raw' }) })).toBeNull();
    expect(playingAdhan({ playingAlarm: () => null })).toBeNull();
    expect(playingAdhan({ playingAlarm: () => ({ id: 'd:fajr', open: 'adhan', prayer: 'fajr' }) })).toEqual({ prayer: 'fajr', id: 'd:fajr' });
  });
});

describe('adhan screen: on screen', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('shows the prayer, its time, the muezzin and the dua; stop silences it, close only closes', async () => {
    const sound = fakeSound(true);
    const onClose = jest.fn();
    await renderWithApp(<AdhanScreen prayer="fajr" onClose={onClose} sound={sound} />, { now: at(5, 0) });
    expect(await screen.findByTestId('adhan-screen')).toBeTruthy();
    expect(screen.getByTestId('adhan-prayer').props.children).toBe('الفجر');
    expect((await screen.findByText('حان الآن موعد أذان')).props.testID).toBe('adhan-label');
    expect(screen.queryByTestId('adhan-dua-meaning')).toBeNull();
    expect(screen.getByTestId('adhan-time')).toBeTruthy();
    // Fajr has its own adhan from the start: Sheikh Mohamed Omran's (Mohamed, 1 Jan).
    expect(screen.getByTestId('adhan-muezzin').props.children).toBe('أذان فجر يوم نصر أكتوبر');
    expect(screen.getByTestId('adhan-dua-arabic').props.children).toBe(ADHAN_DUA);
    // Design أ: the prayer inside the gold arch, over the sky of its time; one frosted card below.
    expect(screen.getByTestId('adhan-sky-fajr')).toBeTruthy();
    expect(screen.getByTestId('adhan-arch')).toBeTruthy();
    expect(screen.getByTestId('adhan-sheet')).toBeTruthy();
    expect(await screen.findByTestId('adhan-stop')).toBeTruthy();
    expect(screen.getByTestId('adhan-wave-on', { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('adhan-stop'));
    expect(sound.stop).toHaveBeenCalledWith('fajr');
    expect(screen.queryByTestId('adhan-stop')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('adhan-close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the regular sunnah of that prayer after the dua, and opens its hadith (Mohamed, 13 Dec)', async () => {
    const onOpenHadith = jest.fn();
    await renderWithApp(<AdhanScreen prayer="fajr" onClose={jest.fn()} sound={fakeSound(false)} onOpenHadith={onOpenHadith} />, { now: at(5, 0) });
    await screen.findByTestId('adhan-sunnah');
    expect(screen.getByTestId('adhan-sunnah-line').props.children).toBe('سنة الفجر: ركعتان قبلها، وهما «خير من الدنيا وما فيها».');
    await fireEvent.press(screen.getByTestId('adhan-sunnah-open'));
    expect(onOpenHadith).toHaveBeenCalledWith(66400);
  });

  it('says the Friday line at Dhuhr on a Friday, which has no hadith button', async () => {
    // Friday 20 Nov 2026.
    await renderWithApp(<AdhanScreen prayer="dhuhr" onClose={jest.fn()} sound={fakeSound(false)} onOpenHadith={jest.fn()} />, { now: at(11, 50, 20) });
    await screen.findByTestId('adhan-sunnah');
    expect(screen.getByTestId('adhan-sunnah-line').props.children).toMatch(/^لمن صلى الجمعة/);
    expect(screen.queryByTestId('adhan-sunnah-open')).toBeNull();
  });

  it('once the adhan is over: no stop button, only close; the user’s own file has no mosque name', async () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, prayerAdhan: { ...DEFAULT_SETTINGS.prayerAdhan, isha: { source: 'file', file: { uri: 'content://a', name: 'a.mp3' } } } };
    await renderWithApp(<AdhanScreen prayer="isha" onClose={jest.fn()} sound={fakeSound(false)} />, { settings });
    await screen.findByTestId('adhan-screen');
    await act(async () => {
      jest.advanceTimersByTime(10);
    });
    expect(screen.queryByTestId('adhan-stop')).toBeNull();
    expect(screen.getByTestId('adhan-close')).toBeTruthy();
    // Opened after the adhan: it names the adhan, it does not say «حان الآن».
    expect(screen.getByTestId('adhan-label').props.children).toBe('أذان');
    expect(screen.getByTestId('adhan-muezzin').props.children).toBe('أذان من ملفك');
    expect(screen.getByTestId('adhan-sky-isha')).toBeTruthy();
  });

  it('gives the meaning of the dua in the other languages', async () => {
    await renderWithApp(<AdhanScreen prayer="asr" onClose={jest.fn()} sound={fakeSound(true)} />, { settings: { ...DEFAULT_SETTINGS, language: 'en' } });
    expect(await screen.findByTestId('adhan-dua-meaning')).toBeTruthy();
    expect(screen.getByTestId('adhan-dua-arabic').props.children).toBe(ADHAN_DUA);
  });

  it('shows nothing without a prayer', async () => {
    await renderWithApp(<AdhanScreen prayer={null} onClose={jest.fn()} sound={fakeSound(false)} />);
    expect(screen.queryByTestId('adhan-screen')).toBeNull();
  });
});

describe('awake while the adhan sounds (store review, 16 Dec: the screen went dark ~30 s in)', () => {
  it('keeps the screen on while it plays, and lets it sleep once stopped', async () => {
    const { prayerVibration } = require('../../modules/prayer-vibration');
    const spy = jest.spyOn(prayerVibration, 'keepScreenOn');
    await renderWithApp(<AdhanScreen prayer="asr" onClose={jest.fn()} sound={fakeSound(true)} />);
    expect(spy).toHaveBeenLastCalledWith(true);
    await fireEvent.press(await screen.findByTestId('adhan-stop'));
    expect(spy).toHaveBeenLastCalledWith(false);
    spy.mockRestore();
  });
});
