import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { SessionRecord } from '../../src/domain/stats';
import type { HeadingReading, HeadingSource } from '../../src/services/heading';
import { AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import { CalendarScreen, tooltipAnchor, weekRows } from '../../src/ui/screens/CalendarScreen';
import { clampBubble } from '../../src/ui/components/Tooltip';
import { QiblaScreen } from '../../src/ui/screens/QiblaScreen';
import { dayLook, statValue, StatsScreen } from '../../src/ui/screens/StatsScreen';
import { tokensFor } from '../../src/ui/theme';
import { THEMES } from '../../src/ui/themes';
import { renderWithApp } from '../helpers';

const NOV23 = new Date(2026, 10, 23, 10, 0);
const rec = (day: string, kind: 'm' | 'e'): SessionRecord => ({ day, kind, done: 32, total: 32, essentialDone: 15, taps: 300, completedAt: Date.parse(`${day}T06:15:00`) });

describe('StatsScreen', () => {
  const sessions = [rec('2026-11-20', 'm'), rec('2026-11-21', 'm'), rec('2026-11-21', 'e'), rec('2026-11-22', 'm'), rec('2026-11-22', 'e')];

  it('fills each day like the shield: half for the morning, full for both', async () => {
    await renderWithApp(<StatsScreen />, { now: NOV23, stats: { sessions, extras: { '2026-11-22': 33 } } });
    // morning only: the gold bottom half; both: gold bottom and night top
    await waitFor(() => expect(screen.getByTestId('stat-day-2026-11-20-fill-morning')).toBeTruthy());
    expect(screen.queryByTestId('stat-day-2026-11-20-fill-evening')).toBeNull();
    expect(screen.getByTestId('stat-day-2026-11-20-fill-morning').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ backgroundColor: '#E9C35A' })]));
    expect(screen.getByTestId('stat-day-2026-11-21-fill-morning')).toBeTruthy();
    expect(screen.getByTestId('stat-day-2026-11-21-fill-evening').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ backgroundColor: '#1E2330' })]));
    expect(screen.queryByTestId('stat-day-2026-11-19-fill-morning')).toBeNull();
    expect(screen.getByTestId('stat-day-2026-11-21').props.accessibilityLabel).toBe('السبت، ٢١ نوفمبر، الصباح والمساء');
  });

  it('shows the average time from the first count to the last, per session', async () => {
    const timed = [
      { ...rec('2026-11-21', 'm'), startedAt: Date.parse('2026-11-21T06:05:00') }, // 10 min
      { ...rec('2026-11-22', 'm'), startedAt: Date.parse('2026-11-22T06:00:00') }, // 15 min
      rec('2026-11-22', 'e'), // saved before start times: not counted
    ];
    await renderWithApp(<StatsScreen />, { now: NOV23, stats: { sessions: timed, extras: {} } });
    await waitFor(() => expect(screen.getByTestId('tile-duration-m-value').props.children).toBe('١٢ د ٣٠ ث'));
    expect(screen.getByTestId('tile-duration-e-value').props.children).toBe('لم يكتمل بعد');
    expect(screen.getByTestId('tile-duration-m').props.accessibilityLabel).toBe('متوسط مدة أذكار الصباح، ١٢ د ٣٠ ث');
  });

  it('shows the streak, completion and totals', async () => {
    await renderWithApp(<StatsScreen />, { now: NOV23, stats: { sessions, extras: { '2026-11-22': 33 } } });
    await waitFor(() => expect(screen.getByTestId('streak-value').props.children).toBe('٣'));
    expect(screen.getByTestId('tile-full-value').props.children).toBe('٢');
    expect(screen.getByTestId('tile-morning-value').props.children).toBe('٣');
    expect(screen.getByTestId('tile-extras-value').props.children).toBe('٣٣');
    // today (23rd) has no record yet: 0% is a dash (the Arabic «٠» reads like a dot), spoken as "none yet"
    expect(screen.getByTestId('tile-today-value').props.children).toBe('—');
    expect(screen.getByTestId('tile-today').props.accessibilityLabel).toBe('إنجاز اليوم، لا شيء بعد');
    expect(screen.getByTestId('tile-full').props.accessibilityLabel).toBe('أيام كاملة، ٢');
    expect(screen.getByText('٦:١٥ ص')).toBeTruthy();
  });

  it('shows the misbaha count of the month beside the dhikr count', async () => {
    const misbaha = () => Promise.resolve({ daily: { '2026-11-01': 100, '2026-11-23': 33, '2026-10-31': 500 } });
    await renderWithApp(<StatsScreen misbaha={misbaha} />, { now: NOV23, stats: { sessions, extras: {} } });
    await waitFor(() => expect(screen.getByTestId('tile-misbaha-value').props.children).toBe('١٣٣'));
    expect(screen.getByTestId('tile-misbaha').props.accessibilityLabel).toBe('تسبيحات المسبحة، ١٣٣');
  });

  it('shows essentials days, last-month comparison, best weekday, most missed and the year', async () => {
    const mask = (undone: number[]) => Array.from({ length: 32 }, (_, i) => (undone.includes(i) ? '0' : '1')).join('');
    const oct = Array.from({ length: 31 }, (_, i) => rec(`2026-10-${String(i + 1).padStart(2, '0')}`, 'm'));
    const partial: SessionRecord = { day: '2026-11-23', kind: 'm', done: 30, total: 32, essentialDone: 15, taps: 90, completedAt: null, doneMask: mask([8, 31]) };
    const half: SessionRecord = { day: '2026-11-19', kind: 'e', done: 31, total: 32, essentialDone: 14, taps: 40, completedAt: null, doneMask: mask([8]) };
    await renderWithApp(<StatsScreen />, { now: NOV23, stats: { sessions: [...oct, ...sessions, partial, half], extras: {} } });
    await waitFor(() => expect(screen.getByTestId('tile-essentials-value').props.children).toBe('٤'));
    // November: 5 of 46 sessions = 11%; October: 31 of 62 = 50%
    expect(screen.getByTestId('stat-compare-text').props.children).toBe('أقل من أكتوبر بـ٣٩ نقطة');
    expect(screen.getByTestId('stat-compare-delta').props.children).toBe('−٣٩');
    expect(screen.getByTestId('stat-weekday-text').props.children).toMatch(/^(السبت|الأحد|الاثنين|الثلاثاء|الأربعاء|الخميس|الجمعة)، /);
    expect(screen.getByTestId('stat-weekday-bars')).toBeTruthy();
    // Today's unfinished session is still open, so only the 19th counts: one session started, one miss.
    expect(screen.getByTestId('stat-missed-0')).toBeTruthy();
    expect(screen.queryByTestId('stat-missed-1')).toBeNull();
    expect(screen.getByText('فاتك ١ من ١')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('stat-missed-0'));
    expect(await screen.findByTestId('missed-day-0')).toHaveTextContent('الخميس، ١٩ نوفمبر', { exact: false });
    expect(screen.getByTestId('missed-day-0')).toHaveTextContent('أذكار المساء', { exact: false });
    expect(screen.queryByTestId('missed-day-1')).toBeNull();
    expect(screen.getByTestId('stat-year-map').props.accessibilityLabel).toBe('آخر سنة: ٢ يومًا كاملًا و٣٢ يومًا بجلسة واحدة');
  });

  it('says so when there is nothing to compare or miss yet, in English too', async () => {
    await renderWithApp(<StatsScreen />, { now: NOV23, settings: { ...DEFAULT_SETTINGS, language: 'en' } });
    await screen.findByTestId('stats-screen');
    expect(screen.getByTestId('stat-compare-text').props.children).toBe('No data for last month yet');
    expect(screen.getByTestId('stat-weekday-text').props.children).toBe('Shows after your first full shield');
    expect(screen.getByText('Nothing missed this month')).toBeTruthy();
    expect(screen.queryByTestId('stat-compare-delta')).toBeNull();
  });

  it('lays each month out in full weeks of seven', async () => {
    await renderWithApp(<StatsScreen />, { now: new Date(2027, 0, 10, 10) });
    await screen.findByTestId('stats-screen');
    for (let r = 0; screen.queryByTestId(`stats-week-${r}`); r += 1) {
      expect((screen.getByTestId(`stats-week-${r}`).props.children as unknown[]).length).toBe(7);
    }
    expect(screen.getByTestId('stats-week-0')).toBeTruthy();
  });

  it('shows today as half done once the morning azkar are finished', async () => {
    await renderWithApp(<StatsScreen />, { now: NOV23, stats: { sessions: [...sessions, rec('2026-11-23', 'm')], extras: {} } });
    await waitFor(() => expect(screen.getByTestId('tile-today-value').props.children).toBe('٥٠٪'));
    expect(screen.getByText('إنجاز اليوم')).toBeTruthy();
  });

  it('draws the evening in moon silver in dark mode', async () => {
    await renderWithApp(<StatsScreen />, { now: NOV23, settings: { ...DEFAULT_SETTINGS, appearance: 'dark' }, stats: { sessions, extras: {} } });
    await waitFor(() => expect(screen.getByTestId('stat-day-2026-11-21-fill-evening')).toBeTruthy());
    expect(screen.getByTestId('stat-day-2026-11-21-fill-evening').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ backgroundColor: '#C9D2E3' })]));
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

