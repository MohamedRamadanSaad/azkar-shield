import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALERT_SOUNDS } from '../../src/data/alertSounds';
import { alarmItems, planNotifications } from '../../src/domain/notificationPlan';
import { DEFAULT_PRE_ALARM, DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { CHANNELS, channelFor, soundFor } from '../../src/services/notifications';
import { clipWords, offered, type KeptClip } from '../../src/domain/clips';
import { clipFile, newClips, savedClips } from '../../src/services/clips';
import { takeBackStep } from '../../src/ui/backSteps';
import { ClipsScreen } from '../../src/ui/screens/ClipsScreen';
import { PreAlarmSheet } from '../../src/ui/components/PreAlarmSheet';
import { prayerVibration } from '../../modules/prayer-vibration';
import { ar } from '../../src/i18n/strings.ar';
import { renderWithApp } from '../helpers';

jest.mock('../../src/services/clips', () => ({ savedClips: jest.fn(), newClips: jest.fn(), clipFile: jest.fn() }));
const own = { id: 'jamanahum', name: 'فكيف إذا جمعناهم', about: 'تلاوة من سورة آل عمران، الآيتان ٢٥ و٢٦', secs: 68, type: 'audio/mpeg' };
const eid = { id: 'eid1', name: 'تكبيرات العيد', about: 'تكبير جماعي', secs: 42, type: 'audio/mpeg' };
const kept: KeptClip = { ...eid, uri: 'file:///clips/eid1.mp3' };
const saved = jest.mocked(savedClips);
const fresh = jest.mocked(newClips);
const file = jest.mocked(clipFile);
beforeEach(() => {
  saved.mockReset().mockResolvedValue(null);
  fresh.mockReset().mockResolvedValue([eid, own]);
  file.mockReset().mockResolvedValue(kept.uri);
});

const NOW = new Date(2026, 11, 25, 1, 0);
const withFajr: Settings = { ...DEFAULT_SETTINGS, preAlarms: { ...DEFAULT_SETTINGS.preAlarms, fajr: { ...DEFAULT_PRE_ALARM, on: true, sound: 'suggested', suggested: 'jamanahum' } } };

describe('«مختارات صوتية» (Mohamed, 25 and 28 Dec)', () => {
  it('every clip that comes with the app is a file the build bundles', () => {
    const app = JSON.parse(readFileSync(join(__dirname, '../../app.json'), 'utf8'));
    const [, plugin] = app.expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-notifications');
    for (const a of ALERT_SOUNDS) {
      expect(plugin.sounds).toContain(`./assets/sounds/${a.raw}.mp3`);
      expect(existsSync(join(__dirname, `../../assets/sounds/${a.raw}.mp3`))).toBe(true);
    }
  });

  it('before a prayer it plays whole, whatever the alarm’s length was: an ayah is not cut by a timer', () => {
    const item = alarmItems(planNotifications(NOW, withFajr, 1), withFajr).find((i) => i.id.endsWith(':fajr:pre'));
    expect(item).toMatchObject({ kind: 'raw', source: 'alert_jamanahum', seconds: 0 });
    expect(item?.open).toBeUndefined();
  });

  it('on an azkar reminder the app plays it, and the notification itself stays quiet', () => {
    const s: Settings = { ...DEFAULT_SETTINGS, reminders: { ...DEFAULT_SETTINGS.reminders, m: { ...DEFAULT_SETTINGS.reminders.m, on: true, sound: 'jamanahum' } } };
    const plan = planNotifications(NOW, s, 1);
    const morning = plan.find((p) => p.kind === 'azkar-m')!;
    const evening = plan.find((p) => p.kind === 'azkar-e')!;
    expect(alarmItems(plan, s).filter((i) => i.open === 'azkar')).toEqual([expect.objectContaining({ id: morning.id, at: morning.at.getTime(), source: 'alert_jamanahum', seconds: 0 })]);
    expect([channelFor(morning, s), soundFor(morning, s, 'android'), soundFor(morning, s, 'ios')]).toEqual([CHANNELS.azkarQuiet, false, 'default']);
    expect([channelFor(evening, s), soundFor(evening, s, 'android')]).toEqual([CHANNELS.azkarStill, 'default']);
  });

  it('is kept in the settings, and an unknown one falls back to the takbir', () => {
    const merged = mergeSettings({ ...withFajr, reminders: { ...withFajr.reminders, e: { ...withFajr.reminders.e, sound: 'jamanahum' } } });
    expect(merged.preAlarms.fajr).toMatchObject({ on: true, sound: 'suggested', suggested: 'jamanahum' });
    expect(merged.reminders.e.sound).toBe('jamanahum');
    const gone = mergeSettings({ ...withFajr, preAlarms: { ...withFajr.preAlarms, fajr: { ...withFajr.preAlarms.fajr, suggested: 'other' as never } } });
    expect(gone.preAlarms.fajr.sound).toBe('takbir');
  });

  it('a clip from the site plays from the phone, with the takbir behind it if its file is gone', () => {
    const s = mergeSettings({ ...withFajr, clips: [kept], preAlarms: { ...withFajr.preAlarms, fajr: { ...withFajr.preAlarms.fajr, suggested: 'eid1' } }, reminders: { ...withFajr.reminders, m: { ...withFajr.reminders.m, on: true, sound: 'eid1' } } });
    expect([s.preAlarms.fajr.suggested, s.reminders.m.sound]).toEqual(['eid1', 'eid1']);
    const plan = planNotifications(NOW, s, 1);
    const items = alarmItems(plan, s);
    const of = (end: string) => items.find((i) => i.id.endsWith(end));
    expect(of(':fajr:pre')).toMatchObject({ kind: 'uri', source: kept.uri, seconds: 0, fallback: expect.stringMatching(/_short$/) });
    expect(items.find((i) => i.open === 'azkar')).toMatchObject({ kind: 'uri', source: kept.uri });
    expect(channelFor(plan.find((p) => p.kind === 'azkar-m')!, s)).toBe(CHANNELS.azkarQuiet);
    // Not on this phone any more: the alarm is not lost.
    expect(mergeSettings({ ...s, clips: [{ ...kept, uri: 'http://x' }] }).preAlarms.fajr).toMatchObject({ on: true, sound: 'takbir' });
  });

  it('offers the list as it came, and one taken off it only while an alarm uses it', () => {
    expect(offered(null, DEFAULT_SETTINGS).map((c) => c.id)).toEqual(['jamanahum']);
    expect(offered([eid], DEFAULT_SETTINGS).map((c) => c.id)).toEqual(['eid1']);
    expect(offered([eid], withFajr).map((c) => c.id)).toEqual(['eid1', 'jamanahum']);
    expect(offered([], { ...DEFAULT_SETTINGS, clips: [kept] })).toEqual([]);
    expect(clipWords(own, 'en').name).toBe('Recitation from Al Imran');
    expect(clipWords({ ...own, name: 'جمعناهم' }, 'en').name).toBe('جمعناهم');
  });

  it('asks for the list when the page opens and when the button is pressed', async () => {
    await renderWithApp(<ClipsScreen />);
    expect(await screen.findByText('تكبيرات العيد')).toBeTruthy();
    expect(screen.getByText('القائمة محدّثة.')).toBeTruthy();
    expect(fresh).toHaveBeenCalledTimes(1);
    fresh.mockRejectedValue(new Error('offline'));
    await fireEvent.press(screen.getByTestId('clips-refresh'));
    await waitFor(() => expect(screen.getByTestId('clips-status')).toHaveTextContent(/تعذّر تحميل الجديد/));
    expect(screen.getByText('تكبيرات العيد')).toBeTruthy();
    expect(file).not.toHaveBeenCalled();
  });

  const press = async (id: string) => act(async () => void fireEvent.press(await screen.findByTestId(id)));
  const text = (id: string) => screen.getByTestId(id).props.children as string;

  it('is put on an alarm at a time he sets; another alarm there is replaced only once he says yes', async () => {
    const asr = { ...DEFAULT_PRE_ALARM, on: true, minutes: 15, sound: 'adhan' as const };
    const { services } = await renderWithApp(<ClipsScreen />, { settings: { ...DEFAULT_SETTINGS, preAlarms: { ...DEFAULT_SETTINGS.preAlarms, asr } } });
    const last = () => services.saveSettings.mock.lastCall![0] as Settings;
    await press('clip-use-eid1');
    // Each alarm says what it is now.
    expect(text('clip-now-asr')).toMatch(/^منبّه قبلها بـ١٥ دقيقة، .+، الأذان$/);
    expect(text('clip-now-dhuhr')).toBe('لا منبّه الآن');
    await press('clip-to-asr');
    expect(text('clip-rings')).toMatch(/^العصر .+، فيرن المنبّه .+$/);
    await press('pre-alarm-minutes-10');
    await press('clip-ok');
    expect(screen.getByText('هل تستبدل المنبّه الحالي؟')).toBeTruthy();
    expect(text('clip-old')).toMatch(/١٥ دقيقة، .+، الأذان$/);
    expect(text('clip-new')).toMatch(/١٠ دقائق، .+، تكبيرات العيد$/);
    // «لا»: as it was.
    await press('clip-keep');
    expect(file).not.toHaveBeenCalled();
    expect(text('clip-now-asr')).toMatch(/الأذان$/);
    await press('clip-to-asr');
    await press('pre-alarm-minutes-10');
    await press('clip-ok');
    await press('clip-replace');
    await waitFor(() => expect(last().preAlarms.asr).toMatchObject({ on: true, minutes: 10, sound: 'suggested', suggested: 'eid1' }));
    expect(last().clips).toEqual([kept]);
    expect(text('clip-now-asr')).toMatch(/١٠ دقائق، .+، تكبيرات العيد$/);
    expect(text('clip-uses-eid1')).toMatch(/^يعمل الآن: قبل العصر /);
    // Its own time changes with no question, and it can be stopped.
    await press('clip-to-asr');
    await press('pre-alarm-minutes-15');
    await press('clip-ok');
    await waitFor(() => expect(last().preAlarms.asr.minutes).toBe(15));
    await press('clip-to-asr');
    await press('clip-remove');
    await waitFor(() => expect(last().preAlarms.asr.on).toBe(false));
  });

  it('where there was no alarm it asks nothing, and the azkar keep their own reminder when it is taken off', async () => {
    const { services } = await renderWithApp(<ClipsScreen />);
    const last = () => services.saveSettings.mock.lastCall![0] as Settings;
    await press('clip-use-eid1');
    await press('clip-to-dhuhr');
    await press('clip-ok');
    await waitFor(() => expect(last().preAlarms.dhuhr).toMatchObject({ on: true, suggested: 'eid1' }));
    const was = last().reminders.m;
    await press('clip-to-azkar-m');
    await press('clip-minutes-up');
    await press('clip-ok');
    expect(text('clip-old')).toMatch(/صوت إشعارات الجوال$/);
    await press('clip-replace');
    await waitFor(() => expect(last().reminders.m).toEqual({ on: true, anchor: was.anchor, minutes: was.minutes + 5, sound: 'eid1' }));
    await press('clip-to-azkar-m');
    await press('clip-remove');
    await waitFor(() => expect(last().reminders.m).toEqual({ on: true, anchor: was.anchor, minutes: was.minutes + 5 }));
  });

  it('back undoes a step before it closes the sheet', async () => {
    await renderWithApp(<ClipsScreen />, { settings: { ...DEFAULT_SETTINGS, preAlarms: { ...DEFAULT_SETTINGS.preAlarms, asr: { ...DEFAULT_PRE_ALARM, on: true } } } });
    await press('clip-use-eid1');
    await press('clip-to-asr');
    await press('clip-ok');
    const back = async () => act(async () => void takeBackStep());
    await back();
    expect(screen.getByTestId('clip-ok')).toBeTruthy();
    await back();
    expect(screen.getByTestId('clip-to-asr')).toBeTruthy();
    await back();
    expect(screen.queryByTestId('clip-sheet')).toBeNull();
  });

  it('changes no alarm when the clip cannot come', async () => {
    file.mockRejectedValue(new Error('offline'));
    const { services } = await renderWithApp(<ClipsScreen />);
    await press('clip-use-eid1');
    await press('clip-to-fajr');
    services.saveSettings.mockClear();
    await press('clip-ok');
    expect(screen.getAllByText(/تعذّر تحميل المقطع/).length).toBeGreaterThan(0);
    expect(services.saveSettings).not.toHaveBeenCalled();
  });

  it('is heard from the page, and its button goes back when it ends', async () => {
    const play = jest.spyOn(prayerVibration, 'playSound').mockImplementation(() => undefined);
    const now = jest.spyOn(prayerVibration, 'playingAlarm').mockReturnValue({ id: 'preview' });
    await renderWithApp(<ClipsScreen />);
    await screen.findByTestId('clip-play-eid1');
    jest.useFakeTimers();
    await act(async () => void fireEvent.press(screen.getByTestId('clip-play-eid1')));
    expect(play).toHaveBeenCalledWith(expect.objectContaining({ kind: 'uri', source: kept.uri, seconds: 0, title: 'تكبيرات العيد' }));
    expect(screen.getByLabelText(ar.settings.stopA11y('تكبيرات العيد'))).toBeTruthy();
    now.mockReturnValue(null);
    await act(async () => {
      jest.advanceTimersByTime(1600);
    });
    expect(screen.getByLabelText(ar.settings.previewA11y('تكبيرات العيد'))).toBeTruthy();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('is among the choices of the alarm before a prayer', async () => {
    saved.mockResolvedValue([eid, own]);
    const pickers = { ringtone: async () => null, file: async () => null };
    const { services } = await renderWithApp(<PreAlarmSheet prayer="asr" at={NOW} onClose={() => undefined} pickers={pickers} />);
    await fireEvent.press(screen.getByTestId('pre-alarm-sound-suggested'));
    expect((await screen.findByTestId('pre-alarm-clip-jamanahum')).props.accessibilityState.selected).toBe(true);
    await act(async () => void fireEvent.press(screen.getByTestId('pre-alarm-clip-eid1')));
    expect(screen.getByTestId('pre-alarm-clip-eid1').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('pre-alarm-save'));
    await waitFor(() => expect((services.saveSettings.mock.lastCall![0] as Settings).preAlarms.asr).toMatchObject({ sound: 'suggested', suggested: 'eid1' }));
    expect(fresh).not.toHaveBeenCalled();
  });
});
