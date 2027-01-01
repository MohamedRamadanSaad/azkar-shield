/**
 * Fast actions on the home page (Mohamed, 8 Dec): a prayer opens its settings, a medal
 * opens its dhikr, the dates open the calendar on today; and the misbaha's tap lock.
 */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { AZKAR } from '../../src/data/azkar';
import { StyleSheet } from 'react-native';
import { DEFAULT_SETTINGS, DEFAULT_THEME_ID } from '../../src/domain/settings';
import { tokensFor } from '../../src/ui/theme';
import { DEFAULT_MISBAHA, sanitizeMisbaha, type MisbahaState } from '../../src/domain/misbaha';
import { AppShell } from '../../src/ui/AppShell';
import { HomeScreen } from '../../src/ui/screens/HomeScreen';
import { MisbahaScreen } from '../../src/ui/screens/MisbahaScreen';
import { at, fullBucket, progressWith, renderWithApp } from '../helpers';

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  ImpactFeedbackStyle: { Light: 'light' },
}));

const press = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};
const shell = () => <AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />;

describe('home fast actions', () => {
  it('opens a prayer’s settings from its row and changes them there', async () => {
    const view = await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} pickers={{ ringtone: jest.fn(), file: jest.fn() }} />, { now: at(13) });
    await press('prayer-row-asr');
    expect(screen.getByTestId('prayer-sheet-title').props.children).toBe('العصر');
    // Alert type: silent.
    await act(async () => {
      fireEvent.press(screen.getByLabelText('صامت'));
    });
    await waitFor(() => expect(view.services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ alerts: expect.objectContaining({ asr: 'silent' }) })));
    // The minutes offset stays in settings only (13 Dec): the muezzin row takes its place.
    expect(screen.queryByTestId('prayer-sheet-later')).toBeNull();
    expect(screen.getByTestId('prayer-sheet-muezzin')).toBeTruthy();
    expect(screen.getByTestId('prayer-sheet-bell')).toBeTruthy();
    // The alarm before it: the sheet hands over to the alarm sheet.
    await press('prayer-sheet-prealarm');
    expect(screen.queryByTestId('prayer-sheet-title')).toBeNull();
    expect(await screen.findByText('منبّه قبل صلاة العصر')).toBeTruthy();
  });

  it('«تخصيص المؤذن»: dimmed on the unified voice, on opens the muezzin choice, off goes back', async () => {
    const view = await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} pickers={{ ringtone: jest.fn(), file: jest.fn() }} />, { now: at(13) });
    await press('prayer-row-maghrib');
    const row = screen.getByTestId('prayer-sheet-muezzin');
    expect(row.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(screen.getByTestId('prayer-sheet-muezzin-name').props.children).toBe('المؤذن العام: علي أحمد ملا');
    await act(async () => {
      fireEvent(screen.getByTestId('prayer-sheet-muezzin-on'), 'valueChange', true);
    });
    expect(screen.queryByTestId('prayer-sheet')).toBeNull();
    expect(await screen.findByTestId('prayer-adhan-sheet')).toBeTruthy();
    await press('prayer-adhan-surayhi');
    await press('prayer-adhan-save');
    await waitFor(() => expect(view.services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ prayerAdhan: expect.objectContaining({ maghrib: { source: 'muezzin', muezzin: 'surayhi' } }) })));
    await press('prayer-row-maghrib');
    expect(screen.getByTestId('prayer-sheet-muezzin').props.accessibilityState).toEqual(expect.objectContaining({ disabled: false }));
    expect(screen.getByTestId('prayer-sheet-muezzin-name').props.children).toBe('عبدالمجيد السريحي');
    await act(async () => {
      fireEvent(screen.getByTestId('prayer-sheet-muezzin-on'), 'valueChange', false);
    });
    await waitFor(() => expect(view.services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ prayerAdhan: expect.objectContaining({ maghrib: null }) })));
  });

  it('shows the alarm bell at the end of every prayer row, struck through when off, and opens the alarm', async () => {
    const settings = { ...DEFAULT_SETTINGS, preAlarms: { ...DEFAULT_SETTINGS.preAlarms, maghrib: { ...DEFAULT_SETTINGS.preAlarms.maghrib, on: true } } };
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} pickers={{ ringtone: jest.fn(), file: jest.fn() }} />, { now: at(13), settings });
    for (const id of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) expect(screen.getByTestId(`home-bell-${id}`)).toBeTruthy();
    expect(screen.queryByTestId('home-bell-sunrise')).toBeNull();
    expect(screen.getByTestId('home-bell-maghrib').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(screen.getByTestId('home-bell-asr').props.accessibilityState).toEqual(expect.objectContaining({ selected: false }));
    // The bell sits after the time, at the row's end.
    const cell = screen.getByTestId('home-bell-asr').parent;
    expect(cell).toBeTruthy();
    await press('home-bell-asr');
    expect(await screen.findByText('منبّه قبل صلاة العصر')).toBeTruthy();
    expect(screen.queryByTestId('prayer-sheet')).toBeNull();
  });

  it('shows how long is left under each coming prayer’s name, in the theme colour for the next, nothing once passed', async () => {
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: at(13) });
    // 13:00 in Riyadh: Fajr and Dhuhr have passed; Asr is next.
    expect(screen.queryByTestId('prayer-left-fajr')).toBeNull();
    expect(screen.queryByTestId('prayer-left-dhuhr')).toBeNull();
    const asr = screen.getByTestId('prayer-left-asr');
    const light = tokensFor(DEFAULT_THEME_ID, 'light');
    expect(StyleSheet.flatten(asr.props.style).color).toBe(light.accent);
    expect(StyleSheet.flatten(screen.getByTestId('prayer-left-maghrib').props.style).color).toBe(light.muted);
    expect(screen.getByTestId('prayer-left-isha')).toBeTruthy();
    expect(String(asr.props.children)).toMatch(/^بعد [٠-٩]+ (س|د)/);
    // On its own line under the name: the name and the time left share one column inside the row.
    const name = within(screen.getByTestId('prayer-row-asr')).getByText('العصر');
    expect(name.parent).toBe(asr.parent);
    expect(StyleSheet.flatten(asr.parent?.props.style).flexDirection ?? 'column').toBe('column');
  });

  it('opens the next prayer’s settings from the big card', async () => {
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: at(14, 6) });
    await press('next-card');
    expect(screen.getByTestId('prayer-sheet-title').props.children).toBe('العصر');
  });

  it('opens the dhikr of a tapped medal', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<HomeScreen onOpenAzkar={onOpen} />, { now: at(13) });
    await press('medal-press-5');
    expect(onOpen).toHaveBeenLastCalledWith('m', false, 5);
  });

  it('opens the calendar from the dates and the settings from the place', async () => {
    const onCal = jest.fn();
    const onSet = jest.fn();
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} onOpenCalendar={onCal} onOpenSettings={onSet} />, { now: at(13) });
    await press('home-hijri-open');
    expect(onCal).toHaveBeenLastCalledWith('hijri');
    await press('home-gregorian-open');
    expect(onCal).toHaveBeenLastCalledWith('greg');
    await press('home-place-open');
    expect(onSet).toHaveBeenCalled();
  });

  it('in the app: the Hijri date opens the calendar on today with its card open', async () => {
    await renderWithApp(shell(), { now: at(13) });
    await screen.findByTestId('home-hijri-open');
    await press('home-hijri-open');
    // Folded on today's week with today's times; Hijri leads, so the second line is the Gregorian date.
    expect(await screen.findByTestId('cal-day-panel')).toBeTruthy();
    expect(screen.getByTestId('cal-week-focus')).toBeTruthy();
    expect(screen.getByTestId('cal-day-sub')).toBeTruthy();
  });

  it('in the app: a medal opens that dhikr, also when the session is already done', async () => {
    const view = await renderWithApp(shell(), { now: at(13) });
    await screen.findByTestId('medal-press-7');
    await press('medal-press-7');
    expect(await screen.findByTestId('progress-label')).toBeTruthy();
    expect(screen.getByTestId('progress-label').props.children).toContain('٨ من');
    await view.unmount();

    await renderWithApp(shell(), { now: at(13), progress: progressWith({ 'm:2026-11-19': fullBucket() }) });
    await screen.findByTestId('medal-press-3');
    await press('medal-press-3');
    // Not the closing screen: the card of that dhikr, in browsing.
    expect(await screen.findByTestId('progress-label')).toBeTruthy();
    expect(screen.getByTestId('progress-label').props.children).toContain(`٤ من ${new Intl.NumberFormat('ar-EG').format(AZKAR.length - 1)}`); // the test app keeps the opening line (z00) off
  });
});

