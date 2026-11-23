import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { SessionRecord } from '../../src/domain/stats';
import type { HeadingReading, HeadingSource } from '../../src/services/heading';
import { AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import { CalendarScreen } from '../../src/ui/screens/CalendarScreen';
import { QiblaScreen } from '../../src/ui/screens/QiblaScreen';
import { StatsScreen } from '../../src/ui/screens/StatsScreen';
import { renderWithApp } from '../helpers';

const NOV23 = new Date(2026, 10, 23, 10, 0);
const rec = (day: string, kind: 'm' | 'e'): SessionRecord => ({ day, kind, done: 32, total: 32, essentialDone: 15, taps: 300, completedAt: Date.parse(`${day}T06:15:00`) });

describe('StatsScreen', () => {
  const sessions = [rec('2026-11-20', 'm'), rec('2026-11-21', 'm'), rec('2026-11-21', 'e'), rec('2026-11-22', 'm'), rec('2026-11-22', 'e')];

  it('fills each day like the shield: half for the morning, full for both', async () => {
    await renderWithApp(<StatsScreen />, { now: NOV23, stats: { sessions, extras: { '2026-11-22': 33 } } });
    await waitFor(() => expect(screen.getByTestId('stat-day-2026-11-20-fill').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ height: '50%' })])));
    expect(screen.getByTestId('stat-day-2026-11-21-fill').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ height: '100%' })]));
    expect(screen.queryByTestId('stat-day-2026-11-19-fill')).toBeNull();
    expect(screen.getByTestId('stat-day-2026-11-21').props.accessibilityLabel).toBe('السبت، ٢١ نوفمبر، الصباح والمساء');
  });

  it('shows the streak, completion and totals', async () => {
    await renderWithApp(<StatsScreen />, { now: NOV23, stats: { sessions, extras: { '2026-11-22': 33 } } });
    await waitFor(() => expect(screen.getByTestId('streak-value').props.children).toBe('٣'));
    expect(screen.getByTestId('tile-full-value').props.children).toBe('٢');
    expect(screen.getByTestId('tile-morning-value').props.children).toBe('٣');
    expect(screen.getByTestId('tile-extras-value').props.children).toBe('٣٣');
    expect(screen.getByTestId('tile-completion-value').props.children).toBe('١١٪'); // 5 of 46 sessions
    expect(screen.getByText('٦:١٥ ص')).toBeTruthy();
  });

  it('browses earlier months but not the future', async () => {
    await renderWithApp(<StatsScreen />, { now: NOV23 });
    await screen.findByTestId('stats-screen');
    expect(screen.getByTestId('stats-month').props.children).toBe('نوفمبر ٢٠٢٦');
    await fireEvent.press(screen.getByTestId('stats-next'));
    expect(screen.getByTestId('stats-month').props.children).toBe('نوفمبر ٢٠٢٦');
    await fireEvent.press(screen.getByTestId('stats-prev'));
    expect(screen.getByTestId('stats-month').props.children).toBe('أكتوبر ٢٠٢٦');
  });
});

describe('stats recording', () => {
  it('writes the session to the stats database as azkar are said', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />, { now: NOV23 });
    await fireEvent.press(await screen.findByTestId('tap-counter'));
    await waitFor(async () => {
      const data = await services.stats.load('2026-11-23', '2026-11-23');
      expect(data.sessions).toEqual([expect.objectContaining({ day: '2026-11-23', kind: 'm', done: 1, taps: 1 })]);
    }, { timeout: 3000 });
  });
});

/** A fake compass we can drive from the test. */
function fakeHeading() {
  let emit: ((r: HeadingReading) => void) | null = null;
  const stop = jest.fn();
  const source: HeadingSource = {
    watch: jest.fn(async (cb) => {
      emit = cb;
      return stop;
    }),
  };
  return { source, stop, send: (r: Partial<HeadingReading>) => act(() => emit!({ trueHeading: 0, magHeading: 0, accuracy: 3, ...r })) };
}

