import { act, fireEvent, screen } from '@testing-library/react-native';
import { AZKAR } from '../../src/data/azkar';
import { ADVANCE_DELAY_MS, AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import * as Haptics from 'expo-haptics';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { at, fullBucket, progressWith, renderWithApp } from '../helpers';

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success' },
}));

const titleOf = () => screen.getByTestId('zikr-title').props.children;
const remainingText = () => screen.getByTestId('remaining').props.children;
const medalLit = (i: number) => screen.getByTestId(`medal-${i}`).props.accessibilityState.checked;

describe('AzkarScreen', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('opens on the first zikr with its full count', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />);
    expect(await screen.findByTestId('azkar-screen')).toBeTruthy();
    expect(titleOf()).toBe('أول سورة البقرة');
    expect(remainingText()).toBe('١');
    expect(screen.getByTestId('progress-label').props.children).toBe('الذكر ١ من ٣٢، أُنجز ٠');
  });

  it('lights the medallion when the count is done, then moves to the next zikr', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />);
    await screen.findByTestId('azkar-screen');

    await fireEvent.press(screen.getByTestId('tap-counter'));
    expect(screen.queryByTestId('remaining')).toBeNull();
    expect(screen.getByTestId('done-check')).toBeTruthy();
    expect(screen.getByTestId('current-medal').props.accessibilityState.checked).toBe(true);
    expect(medalLit(0)).toBe(true);

    await act(() => jest.advanceTimersByTime(ADVANCE_DELAY_MS));
    expect(titleOf()).toBe('آية الكرسي');
    expect(screen.getByTestId('progress-label').props.children).toBe('الذكر ٢ من ٣٢، أُنجز ١');

    // Progress was persisted to the morning bucket of today.
    const saved = services.saveProgress.mock.calls.at(-1)![0];
    expect(saved.buckets['m:2026-11-19'][0]).toBe(1);
  });

  it('counts down a repeated zikr and lights it only at the end', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />);
    await screen.findByTestId('azkar-screen');
    for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByTestId('next'));
    expect(titleOf()).toBe('سورة الإخلاص');
    expect(remainingText()).toBe('٣');

    await fireEvent.press(screen.getByTestId('tap-counter'));
    await fireEvent.press(screen.getByTestId('tap-counter'));
    expect(remainingText()).toBe('١');
    expect(medalLit(3)).toBe(false);

    await fireEvent.press(screen.getByTestId('tap-counter'));
    expect(medalLit(3)).toBe(true);
  });

  it('does not go past the last zikr or before the first', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />);
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('prev'));
    expect(titleOf()).toBe('أول سورة البقرة');
    for (let i = 0; i < 40; i++) await fireEvent.press(screen.getByTestId('next'));
    expect(titleOf()).toBe(AZKAR[31].title.m);
  });

  it('shows the evening wording in the evening', async () => {
    await renderWithApp(<AzkarScreen initialKind="e" onBack={jest.fn()} />, { now: at(18) });
    await screen.findByTestId('azkar-screen');
    for (let i = 0; i < 6; i++) await fireEvent.press(screen.getByTestId('next'));
    expect(titleOf()).toBe('أمسينا وأمسى الملك لله');
    expect(String(screen.getByTestId('zikr-text').props.children)).toContain('أَمْسَيْنَا');
  });

  it('switches between morning and evening without mixing progress', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />, { now: at(16) });
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('tap-counter'));
    await fireEvent.press(screen.getByTestId('kind-e'));
    expect(titleOf()).toBe('أول سورة البقرة');
    expect(medalLit(0)).toBe(false);
    await fireEvent.press(screen.getByTestId('tap-counter'));
    const saved = services.saveProgress.mock.calls.at(-1)![0];
    expect(saved.buckets['m:2026-11-19'][0]).toBe(1);
    expect(saved.buckets['e:2026-11-19'][0]).toBe(1);
  });

  it('resumes at the first unfinished zikr', async () => {
    const counts = new Array(32).fill(0);
    counts[0] = 1;
    counts[1] = 1;
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />, {
      progress: progressWith({ 'm:2026-11-19': counts }),
    });
    await screen.findByTestId('azkar-screen');
    expect(titleOf()).toBe('خواتيم سورة البقرة');
  });

  it('shows the full lit board and a closing message when everything is done', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />, {
      progress: progressWith({ 'm:2026-11-19': fullBucket() }),
    });
    expect(await screen.findByTestId('done-view')).toBeTruthy();
    expect(screen.getByTestId('fireworks')).toBeTruthy();
    expect(screen.getByText('تقبّل الله منك')).toBeTruthy();
    // No "start over" button; instead an encouragement to do more.
    expect(screen.queryByTestId('restart')).toBeNull();
    expect(screen.getByTestId('more-good')).toBeTruthy();
    expect(screen.getByText(/لم يأتِ أحد بأفضل مما جاء به/)).toBeTruthy();
    expect(screen.getByText('متفق عليه')).toBeTruthy();
  });

  it('opens an open-ended tahlil counter from the completion card and records extras', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />, {
      progress: progressWith({ 'm:2026-11-19': fullBucket() }),
    });
    await fireEvent.press(await screen.findByTestId('more-tahlil'));
    expect(screen.getByTestId('extra-view')).toBeTruthy();
    expect(screen.getByText(/لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('extra-counter'));
    await fireEvent.press(screen.getByTestId('extra-counter'));
    expect(screen.getByTestId('extra-count').props.children).toBe('زدت ٢ اليوم');
    await act(async () => undefined);
    const day = (await services.stats.load('2026-11-19', '2026-11-19')).extras['2026-11-19'];
    expect(day).toBe(2);
  });

  it('can still start over from the toolbar after finishing', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />, {
      progress: progressWith({ 'm:2026-11-19': fullBucket() }),
    });
    await screen.findByTestId('done-view');
    await fireEvent.press(screen.getByTestId('reset'));
    expect(screen.queryByTestId('done-view')).toBeNull();
    expect(titleOf()).toBe('أول سورة البقرة');
    expect(medalLit(0)).toBe(false);
  });

  it('resets the current session from the toolbar', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />);
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('tap-counter'));
    await act(() => jest.advanceTimersByTime(ADVANCE_DELAY_MS));
    await fireEvent.press(screen.getByTestId('reset'));
    expect(titleOf()).toBe('أول سورة البقرة');
    expect(medalLit(0)).toBe(false);
  });

  it('draws the bottom arrows for right-to-left: previous points right, next points left', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />);
    await screen.findByTestId('azkar-screen');
    const pathOf = (id: string) => screen.getByTestId(`${id}-path`, { includeHiddenElements: true }).props.d as string;
    expect(pathOf('prev-icon')).toBe('M9 5l7 7-7 7');
    expect(pathOf('next-icon')).toBe('M15 5l-7 7 7 7');
  });

  it('keeps the quick filter in the top bar next to the morning/evening switch', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />);
    await screen.findByTestId('azkar-screen');
    expect(screen.getByTestId('essential-filter')).toHaveTextContent('مستعجل؟');
    await fireEvent.press(screen.getByTestId('essential-filter'));
    expect(screen.getByTestId('essential-filter')).toHaveTextContent('الأساسية');
  });

  it('goes back', async () => {
    const onBack = jest.fn();
    await renderWithApp(<AzkarScreen initialKind="m" onBack={onBack} />);
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByLabelText('رجوع'));
    expect(onBack).toHaveBeenCalled();
  });

  it('shows the reward and its source under the text', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />);
    await screen.findByTestId('azkar-screen');
    for (let i = 0; i < 8; i++) await fireEvent.press(screen.getByTestId('next'));
    expect(titleOf()).toBe('سيد الاستغفار');
    expect(screen.getByTestId('reward-name').props.children).toBe('باب الجنة');
    expect(String(screen.getByTestId('virtue-text').props.children)).toContain('فهو من أهل الجنة');
    expect(screen.getByTestId('virtue-source').props.children).toBe('البخاري');
  });

  it('marks essential azkar with a sapphire, and only them', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />);
    await screen.findByTestId('azkar-screen');
    expect(screen.getByTestId('medal-0-gem')).toBeTruthy();
    expect(screen.queryByTestId('medal-8-gem')).toBeNull();
    expect(screen.getAllByTestId(/^medal-\d+-gem$/)).toHaveLength(15);
  });

  describe('sapphire filter (in a hurry)', () => {
    it('shows only the 15 essentials and walks through them in order', async () => {
      await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />);
      await screen.findByTestId('azkar-screen');
      await fireEvent.press(screen.getByTestId('essential-filter'));
      expect(screen.getByTestId('essential-filter').props.accessibilityState.checked).toBe(true);
      expect(screen.getByTestId('progress-label').props.children).toBe('الذكر ١ من ١٥، أُنجز ٠');
      expect(screen.getAllByTestId(/^medal-\d+$/)).toHaveLength(15);
      expect(screen.queryByTestId('medal-8')).toBeNull();

      for (let i = 0; i < 6; i++) await fireEvent.press(screen.getByTestId('next'));
      expect(titleOf()).toBe('حسبي الله'); // skips the non-essential azkar
      await fireEvent.press(screen.getByTestId('next'));
      expect(titleOf()).toBe('بسم الله');
    });

    it('auto-advances to the next essential after finishing one', async () => {
      await renderWithApp(<AzkarScreen initialKind="m" initialEssential onBack={jest.fn()} />);
      await screen.findByTestId('azkar-screen');
      for (let i = 0; i < 5; i++) await fireEvent.press(screen.getByTestId('next'));
      expect(titleOf()).toBe('سورة الناس');
      for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByTestId('tap-counter'));
      await act(() => jest.advanceTimersByTime(ADVANCE_DELAY_MS));
      expect(titleOf()).toBe('حسبي الله');
    });

    it('finishes the essentials and offers to continue with the rest', async () => {
      const counts = AZKAR.map((z) => (z.essential ? z.repeat : 0));
      await renderWithApp(<AzkarScreen initialKind="m" initialEssential onBack={jest.fn()} />, {
        progress: progressWith({ 'm:2026-11-19': counts }),
      });
      expect(await screen.findByTestId('done-view')).toBeTruthy();
      expect(screen.getByText('أتممت الأذكار الأساسية: ١٥ ذكرًا.')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('continue-all'));
      expect(screen.queryByTestId('done-view')).toBeNull();
      expect(titleOf()).toBe('أصبحنا وأصبح الملك لله'); // first unfinished of the full list
      expect(screen.getByTestId('progress-label').props.children).toBe('الذكر ٧ من ٣٢، أُنجز ١٥');
    });

    it('shows the final end screen in hurry mode once every dhikr is done (nothing left to continue)', async () => {
      const counts = AZKAR.map((z) => z.repeat);
      await renderWithApp(<AzkarScreen initialKind="m" initialEssential onBack={jest.fn()} />, {
        progress: progressWith({ 'm:2026-11-19': counts }),
      });
      expect(await screen.findByTestId('done-view')).toBeTruthy();
      expect(screen.queryByTestId('continue-all')).toBeNull();
      expect(screen.getByTestId('done-text').props.children).toBe('أتممت أذكار الصباح: ٣٢ ذكرًا.');
      expect(screen.getByTestId('more-good')).toBeTruthy();
    });

    it('turns off and returns to the full list', async () => {
      await renderWithApp(<AzkarScreen initialKind="m" initialEssential onBack={jest.fn()} />);
      await screen.findByTestId('azkar-screen');
      await fireEvent.press(screen.getByTestId('essential-filter'));
      expect(screen.getByTestId('progress-label').props.children).toBe('الذكر ١ من ٣٢، أُنجز ٠');
    });
  });
});