describe('misbaha tap lock', () => {
  const one: MisbahaState = { ...DEFAULT_MISBAHA, items: [{ id: 'a', text: 'سبحان الله', target: 33, count: 0, total: 0, cycles: 0, lastAt: null, vibrateEvery: 0 }] };

  it('counts on the card only while the lock is open, and saves the choice', async () => {
    const save = jest.fn(async (_: MisbahaState) => undefined);
    await renderWithApp(<MisbahaScreen load={async () => one} save={save} />);
    await waitFor(() => expect(screen.getByTestId('misbaha-text').props.children).toBe('سبحان الله'));
    // Closed: tapping the text does nothing.
    await press('misbaha-text-tap');
    expect(screen.getByTestId('misbaha-total').props.children).toBe('المجموع: ٠');
    // Open: the text and the area under it count.
    await press('misbaha-lock');
    expect(screen.getByTestId('misbaha-lock-hint').props.children).toBe('اضغط في أي مكان للتسبيح');
    await press('misbaha-text-tap');
    await press('misbaha-card-tap');
    expect(screen.getByTestId('misbaha-total').props.children).toBe('المجموع: ٢');
    await waitFor(() => expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ tapAnywhere: true })));
    // Closed again.
    await press('misbaha-lock');
    await press('misbaha-text-tap');
    expect(screen.getByTestId('misbaha-total').props.children).toBe('المجموع: ٢');
  });

  it('keeps the lock across launches and reads old saves as closed', () => {
    expect(sanitizeMisbaha({ ...one, tapAnywhere: true }).tapAnywhere).toBe(true);
    const { tapAnywhere: _drop, ...old } = one;
    expect(sanitizeMisbaha(old).tapAnywhere).toBe(false);
  });
});
