import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { IQAMA_AHEAD, alarmItems, planNotifications } from '../../src/domain/notificationPlan';
import { IQAMA_SOUND, cleanIqama, iqamaNow } from '../../src/domain/iqama';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { DEFAULT_SETTINGS, mergeSettings, withAlert } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { fmt } from '../../src/i18n/format';
import { STRINGS } from '../../src/i18n/strings';
import { guardList, reschedule, serviceWords, vibrationTimes } from '../../src/services/notifications';
import { HomeScreen } from '../../src/ui/screens/HomeScreen';
import { SettingsScreen } from '../../src/ui/screens/SettingsScreen';
import { prayerVibration } from '../../modules/prayer-vibration';
import { renderWithApp } from '../helpers';

// Saturday, before the Fajr.
const NOW = new Date(2026, 11, 26, 1, 0);
const S: Settings = { ...DEFAULT_SETTINGS, iqama: { fajr: 25, dhuhr: 15, asr: 0, maghrib: 5, isha: 20 } };
const times = computeDayTimes(NOW, S.location, S.offsets, S.method, S.asr);

describe('«الإقامة» (Mohamed, 27 Dec)', () => {
  it('its recording is a file the build bundles', () => {
    const app = JSON.parse(readFileSync(join(__dirname, '../../app.json'), 'utf8'));
    const [, plugin] = app.expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-notifications');
    expect(plugin.sounds).toContain(`./assets/sounds/${IQAMA_SOUND}.mp3`);
    expect(existsSync(join(__dirname, `../../assets/sounds/${IQAMA_SOUND}.mp3`))).toBe(true);
  });

  it('none until he chooses it, and only a whole number of minutes up to ninety is kept', () => {
    expect(Object.values(DEFAULT_SETTINGS.iqama)).toEqual([0, 0, 0, 0, 0]);
    expect(planNotifications(NOW, DEFAULT_SETTINGS).some((p) => p.kind === 'iqama')).toBe(false);
    expect(cleanIqama({ fajr: 20, dhuhr: 91, asr: -5, maghrib: 7.5, isha: 'x' })).toEqual({ fajr: 20, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 });
    expect(mergeSettings({ ...S }).iqama).toEqual(S.iqama);
  });

  it('comes those minutes after the adhan, even of a silent prayer, as a sound that turns into a vibration on a silent phone', () => {
    const s = withAlert(S, 'fajr', 'silent');
    const plan = planNotifications(NOW, s, 1);
    const all = plan.filter((p) => p.kind === 'iqama');
    expect(all.map((p) => [p.prayer, (p.at.getTime() - times[p.prayer!].getTime()) / 60_000])).toEqual([['fajr', 25], ['dhuhr', 15], ['maghrib', 5], ['isha', 20]]);
    expect(all[1]).toMatchObject({ title: 'إقامة الظهر', body: 'قد قامت الصلاة' });
    expect(alarmItems(all, s)[0]).toMatchObject({ kind: 'raw', source: IQAMA_SOUND, seconds: 0, quiet: 'buzz' });
    // The app plays it itself: it is not among the vibrations of the schedule.
    expect(vibrationTimes(plan, s).some((v) => all.some((p) => p.at.getTime() === (typeof v === 'number' ? v : (v as { at: number }).at)))).toBe(false);
  });

  it('none on Friday’s Dhuhr, for the khutbah', () => {
    const friday = planNotifications(new Date(2026, 11, 25, 1), S, 1).filter((p) => p.kind === 'iqama');
    expect(friday.map((p) => p.prayer)).toEqual(['fajr', 'maghrib', 'isha']);
  });

  it('takes no place from the schedule, and the guard holds two months of it', () => {
    const bare = planNotifications(NOW, DEFAULT_SETTINGS);
    const plan = planNotifications(NOW, S);
    expect(plan.filter((p) => p.kind !== 'iqama')).toEqual(bare);
    expect(plan.filter((p) => p.kind === 'iqama')).toHaveLength(IQAMA_AHEAD);
    const held = guardList(NOW, S, plan).items.filter((x) => x.id.endsWith(':iqama'));
    expect(held.length).toBeGreaterThan(200);
    expect(held[0]).toMatchObject({ channel: '', buzz: false, sound: { source: IQAMA_SOUND, quiet: 'buzz' } });
  });

  it('is not sent as a notification of the schedule’s', async () => {
    const api = { setNotificationChannelAsync: jest.fn(), deleteNotificationChannelAsync: jest.fn(), getPermissionsAsync: jest.fn(async () => ({ granted: true })), requestPermissionsAsync: jest.fn(async () => ({ granted: true })), getAllScheduledNotificationsAsync: jest.fn(async () => []), cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined), cancelScheduledNotificationAsync: jest.fn(async () => undefined), scheduleNotificationAsync: jest.fn(async () => 'x'), SchedulableTriggerInputTypes: { DATE: 'date' }, AndroidImportance: {}, AndroidNotificationVisibility: {}, AndroidNotificationPriority: {} };
    await reschedule(S, NOW, api as never);
    expect(api.scheduleNotificationAsync.mock.calls.length).toBeGreaterThan(5);
    expect(JSON.stringify(api.scheduleNotificationAsync.mock.calls)).not.toContain('إقامة');
  });

  it('the service says the next prayer, its time and how long is left, in every language', () => {
    const g = guardList(NOW, S, []);
    expect(g.words).toMatchObject({ next: 'الصلاة القادمة: {name}', at: 'عند {time}', iqama: 'إقامة {name}', comma: '، ' });
    expect(g.prayers).toHaveLength(300);
    expect(g.prayers[1]).toEqual({ at: times.dhuhr.getTime(), name: 'الظهر', clock: fmt('ar').clock(times.dhuhr), iqama: times.dhuhr.getTime() + 15 * 60_000, iqamaClock: expect.any(String) });
    expect(g.prayers[2].iqama).toBeUndefined();
    // What the phone puts together is what the app writes, for each minute of a day.
    for (const lang of ['ar', 'en', 'ur', 'fr', 'de', 'pt'] as const) {
      const f = fmt(lang);
      const w = serviceWords(f, STRINGS[lang].settings.adhanService);
      for (let m = 1; m < 24 * 60; m += 1) {
        const [h, r] = [Math.floor(m / 60), m % 60];
        expect((h ? w.hours[h] + w.after[r] : w.minutes[r]) + w.post).toBe(f.countdown(0, m * 60_000));
      }
    }
  });

  it('the home card counts to the iqama after the adhan, then to the next prayer again', async () => {
    const later = (m: number) => new Date(times.dhuhr.getTime() + m * 60_000);
    expect([iqamaNow(later(-1), S), iqamaNow(later(15), S)]).toEqual([null, null]);
    expect(iqamaNow(later(0), S)).toEqual({ id: 'dhuhr', at: later(15) });
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: later(5), settings: S });
    expect((await screen.findByTestId('next-name')).props.children).toBe('الإقامة');
    expect(screen.getByTestId('next-card').props.accessibilityLabel).toContain('إقامة الظهر');
  });

  it('is chosen in each prayer’s sheet: a step, or a number he writes, with a test of the sound', async () => {
    const play = jest.spyOn(prayerVibration, 'playSound').mockImplementation(() => undefined as never);
    const { services } = await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('adhan-settings-fajr'));
    expect(screen.getByTestId('iqama-0').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('iqama-20'));
    await fireEvent.press(screen.getByTestId('iqama-test'));
    expect(play).toHaveBeenCalledWith(expect.objectContaining({ source: IQAMA_SOUND }));
    await fireEvent.press(screen.getByTestId('prayer-adhan-save'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ iqama: { fajr: 20, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 } })));
    expect(screen.getByTestId('iqama-summary-fajr').props.children).toBe('الإقامة بعد ٢٠ دقيقة');
    expect(screen.queryByTestId('iqama-summary-asr')).toBeNull();

    await fireEvent.press(screen.getByTestId('adhan-settings-asr'));
    await fireEvent.press(screen.getByTestId('iqama-other'));
    await fireEvent.changeText(screen.getByTestId('iqama-input'), '٧');
    await fireEvent.press(screen.getByTestId('prayer-adhan-save'));
    await waitFor(() => expect(screen.getByTestId('iqama-summary-asr').props.children).toBe('الإقامة بعد ٧ دقائق'));
    // Opened again, his own number stands in its box.
    await fireEvent.press(screen.getByTestId('adhan-settings-asr'));
    expect(screen.getByTestId('iqama-input').props.value).toBe('٧');
    play.mockRestore();
  });
});