describe('AzkarScreen toolbar and settings sheet', () => {
  beforeEach(() => jest.mocked(Haptics.notificationAsync).mockClear());

  it('switches dark mode from the azkar screen itself', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="e" onBack={jest.fn()} />);
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('toggle-dark'));
    expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ appearance: 'dark' }));
  });

  it('asks to open the full settings, telling which azkar to come back to', async () => {
    const onOpenSettings = jest.fn();
    await renderWithApp(<AzkarScreen initialKind="e" onBack={jest.fn()} onOpenSettings={onOpenSettings} />);
    await fireEvent.press(await screen.findByTestId('open-azkar-settings'));
    expect(onOpenSettings).toHaveBeenCalledWith('e');
  });

  it('taps lightly when a dhikr count completes, only if that vibration is on', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />);
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('tap-counter')); // the first dhikr is said once
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
  });

  it('stays still when the dhikr vibration is off', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />, {
      settings: { ...DEFAULT_SETTINGS, vibration: { ...DEFAULT_SETTINGS.vibration, zikrDone: false } },
    });
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('tap-counter'));
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });
});

describe('basmala before a surah', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { BASMALA, splitBasmala } = require('../../src/domain/basmala');

  it('splits the basmala off the start of a surah, and leaves other texts alone', () => {
    const ikhlas = AZKAR.find((z) => z.text.m.includes('قُلْ هُوَ اللَّهُ أَحَدٌ'))!;
    const parts = splitBasmala(ikhlas.text.m);
    expect(parts.basmala).toBe(BASMALA);
    expect(parts.rest.startsWith('قُلْ هُوَ اللَّهُ أَحَدٌ')).toBe(true);
    expect(splitBasmala('أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ')).toEqual({ basmala: null, rest: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ' });
    expect(splitBasmala(BASMALA).basmala).toBeNull();
  });

  it('shows the basmala on its own centred line above the surah', async () => {
    const index = AZKAR.findIndex((z) => z.text.m.includes('قُلْ هُوَ اللَّهُ أَحَدٌ'));
    const counts = AZKAR.map((z, i) => (i < index ? z.repeat : 0));
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />, { progress: progressWith({ 'm:2026-11-19': counts }) });
    const basmala = await screen.findByTestId('basmala');
    expect(basmala.props.children).toBe(BASMALA);
    expect(basmala.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ textAlign: 'center' })]));
    expect(String(screen.getByTestId('zikr-text').props.children).startsWith('قُلْ هُوَ')).toBe(true);
  });
});

describe('swipeable zikr card', () => {
  it('makes the zikr card draggable and keeps the arrows working', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" onBack={jest.fn()} />);
    const card = await screen.findByTestId('zikr-card');
    expect(card.props.onResponderMove).toEqual(expect.any(Function));
    const first = screen.getByTestId('zikr-title').props.children;
    await fireEvent.press(screen.getByTestId('next'));
    expect(screen.getByTestId('zikr-title').props.children).not.toBe(first);
    await fireEvent.press(screen.getByTestId('prev'));
    expect(screen.getByTestId('zikr-title').props.children).toBe(first);
  });
});
