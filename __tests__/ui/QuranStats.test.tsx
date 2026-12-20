import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { addListen, addSeconds, EMPTY_LOG, IDLE_MS } from '../../src/domain/quranStats';
import { QURAN_STATS_KEY, resetQuranLogCache } from '../../src/services/quranStats';
import { usePageTime } from '../../src/ui/mushaf/usePageTime';
import { StatsScreen } from '../../src/ui/screens/StatsScreen';
import { renderWithApp } from '../helpers';

// Sunday 20 Dec 2026.
const NOW = new Date(2026, 11, 20, 12, 0);

beforeEach(async () => {
  resetQuranLogCache();
  await AsyncStorage.clear();
});

describe('«إحصاءات القرآن» in the statistics (design أ)', () => {
  it('opens on the azkar, with the Quran and the tasbih beside them', async () => {
    await renderWithApp(<StatsScreen misbaha={async () => ({ daily: { '2026-12-20': 33, '2026-12-19': 100 } })} />, { now: NOW });
    expect(screen.getByTestId('stats-tabs-azkar')).toBeTruthy();
    expect(screen.getByTestId('streak-card')).toBeTruthy();
    expect(screen.queryByTestId('qstats')).toBeNull();
    fireEvent.press(screen.getByTestId('stats-tabs-misbaha'));
    await waitFor(() => expect(screen.getByTestId('mstats-today-value').props.children).toBe('٣٣'));
    expect(screen.getByTestId('mstats-month-value').props.children).toBe('١٣٣');
    expect(screen.queryByTestId('streak-card')).toBeNull();
  });

  it('shows today’s pages, the week, the suras and the month from the log', async () => {
    let log = EMPTY_LOG;
    for (const p of [1, 2, 3]) log = addSeconds(log, '2026-12-20', String(p), 120);
    log = addSeconds(log, '2026-12-20', '4', 10); // too short: not read
    log = addSeconds(log, '2026-12-19', '5', 40);
    await AsyncStorage.setItem(QURAN_STATS_KEY, JSON.stringify(log));
    await renderWithApp(<StatsScreen />, { now: NOW });
    fireEvent.press(screen.getByTestId('stats-tabs-quran'));
    await waitFor(() => expect(screen.getByTestId('qstats-pages').props.children).toBe('٣'));
    expect(screen.getByTestId('qstats-minutes').props.accessibilityLabel).toBe('دقائق القراءة، ٦');
    expect(screen.getByTestId('qstats-streak').props.accessibilityLabel).toBe('أيام متتالية، ٢');
    expect(screen.getByTestId('qstats-week-bars-0')).toBeTruthy();
    expect(screen.queryByTestId('qstats-week-bars-2')).toBeNull();
    expect(screen.getByTestId('qstats-sura-1').props.accessibilityLabel).toBe('الفاتحة، ١٠٠٪');
    expect(screen.getByTestId('qstats-rule')).toBeTruthy();
    expect(screen.getByTestId('qstats-accuracy')).toBeTruthy();
  });

  it('shows the listening of the day apart, within the pages read', async () => {
    let log = EMPTY_LOG;
    for (const p of ['5', '6']) log = addListen(addSeconds(log, '2026-12-20', p, 180), '2026-12-20', p, 180);
    await AsyncStorage.setItem(QURAN_STATS_KEY, JSON.stringify(log));
    await renderWithApp(<StatsScreen />, { now: NOW });
    fireEvent.press(screen.getByTestId('stats-tabs-quran'));
    await waitFor(() => expect(screen.getByTestId('qstats-pages').props.children).toBe('٢'));
    expect(screen.getByTestId('qstats-listen').props.children).toBe('منها استماع إلى التلاوة: ٦ دقائق، صفحتان');
  });

  it('counts the tasmees kept before the log, with their accuracy', async () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      quran: { ...DEFAULT_SETTINGS.quran, tasmee: { ...DEFAULT_SETTINGS.quran.tasmee, history: [{ at: new Date(2026, 11, 20, 9).getTime(), from: 7, to: 16, memo: 1, pron: 0 }] } },
    };
    await renderWithApp(<StatsScreen />, { now: NOW, settings });
    fireEvent.press(screen.getByTestId('stats-tabs-quran'));
    await waitFor(() => expect(screen.getByTestId('qstats-tasmee').props.accessibilityLabel).toBe('تسميعات اليوم، ١'));
    expect(screen.getByTestId('qstats-accuracy-last').props.children).toBe('٩٠٪');
  });
});

describe('the page timer', () => {
  it('adds the time on a page, stops when idle, and keeps it on leaving', async () => {
    let t = 0;
    const clock = () => t;
    const log = jest.fn();
    const { rerender, unmount, result } = await renderHook(({ k }: { k: string | null }) => usePageTime(k, false, log, clock), { initialProps: { k: '12' } });
    t = 40_000;
    await rerender({ k: '13' });
    expect(log).toHaveBeenLastCalledWith(expect.any(String), '12', 40, false);
    // Five minutes with no touch and the counting stops.
    t += IDLE_MS + 60_000;
    await unmount();
    expect(log).toHaveBeenLastCalledWith(expect.any(String), '13', IDLE_MS / 1000, false);
    expect(typeof result.current).toBe('function');
  });

  it('keeps the time a recitation played as listening, and the rest as reading only', async () => {
    let t = 0;
    const log = jest.fn();
    const clock = () => t;
    const { rerender, unmount } = await renderHook(({ p }: { p: boolean }) => usePageTime('7', p, log, clock), { initialProps: { p: false } });
    t = 20_000;
    await rerender({ p: true });
    expect(log).toHaveBeenLastCalledWith(expect.any(String), '7', 20, false);
    // No touch for ten minutes, but the recitation plays: all of it counts, as listening.
    t = 620_000;
    await rerender({ p: false });
    expect(log).toHaveBeenLastCalledWith(expect.any(String), '7', 600, true);
    t = 630_000;
    await unmount();
    expect(log).toHaveBeenLastCalledWith(expect.any(String), '7', 10, false);
  });

  it('does not count while the app is in the background', async () => {
    let t = 0;
    const log = jest.fn();
    const listeners: ((s: string) => void)[] = [];
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, fn) => {
      listeners.push(fn as (s: string) => void);
      return { remove: () => undefined } as never;
    });
    const { unmount } = await renderHook(() => usePageTime('3', false, log, () => t));
    t = 10_000;
    await act(() => listeners.forEach((l) => l('background')));
    expect(log).toHaveBeenLastCalledWith(expect.any(String), '3', 10, false);
    t = 500_000;
    await act(() => listeners.forEach((l) => l('active')));
    t = 520_000;
    await unmount();
    expect(log).toHaveBeenLastCalledWith(expect.any(String), '3', 20, false);
    expect(log).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });
});