describe('stats day cell legibility', () => {
  const sessions = [rec('2026-11-20', 'm'), rec('2026-11-21', 'm'), rec('2026-11-21', 'e'), rec('2026-11-22', 'e')];
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const fills = ['none', 'morning', 'evening', 'full'] as const;

  it('keeps every day number at WCAG AA contrast on both halves, in every theme and mode', () => {
    for (const theme of THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const c = tokensFor(theme.id, mode);
        for (const fill of fills) {
          for (const today of [false, true]) {
            const look = dayLook(fill, { today, future: false }, c);
            expect(contrast(look.top, look.topBg)).toBeGreaterThanOrEqual(4.5);
            expect(contrast(look.bottom, look.bottomBg)).toBeGreaterThanOrEqual(4.5);
          }
        }
        // the missed-day outline meets the 3:1 non-text minimum
        expect(contrast(dayLook('none', { today: false, future: false }, c).outline as string, c.card)).toBeGreaterThanOrEqual(3);
        // future days are inactive: faded, but still readable (3:1)
        const future = dayLook('none', { today: false, future: true }, c);
        expect(contrast(future.top, c.card)).toBeGreaterThanOrEqual(3);
        expect(contrast(future.top, c.card)).toBeLessThan(contrast(c.ink, c.card));
      }
    }
  });

  it('writes the number white on the night half and dark on the gold half', () => {
    const light = tokensFor('emerald', 'light');
    expect(dayLook('evening', { today: true, future: false }, light)).toMatchObject({ top: '#FFFFFF', topBg: '#1E2330', bottom: light.ink, bottomBg: light.card });
    expect(dayLook('full', { today: false, future: false }, light)).toMatchObject({ top: '#FFFFFF', bottom: '#2E2106', outline: null });
    expect(dayLook('morning', { today: false, future: false }, light)).toMatchObject({ top: light.ink, bottom: '#2E2106' });
    const dark = tokensFor('emerald', 'dark');
    expect(dayLook('evening', { today: false, future: false }, dark)).toMatchObject({ top: '#141B2B', topBg: '#C9D2E3', bottom: dark.ink });
  });

  it('tells missed, future and today apart', () => {
    const c = tokensFor('emerald', 'light');
    const missed = dayLook('none', { today: false, future: false }, c);
    const future = dayLook('none', { today: false, future: true }, c);
    const todayNone = dayLook('none', { today: true, future: false }, c);
    expect(missed.outline).not.toBeNull();
    expect(missed.outline).not.toBe(c.line);
    expect(future.outline).toBeNull();
    expect(future.top).not.toBe(missed.top);
    expect(todayNone.outline).toBeNull();
  });

  it('renders the split number with a colour per half on the screen', async () => {
    await renderWithApp(<StatsScreen />, { now: NOV23, stats: { sessions: [...sessions, rec('2026-11-23', 'e')], extras: {} } });
    // today, evening done: white digits over the night half
    await waitFor(() => expect(screen.getByTestId('stat-day-2026-11-23-num-top')).toBeTruthy());
    expect(screen.getByTestId('stat-day-2026-11-23-num-top').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ color: '#FFFFFF' })]));
    expect(screen.getByTestId('stat-day-2026-11-23').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ borderColor: '#0B6E4F' })]));
    // full day: white top, gold ink bottom
    expect(screen.getByTestId('stat-day-2026-11-21-num-top').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ color: '#FFFFFF' })]));
    expect(screen.getByTestId('stat-day-2026-11-21-num-bottom').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ color: '#2E2106' })]));
    // missed day: one number, outlined cup; future day: one faded number, no outline
    expect(screen.getByTestId('stat-day-2026-11-19-num')).toBeTruthy();
    expect(screen.getByTestId('stat-day-2026-11-19-fill-outline')).toBeTruthy();
    expect(screen.getByTestId('stat-day-2026-11-25-num')).toBeTruthy();
    expect(screen.queryByTestId('stat-day-2026-11-25-fill-outline')).toBeNull();
    expect(screen.queryByTestId('stat-day-2026-11-21-fill-outline')).toBeNull();
  });

  it('shows zero as a dash everywhere, and hides the comparison badge when nothing changed', async () => {
    expect(statValue(0, String)).toBe('—');
    expect(statValue(7, String)).toBe('7');
    await renderWithApp(<StatsScreen />, { now: NOV23 });
    await screen.findByTestId('stats-screen');
    for (const id of ['streak-value', 'tile-today-value', 'tile-full-value', 'tile-taps-value', 'tile-essentials-value']) {
      expect(screen.getByTestId(id).props.children).toBe('—');
    }
    expect(screen.getByTestId('streak-best').props.children).toBe('ابدأ سلسلتك اليوم');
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

  it('opens a tooltip with the tapped day\'s occasions, and closes it again', async () => {
    await renderWithApp(<CalendarScreen />, { now: NOV23 });
    const grid = await screen.findByTestId('cal-grid');
    await act(async () => grid.props.onLayout({ nativeEvent: { layout: { width: 350, height: 330 } } }));
    expect(screen.queryByTestId('cal-tooltip')).toBeNull();
    await fireEvent.press(screen.getByTestId('cal-day-2026-11-26'));
    expect(screen.getByTestId('cal-tooltip')).toBeTruthy();
    expect(screen.getByText('الخميس، ١٦ جمادى الآخرة ١٤٤٨ هـ')).toBeTruthy();
    expect(screen.getByText('صيام يوم الخميس')).toBeTruthy();
    // another day moves it; the same day again closes it
    await fireEvent.press(screen.getByTestId('cal-day-2026-11-23'));
    expect(screen.getByText('الاثنين، ١٣ جمادى الآخرة ١٤٤٨ هـ')).toBeTruthy();
    expect(screen.queryByText('الخميس، ١٦ جمادى الآخرة ١٤٤٨ هـ')).toBeNull();
    await fireEvent.press(screen.getByTestId('cal-day-2026-11-23'));
    expect(screen.queryByTestId('cal-tooltip')).toBeNull();
    // tapping the bubble also closes it
    await fireEvent.press(screen.getByTestId('cal-day-2026-11-27'));
    expect(screen.getByText('لا مناسبات في هذا اليوم')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cal-tooltip'));
    expect(screen.queryByTestId('cal-tooltip')).toBeNull();
    expect(screen.getByTestId('cal-upcoming')).toBeTruthy();
    expect(screen.getAllByText('أول رمضان').length).toBeGreaterThan(0);
  });

  it('leads the tooltip with whichever calendar leads the grid, even while it is open', async () => {
    await renderWithApp(<CalendarScreen />, { now: NOV23 });
    const grid = await screen.findByTestId('cal-grid');
    await act(async () => grid.props.onLayout({ nativeEvent: { layout: { width: 350, height: 330 } } }));
    await fireEvent.press(screen.getByTestId('cal-day-2026-11-28'));
    expect(screen.getByTestId('cal-tooltip-title').props.children).toBe('السبت، ١٨ جمادى الآخرة ١٤٤٨ هـ');
    expect(screen.getByTestId('cal-tooltip-sub').props.children).toBe('٢٨ نوفمبر ٢٠٢٦ م');
    await fireEvent.press(screen.getByTestId('calendar-lead-greg'));
    expect(screen.getByTestId('cal-tooltip-title').props.children).toBe('السبت، ٢٨ نوفمبر ٢٠٢٦ م');
    expect(screen.getByTestId('cal-tooltip-sub').props.children).toBe('١٨ جمادى الآخرة ١٤٤٨ هـ');
    const arrow = screen.getByTestId('cal-tooltip-arrow');
    expect(arrow.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ start: expect.any(Number) })]));
  });

  it('lays January 2027 out with Friday in every week and no empty first row', async () => {
    await renderWithApp(<CalendarScreen />, { now: new Date(2027, 0, 10, 10) });
    await fireEvent.press(await screen.findByTestId('calendar-lead-greg'));
    const first = screen.getByTestId('cal-week-0');
    const kids = first.props.children as { key: string }[];
    expect(kids).toHaveLength(7);
    // 1 Jan 2027 is a Friday: the last (7th) cell of the first week
    expect(kids[6].key).toBe('2027-01-01');
    for (let r = 0; screen.queryByTestId(`cal-week-${r}`); r += 1) {
      expect((screen.getByTestId(`cal-week-${r}`).props.children as unknown[]).length).toBe(7);
    }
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

describe('calendar layout helpers', () => {
  it('splits a month into full Saturday-first weeks', () => {
    const jan = Array.from({ length: 31 }, (_, i) => new Date(2027, 0, i + 1, 12));
    const rows = weekRows(jan);
    expect(rows).toHaveLength(6);
    expect(rows.every((w) => w.length === 7)).toBe(true);
    expect(rows[0].slice(0, 6).every((d) => d === null)).toBe(true);
    expect(rows[0][6]?.getDate()).toBe(1);
    expect(rows[5][0]?.getDate()).toBe(30);
  });

  it('points the tooltip at the tapped column from the start edge, above for the last rows', () => {
    // x runs from the start edge (Saturday's side) in both languages
    expect(tooltipAnchor(0, 0, 5, 350)).toEqual({ x: 25, y: 66, placement: 'below' });
    expect(tooltipAnchor(4, 6, 5, 350)).toEqual({ x: 325, y: 264, placement: 'above' });
    expect(tooltipAnchor(3, 3, 5, 350).placement).toBe('above');
  });

  it('keeps the bubble inside its container', () => {
    expect(clampBubble(10, 250, 350)).toBe(4);
    expect(clampBubble(340, 250, 350)).toBe(96);
    expect(clampBubble(175, 250, 350)).toBe(50);
    expect(clampBubble(175, 400, 300)).toBe(4);
  });
});

describe('calendar and moon sighting', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { setHijriMonthStarts } = require('../../src/domain/hijri');
  afterEach(() => setHijriMonthStarts({}));

  it('says when the month on screen follows an announced sighting', async () => {
    setHijriMonthStarts({ '1448-09': '2027-02-07' });
    await renderWithApp(<CalendarScreen />, { now: new Date(2027, 1, 10, 10) });
    expect((await screen.findByTestId('calendar-note')).props.children).toBe('بداية هذا الشهر حسب رؤية الهلال المعلنة.');
  });

  it('otherwise explains that starts update automatically', async () => {
    await renderWithApp(<CalendarScreen />, { now: NOV23 });
    expect((await screen.findByTestId('calendar-note')).props.children).toMatch(/تلقائيًا/);
  });
});

describe('Qibla level and map', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { levelBubble, LEVEL_OK } = require('../../src/domain/qibla');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { fitFrame, project, greatCircle, KAABA_POINT } = require('../../src/domain/qiblaMap');

  const fakeTilt = () => {
    let cb: ((r: { x: number; y: number }) => void) | null = null;
    const stop = jest.fn();
    return { emit: (x: number, y: number) => cb?.({ x, y }), stop, source: { watch: (f: (r: { x: number; y: number }) => void) => ((cb = f), stop) } };
  };

  it('floats the bubble to the raised side, inside its ring, and calls a flat phone level', () => {
    const flat = levelBubble(0, 0, 20);
    expect([Math.abs(flat.dx), Math.abs(flat.dy), flat.level]).toEqual([0, 0, true]);
    const right = levelBubble(0.13, 0, 20);
    expect(right.dx).toBeCloseTo(10);
    expect(right.level).toBe(false);
    const far = levelBubble(0.9, 0.9, 20);
    expect(Math.hypot(far.dx, far.dy)).toBeCloseTo(20);
    expect(levelBubble(LEVEL_OK * 0.9, 0, 20).level).toBe(true);
  });

  it('shows the level over the dial and turns it green when flat; stops the sensor on leave', async () => {
    const tilt = fakeTilt();
    const { unmount } = await renderWithApp(<QiblaScreen heading={fakeHeading().source} tilt={tilt.source} onRequestLocation={jest.fn()} />);
    await act(async () => tilt.emit(0.2, 0.1));
    expect(screen.getByTestId('qibla-level').props.accessibilityLabel).toBe('أمِل الجوال حتى تتوسط الفقاعة');
    await act(async () => tilt.emit(0.01, 0));
    expect(screen.getByTestId('qibla-level').props.accessibilityLabel).toBe('الجوال مستوٍ');
    await act(async () => {
      await unmount();
    });
    expect(tilt.stop).toHaveBeenCalled();
  });

  it('fits you and Makkah on the map, and follows the shortest path', () => {
    const riyadh = { latitude: 24.7136, longitude: 46.6753 };
    const f = fitFrame(riyadh, KAABA_POINT, 360, 420);
    for (const p of [riyadh, KAABA_POINT]) {
      const q = project(f, p);
      expect(q.x).toBeGreaterThan(360 * 0.25);
      expect(q.x).toBeLessThan(360 * 0.75);
    }
    expect(project(f, KAABA_POINT).x).toBeLessThan(project(f, riyadh).x); // Makkah is west
    const path = greatCircle({ latitude: 37.39, longitude: -5.98 }, KAABA_POINT, 10);
    expect(path[0].latitude).toBeCloseTo(37.39);
    expect(path[10].longitude).toBeCloseTo(KAABA_POINT.longitude);
    // From Seville the great circle bows north of the straight line between them.
    expect(path[5].latitude).toBeGreaterThan((37.39 + KAABA_POINT.latitude) / 2);
  });

  it('turns the map cone with the phone and never re-renders the map on a heading update', async () => {
    const h = fakeHeading();
    await renderWithApp(<QiblaScreen heading={h.source} onRequestLocation={jest.fn()} />);
    await fireEvent.press(await screen.findByTestId('qibla-view-map'));
    await act(async () => screen.getByTestId('qibla-map').props.onLayout({ nativeEvent: { layout: { width: 360, height: 420 } } }));
    await h.send({ trueHeading: 10 });
    const before = screen.getByTestId('qibla-cone').props.style;
    await h.send({ trueHeading: 90 });
    await h.send({ trueHeading: 180 });
    // The same props object: React did not commit the cone again, so it keeps its native rotation.
    expect(screen.getByTestId('qibla-cone').props.style).toBe(before);
    await fireEvent.press(screen.getByTestId('qibla-view-compass'));
    expect(screen.getByTestId('qibla-heading').props.children).not.toBe('—'); // the readings arrived (smoothed)
  });

  it('starts the map cone at the heading read before the map opened, and the dial again on return', async () => {
    const h = fakeHeading();
    await renderWithApp(<QiblaScreen heading={h.source} onRequestLocation={jest.fn()} />);
    await screen.findByTestId('qibla-dial');
    await h.send({ trueHeading: 90 });
    await fireEvent.press(screen.getByTestId('qibla-view-map'));
    await act(async () => screen.getByTestId('qibla-map').props.onLayout({ nativeEvent: { layout: { width: 360, height: 420 } } }));
    const rotate = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style).transform[0].rotate;
    expect(rotate('qibla-cone')).toBe('90deg');
    await fireEvent.press(screen.getByTestId('qibla-view-compass'));
    expect(rotate('qibla-dial')).toBe('-90deg');
  });

  it('switches to the map: you, Makkah, the route and the heading cone', async () => {
    await renderWithApp(<QiblaScreen heading={fakeHeading().source} onRequestLocation={jest.fn()} />);
    await fireEvent.press(await screen.findByTestId('qibla-view-map'));
    const map = screen.getByTestId('qibla-map');
    await act(async () => map.props.onLayout({ nativeEvent: { layout: { width: 360, height: 420 } } }));
    expect(screen.getByTestId('qibla-you')).toBeTruthy();
    expect(screen.getByTestId('qibla-makkah')).toBeTruthy();
    expect(screen.getByTestId('qibla-cone')).toBeTruthy();
    expect(map.props.accessibilityLabel).toMatch(/^خريطة: المسافة إلى مكة/);
    expect(screen.getByTestId('qibla-map-footer').props.children).toMatch(/٢٤٤° من الشمال الحقيقي$/);
    // Place names are native Text (SVG text breaks Arabic letter joining on Android).
    expect(screen.getByTestId('qibla-makkah-label')).toHaveTextContent('مكة المكرمة');
    expect(screen.getByTestId('qibla-you-label')).toHaveTextContent('أنت هنا');
    await fireEvent.press(screen.getByTestId('qibla-view-compass'));
    expect(screen.getByTestId('qibla-dial')).toBeTruthy();
  });
});
