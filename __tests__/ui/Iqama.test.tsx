import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { IQAMA_AHEAD, alarmItems, planNotifications } from '../../src/domain/notificationPlan';
import { cleanIqama, iqamaNow } from '../../src/domain/iqama';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { DEFAULT_SETTINGS, mergeSettings, withAlert } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { fmt } from '../../src/i18n/format';
import { STRINGS } from '../../src/i18n/strings';
import { guardList, reschedule, vibrationTimes } from '../../src/services/notifications';
import { HomeScreen } from '../../src/ui/screens/HomeScreen';
import { SettingsScreen } from '../../src/ui/screens/SettingsScreen';
import { prayerVibration } from '../../modules/prayer-vibration';
import { renderWithApp } from '../helpers';

// Saturday, before the Fajr.
const NOW = new Date(2026, 11, 26, 1, 0);
const S: Settings = { ...DEFAULT_SETTINGS, iqama: { fajr: 25, dhuhr: 15, asr: 0, maghrib: 5, isha: 20 } };
const times = computeDayTimes(NOW, S.location, S.offsets, S.method, S.asr);

describe('«الإقامة» (Mohamed, 27 Dec)', () => {
  it('has no recording until one whose owner is known: none is bundled, and no language promises one', () => {
    expect(readFileSync(join(__dirname, '../../app.json'), 'utf8')).not.toContain('iqama_');
    expect(existsSync(join(__dirname, '../../assets/sounds/iqama_makkah.mp3'))).toBe(false);
    for (const s of Object.values(STRINGS)) expect(s.settings.iqama.hint).not.toMatch(/المسجد الحرام|مسجد حرام|Masjid al-Haram/);
  });

  it('none until he chooses it, and only a whole number of minutes up to ninety is kept', () => {
    expect(Object.values(DEFAULT_SETTINGS.iqama)).toEqual([0, 0, 0, 0, 0]);
    expect(planNotifications(NOW, DEFAULT_SETTINGS).some((p) => p.kind === 'iqama')).toBe(false);
    expect(cleanIqama({ fajr: 20, dhuhr: 91, asr: -5, maghrib: 7.5, isha: 'x' })).toEqual({ fajr: 20, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 });
    expect(mergeSettings({ ...S }).iqama).toEqual(S.iqama);
  });

  it('comes those minutes after the adhan, even of a silent prayer, as a strong vibration', () => {
    const s = withAlert(S, 'fajr', 'silent');
    const plan = planNotifications(NOW, s, 1);
    const all = plan.filter((p) => p.kind === 'iqama');
    expect(all.map((p) => [p.prayer, (p.at.getTime() - times[p.prayer!].getTime()) / 60_000])).toEqual([['fajr', 25], ['dhuhr', 15], ['maghrib', 5], ['isha', 20]]);
    expect(all[1]).toMatchObject({ title: 'إقامة الظهر', body: 'قد قامت الصلاة' });
    expect(alarmItems(all, s)[0]).toMatchObject({ kind: 'raw', source: '', seconds: 0, quiet: 'buzz' });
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
    expect(held[0]).toMatchObject({ channel: '', buzz: false, sound: { source: '', quiet: 'buzz' } });
  });

  it('is not sent as a notification of the schedule’s', async () => {
    const api = { setNotificationChannelAsync: jest.fn(), deleteNotificationChannelAsync: jest.fn(), getPermissionsAsync: jest.fn(async () => ({ granted: true })), requestPermissionsAsync: jest.fn(async () => ({ granted: true })), getAllScheduledNotificationsAsync: jest.fn(async () => []), cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined), cancelScheduledNotificationAsync: jest.fn(async () => undefined), scheduleNotificationAsync: jest.fn(async () => 'x'), SchedulableTriggerInputTypes: { DATE: 'date' }, AndroidImportance: {}, AndroidNotificationVisibility: {}, AndroidNotificationPriority: {} };
    await reschedule(S, NOW, api as never, 'android', { schedule: jest.fn(), scheduleNudges: jest.fn(), scheduleAlarms: jest.fn() });
    expect(api.scheduleNotificationAsync.mock.calls.length).toBeGreaterThan(5);
    expect(JSON.stringify(api.scheduleNotificationAsync.mock.calls)).not.toContain('إقامة');
  });

  it('the phone is given the words of the next prayer and every prayer of two months (Mohamed, 27 Dec: once, midway)', () => {
    const g = guardList(NOW, S, []);
    expect(g.words).toEqual({ next: 'الصلاة القادمة: {name}', at: 'عند {time}', channel: 'الصلاة القادمة' });
    expect(g.prayers).toHaveLength(300);
    expect(g.prayers[1]).toEqual({ at: times.dhuhr.getTime(), name: 'الظهر', clock: fmt('ar').clock(times.dhuhr) });
    expect([g.note, g.service]).toEqual([true, false]);
    expect(guardList(NOW, { ...S, nextPrayerNote: false, adhanAwake: true }, [])).toMatchObject({ note: false, service: true });
    for (const lang of ['ar', 'en', 'ur', 'fr', 'de', 'pt'] as const) {
      expect(STRINGS[lang].settings.nextPrayer.next).toContain('{name}');
      expect(STRINGS[lang].settings.nextPrayer.at).toContain('{time}');
    }
  });

  it('the service that stayed is off for whoever had it, and the note is on (27 Dec)', () => {
    const old = mergeSettings({ ...DEFAULT_SETTINGS, adhanService: true, nextPrayerNote: undefined, adhanAwake: undefined } as never);
    expect([old.nextPrayerNote, old.adhanAwake]).toEqual([true, false]);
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
    expect(play).toHaveBeenCalledWith(expect.objectContaining({ source: '' }));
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

  it('the adhan tried in its sheet is heard to its end, then can be tried again (Mohamed, 1 Jan 2027)', async () => {
    const play = jest.spyOn(prayerVibration, 'playSound').mockImplementation(() => undefined as never);
    const now = jest.spyOn(prayerVibration, 'playingAlarm').mockReturnValue(null);
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('settings-screen');
    await fireEvent.press(screen.getByTestId('adhan-settings-asr'));
    const button = () => within(screen.getByTestId('prayer-adhan-test'));
    jest.useFakeTimers();
    await fireEvent.press(screen.getByTestId('prayer-adhan-test'));
    expect(play).toHaveBeenLastCalledWith(expect.objectContaining({ source: 'adhan_mulla', seconds: 0 }));
    const pass = async (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
    await pass(1500);
    expect(button().getByText('إيقاف')).toBeTruthy();
    now.mockReturnValue({ id: 'x' });
    await pass(180_000);
    expect(button().getByText('إيقاف')).toBeTruthy();
    now.mockReturnValue(null);
    await pass(1000);
    expect(button().queryByText('إيقاف')).toBeNull();
    jest.useRealTimers();
    play.mockRestore();
    now.mockRestore();
  });
});
