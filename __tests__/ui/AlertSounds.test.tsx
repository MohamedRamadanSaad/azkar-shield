import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALERT_SOUNDS } from '../../src/data/alertSounds';
import { alarmItems, planNotifications } from '../../src/domain/notificationPlan';
import { DEFAULT_PRE_ALARM, DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { CHANNELS, channelFor, soundFor } from '../../src/services/notifications';
import { AlertSoundsSection } from '../../src/ui/screens/settings/AlertSoundsSection';
import { prayerVibration } from '../../modules/prayer-vibration';
import { renderWithApp } from '../helpers';

const NOW = new Date(2026, 11, 25, 1, 0);
const withFajr: Settings = { ...DEFAULT_SETTINGS, preAlarms: { ...DEFAULT_SETTINGS.preAlarms, fajr: { ...DEFAULT_PRE_ALARM, on: true, sound: 'suggested', suggested: 'jamanahum' } } };

describe('«أصوات مقترحة للتنبيهات» (Mohamed, 25 Dec)', () => {
  it('every suggested sound is a file the build bundles', () => {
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
    const kept = mergeSettings({ ...withFajr, reminders: { ...withFajr.reminders, e: { ...withFajr.reminders.e, sound: 'jamanahum' } } });
    expect(kept.preAlarms.fajr).toMatchObject({ on: true, sound: 'suggested', suggested: 'jamanahum' });
    expect(kept.reminders.e.sound).toBe('jamanahum');
    const gone = mergeSettings({ ...withFajr, preAlarms: { ...withFajr.preAlarms, fajr: { ...withFajr.preAlarms.fajr, suggested: 'other' as never } } });
    expect(gone.preAlarms.fajr.sound).toBe('takbir');
  });

  it('a tap uses it for an alarm; another puts the alarm back as it was', async () => {
    const asr = { ...DEFAULT_PRE_ALARM, on: true, minutes: 15, sound: 'adhan' as const };
    const { services } = await renderWithApp(<AlertSoundsSection />, { settings: { ...DEFAULT_SETTINGS, preAlarms: { ...DEFAULT_SETTINGS.preAlarms, asr } } });
    const last = () => services.saveSettings.mock.lastCall![0] as Settings;
    await fireEvent.press(screen.getByTestId('alert-sound-jamanahum-asr'));
    await waitFor(() => expect(last().preAlarms.asr).toMatchObject({ on: true, minutes: 15, sound: 'suggested', suggested: 'jamanahum' }));
    expect(screen.getByTestId('alert-sound-jamanahum-asr').props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByTestId('alert-sound-jamanahum-asr'));
    await waitFor(() => expect(last().preAlarms.asr).toEqual(asr));

    await fireEvent.press(screen.getByTestId('alert-sound-jamanahum-azkar-m'));
    await waitFor(() => expect(last().reminders.m).toMatchObject({ on: true, sound: 'jamanahum' }));
    await fireEvent.press(screen.getByTestId('alert-sound-jamanahum-azkar-m'));
    await waitFor(() => expect(last().reminders.m.sound).toBeUndefined());
  });

  it('is heard from the page, and its button goes back when it ends', async () => {
    jest.useFakeTimers();
    const play = jest.spyOn(prayerVibration, 'playSound').mockImplementation(() => undefined);
    const now = jest.spyOn(prayerVibration, 'playingAlarm').mockReturnValue({ id: 'preview' });
    await renderWithApp(<AlertSoundsSection />);
    await fireEvent.press(screen.getByTestId('alert-sound-play-jamanahum'));
    expect(play).toHaveBeenCalledWith(expect.objectContaining({ kind: 'raw', source: 'alert_jamanahum', seconds: 0 }));
    expect(screen.getByText('إيقاف')).toBeTruthy();
    now.mockReturnValue(null);
    await act(async () => {
      jest.advanceTimersByTime(1600);
    });
    expect(screen.getByText('استماع')).toBeTruthy();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });
});