describe('QiblaScreen', () => {
  it('shows the Qibla bearing for Riyadh (244°, SW) and the distance', async () => {
    await renderWithApp(<QiblaScreen heading={fakeHeading().source} onRequestLocation={jest.fn()} />);
    expect((await screen.findByTestId('qibla-bearing')).props.children).toBe('٢٤٤°');
    expect(screen.getByTestId('qibla-point').props.children).toBe('SW');
    expect(screen.getByTestId('qibla-distance').props.children).toMatch(/٧٩٠/);
  });

  it('guides the user to turn, then confirms when facing the Qibla', async () => {
    const h = fakeHeading();
    await renderWithApp(<QiblaScreen heading={h.source} onRequestLocation={jest.fn()} />);
    await screen.findByTestId('qibla-screen');
    expect(screen.getByTestId('qibla-guidance').props.children).toBe('جارٍ تشغيل البوصلة…');
    // Smoothing converges over several readings.
    for (let i = 0; i < 40; i += 1) await h.send({ trueHeading: 200 });
    expect(screen.getByTestId('qibla-guidance').props.children).toBe('استدر يمينًا ٤٤°');
    for (let i = 0; i < 60; i += 1) await h.send({ trueHeading: 300 });
    expect(screen.getByTestId('qibla-guidance').props.children).toBe('استدر يسارًا ٥٦°');
    for (let i = 0; i < 60; i += 1) await h.send({ trueHeading: 244 });
    expect(screen.getByTestId('qibla-guidance').props.children).toBe('أنت متّجه إلى القبلة');
    expect(screen.getByTestId('qibla-heading').props.children).toBe('٢٤٤°');
  });

  it('asks for calibration and notes a magnetic-only heading', async () => {
    const h = fakeHeading();
    await renderWithApp(<QiblaScreen heading={h.source} onRequestLocation={jest.fn()} />);
    await screen.findByTestId('qibla-screen');
    await h.send({ trueHeading: null, magHeading: 120, accuracy: 1 });
    expect(screen.getByTestId('qibla-calibrate')).toBeTruthy();
    expect(screen.getByTestId('qibla-magnetic')).toBeTruthy();
  });

  it('stops the compass when leaving the screen, and copes without a sensor', async () => {
    const h = fakeHeading();
    const view = await renderWithApp(<QiblaScreen heading={h.source} onRequestLocation={jest.fn()} />);
    await screen.findByTestId('qibla-screen');
    await waitFor(() => expect(h.source.watch).toHaveBeenCalled());
    await view.unmount();
    expect(h.stop).toHaveBeenCalled();
    await renderWithApp(<QiblaScreen onRequestLocation={jest.fn()} />);
    expect((await screen.findByTestId('qibla-guidance')).props.children).toBe('البوصلة غير متاحة على هذا الجهاز');
  });
});

describe('CalendarScreen', () => {
  it('leads with the Hijri month and shows both dates with «هـ» and «م»', async () => {
    await renderWithApp(<CalendarScreen />, { now: NOV23 });
    expect((await screen.findByTestId('cal-title')).props.children).toBe('جمادى الآخرة ١٤٤٨ هـ');
    expect(screen.getByTestId('cal-subtitle').props.children).toBe('نوفمبر – ديسمبر ٢٠٢٦ م');
    const day = screen.getByTestId('cal-day-2026-11-23');
    expect(day.props.accessibilityLabel).toContain('الاثنين ١٣ جمادى الآخرة ١٤٤٨ هـ، ٢٣ نوفمبر ٢٠٢٦ م');
    expect(day.props.accessibilityLabel).toContain('صيام أيام البيض (اليوم الأول)');
    expect(screen.getByTestId('cal-dot-2026-11-23-white')).toBeTruthy();
    expect(screen.getByTestId('cal-dot-2026-11-23-fast')).toBeTruthy();
    expect(screen.getAllByText('هـ').length).toBeGreaterThan(28);
    expect(screen.getAllByText('م').length).toBeGreaterThan(28);
  });

  it('shows the selected day details and the next occasion', async () => {
    await renderWithApp(<CalendarScreen />, { now: NOV23 });
    await screen.findByTestId('cal-details');
    expect(screen.getByText('الاثنين، ١٣ جمادى الآخرة ١٤٤٨ هـ')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cal-day-2026-11-26'));
    expect(screen.getByText('الخميس، ١٦ جمادى الآخرة ١٤٤٨ هـ')).toBeTruthy();
    expect(screen.getByText('صيام يوم الخميس')).toBeTruthy();
    expect(screen.getByTestId('cal-upcoming')).toBeTruthy();
    expect(screen.getAllByText('أول رمضان').length).toBeGreaterThan(0);
  });

  it('moves between months and back to today', async () => {
    await renderWithApp(<CalendarScreen />, { now: NOV23 });
    await screen.findByTestId('cal-title');
    expect(screen.queryByTestId('cal-today')).toBeNull();
    await fireEvent.press(screen.getByTestId('cal-next'));
    expect(screen.getByTestId('cal-title').props.children).toBe('رجب ١٤٤٨ هـ');
    expect(screen.getByTestId('cal-today')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cal-today'));
    expect(screen.getByTestId('cal-title').props.children).toBe('جمادى الآخرة ١٤٤٨ هـ');
  });

  it('can lead with the Gregorian month, and works in English', async () => {
    await renderWithApp(<CalendarScreen />, { now: NOV23, settings: { ...DEFAULT_SETTINGS, language: 'en' } });
    await fireEvent.press(await screen.findByTestId('calendar-lead-greg'));
    expect(screen.getByTestId('cal-title').props.children).toBe('November 2026 AD');
    expect(screen.getByTestId('cal-subtitle').props.children).toBe('Jumada al-Ula – Jumada al-Akhirah 1448 AH');
    expect(screen.getAllByText('AH').length).toBeGreaterThan(28);
  });
});
