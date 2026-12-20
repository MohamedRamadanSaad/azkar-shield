import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { AZKAR } from '../../src/data/azkar';
import { zikrTitle } from '../../src/i18n/zikr';
import { QADA_CLOSE_MS } from '../../src/ui/components/QadaSheet';
import { DEFAULT_SETTINGS, DEFAULT_THEME_ID } from '../../src/domain/settings';
import type { SessionRecord } from '../../src/domain/stats';
import type { HeadingReading, HeadingSource } from '../../src/services/heading';
import { AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import { CalendarScreen, columnMarksOf, hm, shiftFromToday, weekOf, weekRows } from '../../src/ui/screens/CalendarScreen';
import { clampBubble } from '../../src/ui/components/Tooltip';
import { QiblaScreen } from '../../src/ui/screens/QiblaScreen';
import { dayLook, statValue, StatsScreen } from '../../src/ui/screens/StatsScreen';
import { HIJRI_YEAR, tokensFor } from '../../src/ui/theme';
import { THEMES } from '../../src/ui/themes';
import { renderWithApp } from '../helpers';
import { fmt } from '../../src/i18n/format';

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

  it('resets the averages after asking, keeping the other stats', async () => {
    const { Alert } = jest.requireActual('react-native');
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((...args: unknown[]) => {
      const buttons = args[2] as { style?: string; onPress?: () => void }[];
      buttons.find((b) => b.style === 'destructive')?.onPress?.();
    });
    const timed = [{ ...rec('2026-11-22', 'm'), startedAt: Date.parse('2026-11-22T06:00:00') }];
    await renderWithApp(<StatsScreen />, { now: NOV23, stats: { sessions: timed, extras: {} } });
    await waitFor(() => expect(screen.getByTestId('tile-duration-m-value').props.children).toBe('١٥ د'));
    await fireEvent.press(screen.getByTestId('reset-averages'));
    expect(alert).toHaveBeenCalledWith('إعادة ضبط المتوسطات؟', expect.any(String), expect.any(Array));
    await waitFor(() => expect(screen.getByTestId('tile-duration-m-value').props.children).toBe('لم يكتمل بعد'));
    expect(screen.getByTestId('tile-morning-value').props.children).toBe('١');
    alert.mockRestore();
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

  it('counts missed azkar from a chosen day and session, a page at a time', async () => {
    await renderWithApp(<StatsScreen />, { now: NOV23, stats: { sessions: [], extras: {} } });
    expect(await screen.findByTestId('missed-since')).toHaveTextContent('اختر يوم بداية حساب الفائت');
    await fireEvent.press(screen.getByTestId('missed-since'));
    await fireEvent.press(screen.getByTestId('since-week'));
    expect(screen.getByTestId('since-day')).toHaveTextContent('الاثنين، ١٦ نوفمبر');
    await fireEvent.press(screen.getByTestId('since-next'));
    expect(screen.getByTestId('since-day')).toHaveTextContent('الثلاثاء، ١٧ نوفمبر');
    await fireEvent.press(screen.getByTestId('since-kind-e'));
    await fireEvent.press(screen.getByTestId('since-save'));
    // Nothing was opened since then: every dhikr is missed in every session, shown four per page.
    expect(await screen.findByTestId('missed-since')).toHaveTextContent('من الثلاثاء، ١٧ نوفمبر، المساء');
    expect(screen.getByTestId('missed-page')).toHaveTextContent('١ من ٨');
    expect(screen.getByTestId('stat-missed-0')).toBeTruthy();
    expect(screen.queryByTestId('stat-missed-4')).toBeNull();
    await fireEvent.press(screen.getByTestId('missed-next'));
    expect(screen.getByTestId('missed-page')).toHaveTextContent('٢ من ٨');
    expect(screen.getByTestId('stat-missed-4')).toBeTruthy();
    // Back to this month's started sessions.
    await fireEvent.press(screen.getByTestId('missed-since'));
    await fireEvent.press(screen.getByTestId('since-clear'));
    expect(await screen.findByTestId('missed-since')).toHaveTextContent('اختر يوم بداية حساب الفائت');
  });

  it('fills the day in the month when the morning was finished in «مستعجل؟» (Safiya, 20 Dec)', async () => {
    // Only the starred azkar said, each to its count: the short list finished, the whole list not.
    const mask = AZKAR.map((z) => (z.essential || z.kind === 'opening' ? '1' : '0')).join('');
    const urgent: SessionRecord = { day: '2026-11-23', kind: 'm', done: 13, total: 32, essentialDone: 13, taps: 60, completedAt: null, doneMask: mask };
    await renderWithApp(<StatsScreen />, { now: NOV23, stats: { sessions: [urgent], extras: {} } });
    await waitFor(() => expect(screen.getByTestId('stat-day-2026-11-23-fill-morning')).toBeTruthy());
    expect(screen.queryByTestId('stat-day-2026-11-23-fill-evening')).toBeNull();
  });

  it('makes up a missed dhikr from the stats: the count left, then it leaves the list', async () => {
    const mask = (undone: number[]) => Array.from({ length: 32 }, (_, i) => (undone.includes(i) ? '0' : '1')).join('');
    // The 19th evening: dhikr 9 (said four times) was said once.
    const counts = AZKAR.map((z, i) => (i === 9 ? 1 : z.repeat)).join(',');
    const half: SessionRecord = { day: '2026-11-19', kind: 'e', done: 31, total: 32, essentialDone: 15, taps: 40, completedAt: null, doneMask: mask([9]), counts };
    const { services } = await renderWithApp(<StatsScreen />, { now: NOV23, stats: { sessions: [...sessions, half], extras: {} } });
    await waitFor(() => expect(screen.getByTestId('stat-missed-0')).toBeTruthy());
    expect(screen.getByTestId('stat-debt')).toHaveTextContent('كُتِبَ لَهُ كَأَنَّمَا قَرَأَهُ مِنَ اللَّيْلِ', { exact: false });
    await fireEvent.press(screen.getByTestId('stat-missed-0'));
    const left = AZKAR[9].repeat - 1;
    await fireEvent.press(await screen.findByTestId('missed-day-0'));
    expect(await screen.findByTestId('qada-sheet')).toBeTruthy();
    expect(screen.getByTestId('qada-zikr-title').props.children).toBe(zikrTitle(9, 'e', 'ar'));
    for (let i = 0; i < left; i++) await fireEvent.press(screen.getByTestId('qada-counter'));
    expect(screen.getByTestId('qada-done')).toBeTruthy();
    await waitFor(() => expect(services.stats.snapshot().makeups).toEqual([{ day: '2026-11-19', kind: 'e', index: 9 }]));
    await act(() => jest.advanceTimersByTime(QADA_CLOSE_MS));
    await waitFor(() => expect(screen.queryByTestId('stat-missed-0')).toBeNull());
  });

  it('shows essentials days, last-month comparison, best weekday, most missed and the year', async () => {
    const mask = (undone: number[]) => Array.from({ length: 32 }, (_, i) => (undone.includes(i) ? '0' : '1')).join('');
    const oct = Array.from({ length: 31 }, (_, i) => rec(`2026-10-${String(i + 1).padStart(2, '0')}`, 'm'));
    const partial: SessionRecord = { day: '2026-11-23', kind: 'm', done: 30, total: 32, essentialDone: 15, taps: 90, completedAt: null, doneMask: mask([8, 31]) };
    const half: SessionRecord = { day: '2026-11-19', kind: 'e', done: 31, total: 32, essentialDone: 14, taps: 40, completedAt: null, doneMask: mask([8]) };
    await renderWithApp(<StatsScreen />, { now: NOV23, stats: { sessions: [...oct, ...sessions, partial, half], extras: {} } });
    await waitFor(() => expect(screen.getByTestId('tile-essentials-value').props.children).toBe('٤'));
    // November: 6 of 46 sessions = 13% (the 23rd's morning finished its essentials, so it counts as read,
    // 20 Dec); October: 31 of 62 = 50%
    expect(screen.getByTestId('stat-compare-text').props.children).toBe('أقل من أكتوبر بـ٣٧ نقطة');
    expect(screen.getByTestId('stat-compare-delta').props.children).toBe('−٣٧');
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
    expect(screen.getByTestId('stat-year-map').props.accessibilityLabel).toBe('آخر سنة: ٢ يومًا كاملًا و٣٣ يومًا بجلسة واحدة');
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
    const light = tokensFor(DEFAULT_THEME_ID, 'light');
    expect(dayLook('evening', { today: true, future: false }, light)).toMatchObject({ top: '#FFFFFF', topBg: '#1E2330', bottom: light.ink, bottomBg: light.card });
    expect(dayLook('full', { today: false, future: false }, light)).toMatchObject({ top: '#FFFFFF', bottom: '#2E2106', outline: null });
    expect(dayLook('morning', { today: false, future: false }, light)).toMatchObject({ top: light.ink, bottom: '#2E2106' });
    const dark = tokensFor(DEFAULT_THEME_ID, 'dark');
    expect(dayLook('evening', { today: false, future: false }, dark)).toMatchObject({ top: '#141B2B', topBg: '#C9D2E3', bottom: dark.ink });
  });

  it('tells missed, future and today apart', () => {
    const c = tokensFor(DEFAULT_THEME_ID, 'light');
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
    expect(screen.getByTestId('stat-day-2026-11-23').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ borderColor: tokensFor(DEFAULT_THEME_ID, 'light').accent })]));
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
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" />, { now: NOV23 });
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

const textOf = (id: string) => {
  const flat = (n: unknown): string => (typeof n === 'string' ? n : Array.isArray(n) ? n.map(flat).join('') : n && typeof n === 'object' && 'props' in n ? flat((n as { props: { children: unknown } }).props.children) : '');
  return flat(screen.getByTestId(id).props.children);
};

describe('CalendarScreen', () => {
  it('leads with the Hijri month and shows both dates with «هـ» and «م»', async () => {
    await renderWithApp(<CalendarScreen />, { now: NOV23 });
    await screen.findByTestId('cal-title');
    expect(textOf('cal-title')).toBe('جمادى الآخرة ١٤٤٨ هـ');
    // The Hijri year stands out in green, whatever the theme (the navy accent is nearly the ink).
    const year = screen.getAllByTestId('hijri-year')[0];
    expect(year.props.children).toBe('١٤٤٨ هـ');
    expect(year.props.style.color).toBe(HIJRI_YEAR.light);
    expect(tokensFor(DEFAULT_THEME_ID, 'light').hijriYear).toBe(HIJRI_YEAR.light);
    expect(HIJRI_YEAR.light).not.toBe(tokensFor(DEFAULT_THEME_ID, 'light').ink);
    expect(textOf('cal-subtitle')).toBe('نوفمبر – ديسمبر ٢٠٢٦ م');
    const day = screen.getByTestId('cal-day-2026-11-23');
    expect(day.props.accessibilityLabel).toContain('الاثنين ١٣ جمادى الآخرة ١٤٤٨ هـ، ٢٣ نوفمبر ٢٠٢٦ م');
    expect(day.props.accessibilityLabel).toContain('صيام أيام البيض (اليوم الأول)');
    expect(screen.getByTestId('cal-dot-2026-11-23-white')).toBeTruthy();
    expect(screen.getByTestId('cal-dot-2026-11-23-fast')).toBeTruthy();
    expect(screen.getAllByText('هـ').length).toBeGreaterThan(28);
    expect(screen.getAllByText('م').length).toBeGreaterThan(28);
  });

  it('folds the month into the tapped day\'s week, with its occasions and prayer times, and unfolds it', async () => {
    await renderWithApp(<CalendarScreen />, { now: NOV23 });
    await screen.findByTestId('cal-grid');
    expect(screen.queryByTestId('cal-day-panel')).toBeNull();
    expect(screen.getByTestId('cal-week-0')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cal-day-2026-11-26'));
    // Only that week stays, Saturday 21 to Friday 27 November.
    expect(screen.queryByTestId('cal-week-0')).toBeNull();
    const week = screen.getByTestId('cal-week-focus').props.children as { key: string }[];
    expect(week.map((k) => k.key)).toEqual(['2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27']);
    expect(textOf('cal-day-title')).toBe('الخميس، ١٦ جمادى الآخرة ١٤٤٨ هـ');
    expect(screen.getByText('صيام يوم الخميس')).toBeTruthy();
    for (const id of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) expect(screen.getByTestId(`cal-time-${id}`)).toBeTruthy();
    expect(screen.queryByTestId('cal-upcoming')).toBeNull();
    // Another day of the week: the panel follows.
    await fireEvent.press(screen.getByTestId('cal-day-2026-11-27'));
    expect(textOf('cal-day-title')).toBe('الجمعة، ١٧ جمادى الآخرة ١٤٤٨ هـ');
    expect(screen.getAllByText('قراءة سورة الكهف').length).toBeGreaterThan(0);
    // The arrows move by a week while folded.
    await fireEvent.press(screen.getByTestId('cal-next'));
    expect(textOf('cal-day-title')).toBe('الجمعة، ٢٤ جمادى الآخرة ١٤٤٨ هـ');
    await fireEvent.press(screen.getByTestId('cal-prev'));
    // Unfold: the whole month and its list again.
    await fireEvent.press(screen.getByTestId('cal-unfold'));
    expect(screen.queryByTestId('cal-day-panel')).toBeNull();
    expect(screen.getByTestId('cal-week-0')).toBeTruthy();
    expect(screen.getByTestId('cal-upcoming')).toBeTruthy();
    // Friday: its column is tinted, with a green dot for Surat al-Kahf (Mohamed, 12 Dec)
    expect(StyleSheet.flatten(screen.getByTestId('cal-dot-2026-11-27-sunnah').props.style).backgroundColor).toBe('#16A34A');
    expect(StyleSheet.flatten(screen.getByTestId('cal-friday-2026-11-27').props.style).backgroundColor).toBe('rgba(100,116,139,0.12)');
    expect(screen.queryByTestId('cal-friday-2026-11-26')).toBeNull();
    expect(screen.getByText('سورة الكهف')).toBeTruthy();
    expect(screen.getAllByText('أول رمضان').length).toBeGreaterThan(0);
  });

  it('shows how much earlier or later each time falls than today, on any day but today', async () => {
    await renderWithApp(<CalendarScreen />, { now: NOV23 });
    await fireEvent.press(await screen.findByTestId('cal-day-2026-11-23'));
    // Today itself: no comparison.
    expect(screen.queryByTestId('cal-shift-fajr')).toBeNull();
    expect(screen.queryByTestId('cal-shift-note')).toBeNull();
    // A month on, in December: Fajr comes later and Maghrib too (Riyadh's winter).
    await fireEvent.press(screen.getByTestId('cal-next'));
    await fireEvent.press(screen.getByTestId('cal-next'));
    await fireEvent.press(screen.getByTestId('cal-next'));
    await fireEvent.press(screen.getByTestId('cal-next'));
    expect(screen.getByTestId('cal-shift-note')).toBeTruthy();
    const text = (id: string) => String((screen.getByTestId(`cal-shift-${id}`).props.children as { props: { children: string } }).props.children);
    expect(text('fajr')).toMatch(/^متأخّر [٠-٩]+ د$/);
    for (const id of ['sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) expect(text(id)).toMatch(/^(متقدّم|متأخّر) [٠-٩]+ (س|د)|^كاليوم$/);
  });

  it('measures the shift from today in whole minutes, by time of day', () => {
    expect(shiftFromToday(new Date(2026, 11, 20, 5, 10), new Date(2026, 10, 23, 4, 55))).toBe(15);
    expect(shiftFromToday(new Date(2027, 5, 1, 3, 40), new Date(2026, 11, 14, 5, 2))).toBe(-82);
    expect(shiftFromToday(new Date(2026, 11, 20, 12, 0), new Date(2026, 11, 14, 12, 0))).toBe(0);
  });

  it('marks the next prayer of today in the folded day, and follows the leading calendar', async () => {
    await renderWithApp(<CalendarScreen />, { now: NOV23 });
    await fireEvent.press(await screen.findByTestId('cal-day-2026-11-23'));
    expect(textOf('cal-day-sub')).toBe('٢٣ نوفمبر ٢٠٢٦ م');
    // NOV23 is in the morning: Dhuhr is next.
    expect(StyleSheet.flatten(screen.getByTestId('cal-time-dhuhr').props.style).backgroundColor).toBe(tokensFor(DEFAULT_THEME_ID, 'light').accentSoft);
    await fireEvent.press(screen.getByTestId('calendar-lead-greg'));
    expect(textOf('cal-day-title')).toBe('الاثنين، ٢٣ نوفمبر ٢٠٢٦ م');
    expect(textOf('cal-day-sub')).toBe('١٣ جمادى الآخرة ١٤٤٨ هـ');
  });

  it('shows the month as a prayer timetable in «عرض المواقيت», today highlighted', async () => {
    await renderWithApp(<CalendarScreen />, { now: NOV23 });
    await fireEvent.press(await screen.findByTestId('calendar-view-times'));
    expect(screen.queryByTestId('cal-grid')).toBeNull();
    expect(screen.getByTestId('cal-times-head')).toBeTruthy();
    // Jumada al-Akhirah 1448: every day of the month has a row.
    const rows = screen.getAllByTestId(/^cal-times-row-/);
    expect(rows.length).toBeGreaterThanOrEqual(29);
    const today = screen.getByTestId('cal-times-row-2026-11-23');
    // Design أ: light green with a green bar on its side, and «اليوم» beside the number.
    const green = tokensFor(DEFAULT_THEME_ID, 'light').hijriYear;
    expect(StyleSheet.flatten(today.props.style)).toMatchObject({ backgroundColor: `${green}22`, borderColor: green, borderStartWidth: 4 });
    expect(screen.getByTestId('cal-times-today').props.children).toBe('اليوم');
    // Under the hijri number, the Gregorian date: 3 Jumada al-Akhirah is 23 November.
    expect(screen.getByTestId('cal-times-other-2026-11-23').props.children).toBe('٢٣ نوفمبر');
    // ص/م once in the header for columns that share it; Fajr is always ص, Asr always م.
    expect(screen.getByTestId('cal-times-mark-fajr').props.children).toBe('ص');
    expect(screen.getByTestId('cal-times-mark-asr').props.children).toBe('م');
    await fireEvent.press(screen.getByTestId('cal-next'));
    expect(textOf('cal-title')).toBe('رجب ١٤٤٨ هـ');
    expect(screen.queryByTestId('cal-times-row-2026-11-23')).toBeNull();
    await fireEvent.press(screen.getByTestId('calendar-view-month'));
    expect(screen.getByTestId('cal-grid')).toBeTruthy();
  });

  it('pins the timetable header at the top once it scrolls away, and lets go after the table', async () => {
    await renderWithApp(<CalendarScreen />, { now: NOV23 });
    await fireEvent.press(await screen.findByTestId('calendar-view-times'));
    await fireEvent(screen.getByTestId('cal-times'), 'layout', { nativeEvent: { layout: { x: 12, y: 80, width: 300, height: 1500 } } });
    await fireEvent(screen.getByTestId('cal-times-head'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 40 } } });
    const scroll = (y: number) => fireEvent.scroll(screen.getByTestId('calendar-screen'), { nativeEvent: { contentOffset: { x: 0, y } } });
    await scroll(10);
    expect(screen.queryByTestId('cal-times-head-sticky')).toBeNull();
    await scroll(400);
    expect(screen.getByTestId('cal-times-head-sticky')).toBeTruthy();
    await scroll(1600);
    expect(screen.queryByTestId('cal-times-head-sticky')).toBeNull();
  });

  it('puts ص/م in the header only for columns that keep it all month', () => {
    const at = (h: number) => new Date(2027, 2, 1, h, 5);
    const day = (dhuhr: number) => ({ fajr: at(5), sunrise: at(6), dhuhr: at(dhuhr), asr: at(15), maghrib: at(18), isha: at(19) });
    const marks = columnMarksOf([day(11), day(12)], fmt('ar').clock);
    expect(marks.fajr).toBe('ص');
    expect(marks.dhuhr).toBe('');
    expect(marks.isha).toBe('م');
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
    expect(textOf('cal-title')).toBe('رجب ١٤٤٨ هـ');
    expect(screen.getByTestId('cal-today')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cal-today'));
    expect(textOf('cal-title')).toBe('جمادى الآخرة ١٤٤٨ هـ');
  });

  it('can lead with the Gregorian month, and works in English', async () => {
    await renderWithApp(<CalendarScreen />, { now: NOV23, settings: { ...DEFAULT_SETTINGS, language: 'en' } });
    await fireEvent.press(await screen.findByTestId('calendar-lead-greg'));
    expect(textOf('cal-title')).toBe('November 2026 AD');
    expect(textOf('cal-subtitle')).toBe('Jumada al-Ula – Jumada al-Akhirah 1448 AH');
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

  it('folds into the Saturday-first week of a day, and writes the timetable on a 12-hour clock with ص/م', () => {
    const w = weekOf(new Date(2026, 11, 13, 9));
    expect(w.map((d) => d.getDate())).toEqual([12, 13, 14, 15, 16, 17, 18]);
    expect(weekOf(new Date(2027, 0, 1, 9))[0].getDate()).toBe(26);
    const ar = fmt('ar');
    expect(hm(new Date(2026, 11, 13, 5, 6), ar.clock)).toEqual({ time: '٥:٠٦', mark: 'ص' });
    expect(hm(new Date(2026, 11, 13, 18, 36), ar.clock)).toEqual({ time: '٦:٣٦', mark: 'م' });
    expect(hm(new Date(2026, 11, 13, 0, 5), fmt('en').clock)).toEqual({ time: '12:05', mark: 'AM' });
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

describe('Qibla level and dial', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { levelBubble, LEVEL_OK } = require('../../src/domain/qibla');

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

  it('shows the compass only, and turns the dial against the phone', async () => {
    const h = fakeHeading();
    await renderWithApp(<QiblaScreen heading={h.source} onRequestLocation={jest.fn()} />);
    await screen.findByTestId('qibla-dial');
    expect(screen.queryByTestId('qibla-view')).toBeNull();
    await h.send({ trueHeading: 90 });
    expect(StyleSheet.flatten(screen.getByTestId('qibla-dial').props.style).transform[0].rotate).toBe('-90deg');
  });
});
