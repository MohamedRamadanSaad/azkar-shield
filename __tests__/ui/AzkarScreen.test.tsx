import { act, fireEvent, screen } from '@testing-library/react-native';
import { AZKAR } from '../../src/data/azkar';
import { ADVANCE_DELAY_MS, AzkarScreen, RESET_TOAST_MS } from '../../src/ui/screens/AzkarScreen';
import { WIDGET_DELAY_MS } from '../../src/state/AppState';
import { StyleSheet } from 'react-native';
import { stripOffset } from '../../src/ui/components/MedallionStrip';
import { timeLeftInHeader } from '../../src/ui/components/AzkarTimeLeft';
import { seamAt } from '../../src/ui/components/ZikrTicket';
import * as Haptics from 'expo-haptics';
import { ALL_SHOWN as DEFAULT_SETTINGS } from '../helpers';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { at, fullBucket, progressWith, renderWithApp } from '../helpers';
import { testNudges } from '../../src/services/notifications';

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success' },
  ImpactFeedbackStyle: { Light: 'light', Heavy: 'heavy' },
}));

const titleOf = () => screen.getByTestId('zikr-title').props.children;
const remainingText = () => screen.getByTestId('remaining').props.children;
const medalLit = (i: number) => screen.getByTestId(`medal-${i}`).props.accessibilityState.checked;
/** Presses restart and picks «إعادة أذكار الصباح/المساء» in its menu. */
const confirmReset = async () => {
  await fireEvent.press(screen.getByTestId('reset'));
  await fireEvent.press(screen.getByTestId('reset-session'));
};
const shownMedals = () => screen.getAllByTestId(/^medal-\d+$/).map((m) => Number(String(m.props.testID).slice(6)));

describe('AzkarScreen', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('silences the vibrating reminder of the session it shows, when it opens and on switching', async () => {
    const now = at(7, 0);
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" />, { now });
    await screen.findByTestId('azkar-screen');
    const times = computeDayTimes(now, DEFAULT_SETTINGS.location, DEFAULT_SETTINGS.offsets, DEFAULT_SETTINGS.method);
    expect(services.dismissNudges).toHaveBeenLastCalledWith(times.sunrise.getTime());
    await fireEvent.press(screen.getByTestId('kind-e'));
    expect(services.dismissNudges).toHaveBeenLastCalledWith(times.maghrib.getTime());
  });

  it('opening any azkar list also ends a vibration started from the test tools (17 Dec)', async () => {
    testNudges.set('test', { at: 1, until: 9_999_999_999_999 });
    const { services } = await renderWithApp(<AzkarScreen initialKind="e" />, { now: at(20, 0) });
    await screen.findByTestId('azkar-screen');
    expect(services.dismissNudges).toHaveBeenCalledWith(9_999_999_999_999);
    expect(testNudges.size).toBe(0);
  });

  it('opens on the first zikr with its full count', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />);
    expect(await screen.findByTestId('azkar-screen')).toBeTruthy();
    expect(titleOf()).toBe('أول سورة البقرة');
    expect(remainingText()).toBe('١');
    expect(screen.getByTestId('progress-label').props.children).toBe('الذكر ١ من ٣٢، أُنجز ٠');
  });

  it('counts a tap made while the next dhikr is about to open, on that next dhikr', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('tap-counter')); // finishes the first (once)
    await act(() => jest.advanceTimersByTime(ADVANCE_DELAY_MS / 2));
    await fireEvent.press(screen.getByTestId('tap-counter')); // tapping on, in rhythm
    expect(titleOf()).toBe('آية الكرسي');
    await act(() => jest.advanceTimersByTime(1000));
    const saved = services.saveProgress.mock.calls.at(-1)![0];
    expect(saved.buckets['m:2026-11-19'][0]).toBe(1);
    // Ayat al-Kursi is said once: the rhythm tap counted it, so it is done too.
    expect(saved.buckets['m:2026-11-19'][1]).toBe(1);
  });

  it('lights the medallion when the count is done, then moves to the next zikr', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');

    await fireEvent.press(screen.getByTestId('tap-counter'));
    expect(screen.queryByTestId('remaining')).toBeNull();
    expect(screen.getByTestId('done-check')).toBeTruthy();
    expect(medalLit(0)).toBe(true);

    await act(() => jest.advanceTimersByTime(ADVANCE_DELAY_MS));
    expect(titleOf()).toBe('آية الكرسي');
    expect(screen.getByTestId('progress-label').props.children).toBe('الذكر ٢ من ٣٢، أُنجز ١');

    // Progress was persisted to the morning bucket of today.
    const saved = services.saveProgress.mock.calls.at(-1)![0];
    expect(saved.buckets['m:2026-11-19'][0]).toBe(1);
  });

  it('redraws the widgets only after the slide to the next dhikr, never on the finishing tap (21 Dec)', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" />, { widgetDelayMs: WIDGET_DELAY_MS });
    await screen.findByTestId('azkar-screen');
    await act(() => jest.advanceTimersByTime(WIDGET_DELAY_MS));
    services.updateWidgets.mockClear();

    await fireEvent.press(screen.getByTestId('tap-counter')); // finishes the first: the shield's count changes
    expect(services.updateWidgets).not.toHaveBeenCalled();
    await act(() => jest.advanceTimersByTime(ADVANCE_DELAY_MS));
    expect(titleOf()).toBe('آية الكرسي');
    expect(services.updateWidgets).not.toHaveBeenCalled(); // the slide plays with the JS thread free

    await act(() => jest.advanceTimersByTime(WIDGET_DELAY_MS));
    expect(services.updateWidgets).toHaveBeenCalledTimes(1);
    expect(services.updateWidgets.mock.calls[0][0].summary.doneCount).toBe(1);
  });

  it('counts down a repeated zikr and lights it only at the end', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />);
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
    await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('prev'));
    expect(titleOf()).toBe('أول سورة البقرة');
    for (let i = 0; i < 40; i++) await fireEvent.press(screen.getByTestId('next'));
    expect(titleOf()).toBe(AZKAR[31].title.m);
  });

  it('shows the evening wording in the evening', async () => {
    await renderWithApp(<AzkarScreen initialKind="e" />, { now: at(18) });
    await screen.findByTestId('azkar-screen');
    for (let i = 0; i < 6; i++) await fireEvent.press(screen.getByTestId('next'));
    expect(titleOf()).toBe('أمسينا وأمسى الملك لله');
    expect(String(screen.getByTestId('zikr-text').props.children)).toContain('أَمْسَيْنَا');
  });

  it('switches between morning and evening with the two buttons side by side', async () => {
    await renderWithApp(<AzkarScreen initialKind="e" />, { now: at(16) });
    await screen.findByTestId('azkar-screen');
    expect(screen.getByTestId('kind-e').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('kind-m'));
    expect(screen.getByTestId('kind-m').props.accessibilityState.selected).toBe(true);
  });

  it('scrolls the medallion strip so the current one is in the middle (Arabic starts on the right)', () => {
    // 32 medallions of 44: the first sits at the far right in Arabic, the far left otherwise.
    expect(stripOffset(32, 0, 44, 220, true)).toBe(32 * 44 - 220);
    expect(stripOffset(32, 0, 44, 220, false)).toBe(0);
    expect(stripOffset(32, 10, 44, 220, false)).toBe(10 * 44 - (220 - 44) / 2);
    expect(stripOffset(5, 2, 44, 300, true)).toBe(0); // all fit: no scroll
  });

  it('restart opens a menu of three: this dhikr, this list, the whole day; «إلغاء» changes nothing', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('tap-counter'));
    await fireEvent.press(screen.getByTestId('reset'));
    expect(screen.getByText('ماذا تريد أن تُعيد؟')).toBeTruthy();
    expect(screen.getByTestId('reset-one')).toBeTruthy();
    expect(screen.getByText('إعادة أذكار الصباح')).toBeTruthy();
    expect(screen.getByText('إعادة اليوم كاملًا')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('reset-cancel'));
    expect(medalLit(0)).toBe(true); // nothing reset
    expect(screen.queryByTestId('reset-toast')).toBeNull();
  });

  it('names the evening list in the evening', async () => {
    await renderWithApp(<AzkarScreen initialKind="e" />);
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('reset'));
    expect(screen.getByText('إعادة أذكار المساء')).toBeTruthy();
    expect(screen.queryByText('إعادة أذكار الصباح')).toBeNull();
  });

  it('«إعادة هذا الذكر» zeroes only the current dhikr and says so', async () => {
    const three = AZKAR.findIndex((z) => z.repeat === 3 && z.kind !== 'opening');
    const counts = new Array(32).fill(0);
    counts[0] = 1;
    counts[three] = 1; // three times; one said
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" initialAt={three} />, { progress: progressWith({ 'm:2026-11-19': counts }) });
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('reset'));
    // The count never splits across lines: no-break spaces inside «(١ من ٣)».
    expect(screen.getByText(/\(١.من.٣\)/, { normalizer: (x) => x }).props.children).toContain('(١\u00A0من\u00A0٣)');
    await fireEvent.press(screen.getByTestId('reset-one'));
    expect(screen.getByTestId('reset-toast').props.children).toBe('أُعيد هذا الذكر');
    await act(() => jest.advanceTimersByTime(1000));
    const saved = services.saveProgress.mock.calls.at(-1)![0];
    expect(saved.buckets['m:2026-11-19'][three]).toBe(0);
    expect(saved.buckets['m:2026-11-19'][0]).toBe(1); // the others kept
  });

  it('«إعادة اليوم كاملًا» clears both lists of today', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" />, {
      progress: progressWith({ 'm:2026-11-19': fullBucket(), 'e:2026-11-19': fullBucket() }),
    });
    await screen.findByTestId('done-view');
    await fireEvent.press(screen.getByTestId('reset'));
    expect(screen.queryByTestId('reset-one')).toBeNull(); // no dhikr on the end screen
    await fireEvent.press(screen.getByTestId('reset-day'));
    expect(screen.getByTestId('reset-toast').props.children).toBe('أُعيدت أذكار اليوم كاملًا');
    expect(screen.queryByTestId('done-view')).toBeNull();
    await act(() => jest.advanceTimersByTime(1000));
    const saved = services.saveProgress.mock.calls.at(-1)![0];
    expect(saved.buckets['m:2026-11-19']).toBeUndefined();
    expect(saved.buckets['e:2026-11-19']).toBeUndefined();
    await act(() => jest.advanceTimersByTime(RESET_TOAST_MS));
    expect(screen.queryByTestId('reset-toast')).toBeNull();
  });

  it('resumes at the first unfinished zikr', async () => {
    const counts = new Array(32).fill(0);
    counts[0] = 1;
    counts[1] = 1;
    await renderWithApp(<AzkarScreen initialKind="m" />, {
      progress: progressWith({ 'm:2026-11-19': counts }),
    });
    await screen.findByTestId('azkar-screen');
    expect(titleOf()).toBe('خواتيم سورة البقرة');
  });

  it('shows the full lit board and a closing message when everything is done', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />, {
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

  it('the details under the reward hold the note of حصن المسلم as printed, for the azkar the book lists (Mohamed, 5 and 27 Dec)', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');
    // z01 (أول البقرة) is not in the book: the app's own virtue stays.
    expect(screen.getByTestId('virtue-text')).toBeTruthy();
    expect(screen.queryByTestId('virtue-details')).toBeNull();
    await fireEvent.press(screen.getByTestId('next'));
    // z02 (آية الكرسي): the reward, then the book's note with its takhrij numbers in the details.
    expect(screen.getByTestId('virtue-text').props.children).toBe(AZKAR[1].virtue!.text);
    expect(screen.queryByTestId('virtue-hisn')).toBeNull();
    await fireEvent.press(screen.getByTestId('virtue-details'));
    const note = screen.getByTestId('virtue-hisn').props.children as string;
    expect(note).toBe(AZKAR[1].hisn);
    expect(note).toContain('الحاكم 1/ 562');
    expect(screen.getByText('من حصن المسلم')).toBeTruthy();
    // The next dhikr opens closed again.
    await fireEvent.press(screen.getByTestId('next'));
    expect(screen.queryByTestId('virtue-hisn')).toBeNull();
  });

  it('«تصفح الأذكار من جديد»: browses the finished list without resetting it (Mohamed, 5 Dec)', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" />, {
      progress: progressWith({ 'm:2026-11-19': fullBucket() }),
    });
    expect(await screen.findByTestId('done-view')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('browse-again'));
    // The cards are back, from the first dhikr, every count still complete.
    expect(screen.queryByTestId('done-view')).toBeNull();
    expect(screen.getByTestId('zikr-card')).toBeTruthy();
    expect(titleOf()).toBe('أول سورة البقرة');
    expect(screen.getByTestId('done-check')).toBeTruthy();
    expect(screen.getByTestId('progress-label').props.children).toBe('الذكر ١ من ٣٢، أُنجز ٣٢');
    const stillFull = () => services.saveProgress.mock.calls.every((c) => c[0].buckets['m:2026-11-19'].every((n, i) => n === fullBucket()[i]));
    expect(stillFull()).toBe(true);
    // A tap on the counter only turns the page; nothing is counted or reset.
    await fireEvent.press(screen.getByTestId('tap-counter'));
    expect(titleOf()).toBe('آية الكرسي');
    expect(stillFull()).toBe(true);
    // Back to the end screen on demand.
    await fireEvent.press(screen.getByTestId('browse-back'));
    expect(screen.getByTestId('done-view')).toBeTruthy();
    // Switching the session leaves browsing.
    await fireEvent.press(screen.getByTestId('browse-again'));
    await fireEvent.press(screen.getByTestId('kind-e'));
    expect(screen.queryByTestId('browse-back')).toBeNull();
  });

  it('opens an open-ended tahlil counter from the completion card and records extras', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" />, {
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
    await renderWithApp(<AzkarScreen initialKind="m" />, {
      progress: progressWith({ 'm:2026-11-19': fullBucket() }),
    });
    await screen.findByTestId('done-view');
    await confirmReset();
    expect(screen.queryByTestId('done-view')).toBeNull();
    expect(titleOf()).toBe('أول سورة البقرة');
    expect(medalLit(0)).toBe(false);
  });

  it('resets the current session from the toolbar', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('tap-counter'));
    await act(() => jest.advanceTimersByTime(ADVANCE_DELAY_MS));
    await confirmReset();
    expect(titleOf()).toBe('أول سورة البقرة');
    expect(medalLit(0)).toBe(false);
  });

  it('draws the bottom arrows for right-to-left: previous points right, next points left', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');
    const pathOf = (id: string) => screen.getByTestId(`${id}-path`, { includeHiddenElements: true }).props.d as string;
    expect(pathOf('prev-icon')).toBe('M9 5l7 7-7 7');
    expect(pathOf('next-icon')).toBe('M15 5l-7 7 7 7');
  });

  it('keeps the quick filter in the top bar next to the morning/evening switch', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');
    expect(screen.getByTestId('essential-filter')).toHaveTextContent('مستعجل؟');
    await fireEvent.press(screen.getByTestId('essential-filter'));
    expect(screen.getByTestId('essential-filter')).toHaveTextContent('الأساسية');
  });

  it('has no back arrow; restart sits in the top row', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');
    expect(screen.queryByLabelText('رجوع')).toBeNull();
    expect(screen.getByTestId('reset')).toBeTruthy();
    expect(screen.getByTestId('essential-filter')).toBeTruthy();
  });

  it('reads in the user\'s order, and «مستعجل؟» shows the starred azkar', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />, { settings: { ...DEFAULT_SETTINGS, order: ['z09', 'z01'], essentials: ['z05', 'z02'] } });
    await screen.findByTestId('azkar-screen');
    expect(titleOf()).toBe('سيد الاستغفار');
    await fireEvent.press(screen.getByTestId('next'));
    expect(titleOf()).toBe('أول سورة البقرة');
    await fireEvent.press(screen.getByTestId('essential-filter'));
    expect(titleOf()).toBe('آية الكرسي');
    await fireEvent.press(screen.getByTestId('next'));
    expect(titleOf()).toBe('سورة الفلق');
    // The last essential: there is no next one.
    await fireEvent.press(screen.getByTestId('next'));
    expect(titleOf()).toBe('سورة الفلق');
  });

  it('shows the reward and its source under the text', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');
    for (let i = 0; i < 8; i++) await fireEvent.press(screen.getByTestId('next'));
    expect(titleOf()).toBe('سيد الاستغفار');
    expect(screen.getByTestId('reward-name').props.children).toBe('باب الجنة');
    // The ticket (27 Dec): the text, the line of seven dashes with a bite at each end, then the reward and its source.
    expect(screen.getByTestId('zikr-text')).toBeTruthy();
    expect(screen.getAllByTestId('ticket-dash')).toHaveLength(7);
    expect(screen.getByText('الثواب')).toBeTruthy();
    expect(screen.getAllByTestId('ticket-bite')).toHaveLength(2);
    expect(screen.getByTestId('virtue-text').props.children).toContain('أهل الجنة');
    expect(screen.getByTestId('virtue-source').props.children).toBe('البخاري');
    await fireEvent.press(screen.getByTestId('virtue-details'));
    expect(String(screen.getByTestId('virtue-hisn').props.children)).toContain('دخل الجنة');
    expect(String(screen.getByTestId('virtue-hisn').props.children)).toContain('البخاري 7/ 150');
  });

  it('marks essential azkar with a sapphire, and only them', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');
    const shown = shownMedals();
    expect(shown.length).toBeGreaterThan(4);
    for (const i of shown) {
      if (AZKAR[i].essential) expect(screen.getByTestId(`medal-${i}-gem`)).toBeTruthy();
      else expect(screen.queryByTestId(`medal-${i}-gem`)).toBeNull();
    }
  });

  it('opens a dhikr when its medallion is tapped', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByLabelText('سورة الإخلاص'));
    expect(titleOf()).toBe('سورة الإخلاص');
  });

  describe('sapphire filter (in a hurry)', () => {
    it('shows only the 13 essentials and walks through them in order', async () => {
      await renderWithApp(<AzkarScreen initialKind="m" />);
      await screen.findByTestId('azkar-screen');
      await fireEvent.press(screen.getByTestId('essential-filter'));
      expect(screen.getByTestId('essential-filter').props.accessibilityState.checked).toBe(true);
      expect(screen.getByTestId('progress-label').props.children).toBe('الذكر ١ من ١٣، أُنجز ٠');
      expect(shownMedals().every((i) => AZKAR[i].essential)).toBe(true);
      expect(screen.queryByTestId('medal-8')).toBeNull();

      for (let i = 0; i < 6; i++) await fireEvent.press(screen.getByTestId('next'));
      expect(titleOf()).toBe('حسبي الله'); // skips the non-essential azkar
      await fireEvent.press(screen.getByTestId('next'));
      expect(titleOf()).toBe('بسم الله');
    });

    it('auto-advances to the next essential after finishing one', async () => {
      await renderWithApp(<AzkarScreen initialKind="m" initialEssential />);
      await screen.findByTestId('azkar-screen');
      for (let i = 0; i < 5; i++) await fireEvent.press(screen.getByTestId('next'));
      expect(titleOf()).toBe('سورة الناس');
      for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByTestId('tap-counter'));
      await act(() => jest.advanceTimersByTime(ADVANCE_DELAY_MS));
      expect(titleOf()).toBe('حسبي الله');
    });

    it('finishes the essentials and offers to continue with the rest', async () => {
      const counts = AZKAR.map((z) => (z.essential ? z.repeat : 0));
      await renderWithApp(<AzkarScreen initialKind="m" initialEssential />, {
        progress: progressWith({ 'm:2026-11-19': counts }),
      });
      expect(await screen.findByTestId('done-view')).toBeTruthy();
      expect(screen.getByText('أتممت الأذكار الأساسية: ١٣ ذكرًا.')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('continue-all'));
      expect(screen.queryByTestId('done-view')).toBeNull();
      expect(titleOf()).toBe('أصبحنا وأصبح الملك لله'); // first unfinished of the full list
      expect(screen.getByTestId('progress-label').props.children).toBe('الذكر ٧ من ٣٢، أُنجز ١٣');
    });

    it('shows the final end screen in hurry mode once every dhikr is done (nothing left to continue)', async () => {
      const counts = AZKAR.map((z) => z.repeat);
      await renderWithApp(<AzkarScreen initialKind="m" initialEssential />, {
        progress: progressWith({ 'm:2026-11-19': counts }),
      });
      expect(await screen.findByTestId('done-view')).toBeTruthy();
      expect(screen.queryByTestId('continue-all')).toBeNull();
      expect(screen.getByTestId('done-text').props.children).toBe('أتممت أذكار الصباح: ٣٢ ذكرًا.');
      expect(screen.getByTestId('more-good')).toBeTruthy();
    });

    it('turns off and returns to the full list', async () => {
      await renderWithApp(<AzkarScreen initialKind="m" initialEssential />);
      await screen.findByTestId('azkar-screen');
      await fireEvent.press(screen.getByTestId('essential-filter'));
      expect(screen.getByTestId('progress-label').props.children).toBe('الذكر ١ من ٣٢، أُنجز ٠');
    });
  });
});

describe('AzkarScreen toolbar and settings sheet', () => {
  beforeEach(() => jest.mocked(Haptics.notificationAsync).mockClear());

  it('switches dark mode from the azkar screen itself', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="e" />);
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('toggle-dark'));
    expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ appearance: 'dark' }));
  });

  it('has no app settings button (settings live in «المزيد»), only «إعدادات الأذكار» (Mohamed, 5 Dec)', async () => {
    await renderWithApp(<AzkarScreen initialKind="e" />);
    await screen.findByTestId('azkar-screen');
    expect(screen.queryByTestId('open-azkar-settings')).toBeNull();
    expect(screen.queryByTestId('open-settings')).toBeNull();
    expect(screen.getByTestId('azkar-settings').props.accessibilityLabel).toBe('إعدادات الأذكار');
  });

  it('«إعدادات الأذكار»: a callout says where to tap until the first tap, then the editor opens', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');
    expect(screen.getByTestId('azkar-settings-callout')).toBeTruthy();
    expect(screen.getByText('اضغط هنا لترتيب الأذكار وعددها وما يظهر منها')).toBeTruthy();
    expect(screen.queryByTestId('counts-editor')).toBeNull();
    await fireEvent.press(screen.getByTestId('azkar-settings'));
    expect(screen.getByTestId('counts-editor')).toBeTruthy();
    expect(screen.getByTestId('count-power-z01')).toBeTruthy();
    expect(services.saveSettings.mock.calls.at(-1)![0].azkarSettingsSeen).toBe(true);
    expect(screen.queryByTestId('azkar-settings-callout')).toBeNull();
    await fireEvent.press(screen.getByTestId('counts-close'));
    expect(screen.queryByTestId('counts-editor')).toBeNull();
  });

  it('on a short phone the callout floats over the card instead of pushing the counter down', async () => {
    const spy = jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 320, height: 568, scale: 2, fontScale: 1.3 });
    try {
      await renderWithApp(<AzkarScreen initialKind="m" />);
      await screen.findByTestId('azkar-screen');
      const float = screen.getByTestId('azkar-settings-callout-float');
      expect(StyleSheet.flatten(float.props.style).height).toBe(0);
      expect(screen.getByTestId('azkar-settings-callout')).toBeTruthy();
      expect(screen.getByTestId('tap-counter')).toBeTruthy();
      // Large text on a short phone: the reward line under the name steps aside for the dhikr's text.
      expect(screen.queryByTestId('reward-name')).toBeNull();
      expect(screen.queryByTestId('kind-chip')).toBeNull();
    } finally {
      spy.mockRestore();
    }
  });

  it('on a tall phone the callout stays in the flow, under its button', async () => {
    const spy = jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 393, height: 852, scale: 2, fontScale: 1 });
    try {
      await renderWithApp(<AzkarScreen initialKind="m" />);
      await screen.findByTestId('azkar-screen');
      expect(screen.getByTestId('azkar-settings-callout')).toBeTruthy();
      expect(screen.queryByTestId('azkar-settings-callout-float')).toBeNull();
      expect(screen.getByTestId('reward-name')).toBeTruthy();
      expect(StyleSheet.flatten(screen.getByTestId('zikr-head').props.style).flexDirection).toBe('row');
    } finally {
      spy.mockRestore();
    }
  });

  it('from 640 dp the callout stays in the flow, so it never half-covers the name', async () => {
    const spy = jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 360, height: 640, scale: 2, fontScale: 1.3 });
    try {
      await renderWithApp(<AzkarScreen initialKind="m" />);
      await screen.findByTestId('azkar-screen');
      expect(screen.getByTestId('azkar-settings-callout')).toBeTruthy();
      expect(screen.queryByTestId('azkar-settings-callout-float')).toBeNull();
    } finally {
      spy.mockRestore();
    }
  });

  it('a short phone at normal text size keeps the reward line', async () => {
    const spy = jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 320, height: 568, scale: 2, fontScale: 1 });
    try {
      await renderWithApp(<AzkarScreen initialKind="m" />);
      await screen.findByTestId('azkar-screen');
      expect(screen.getByTestId('reward-name')).toBeTruthy();
      expect(screen.getByTestId('azkar-settings-callout-float')).toBeTruthy();
    } finally {
      spy.mockRestore();
    }
  });

  it('keeps the callout away once it was dismissed', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />, { settings: { ...DEFAULT_SETTINGS, azkarSettingsSeen: true } });
    await screen.findByTestId('azkar-screen');
    expect(screen.queryByTestId('azkar-settings-callout')).toBeNull();
    expect(screen.getByTestId('azkar-settings')).toBeTruthy();
  });

  it('taps lightly when a dhikr count completes, only if that vibration is on', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('tap-counter')); // the first dhikr is said once
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
  });

  it('stays still when the dhikr vibration is off', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />, {
      settings: { ...DEFAULT_SETTINGS, vibration: { ...DEFAULT_SETTINGS.vibration, zikrDone: false } },
    });
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('tap-counter'));
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  // A dhikr said several times: each count ticks lightly, the last one gives one firm pulse only.
  const many = AZKAR.findIndex((z) => z.repeat >= 3);
  const openAtMany = (vibration: Partial<typeof DEFAULT_SETTINGS.vibration> = {}) =>
    renderWithApp(<AzkarScreen initialKind="m" />, {
      settings: { ...DEFAULT_SETTINGS, vibration: { ...DEFAULT_SETTINGS.vibration, ...vibration } },
      progress: progressWith({ 'm:2026-11-19': AZKAR.map((z, i) => (i < many ? z.repeat : i === many ? z.repeat - 2 : 0)) }),
    });

  it('ticks lightly on a count and pulses once, not twice, when the dhikr completes', async () => {
    (Haptics.impactAsync as jest.Mock).mockClear();
    (Haptics.notificationAsync as jest.Mock).mockClear();
    await openAtMany();
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('tap-counter')); // one left after this
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenLastCalledWith('light');
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('tap-counter')); // completes it
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    // Moving on to the next dhikr adds no vibration of its own.
    await act(async () => {
      jest.advanceTimersByTime(ADVANCE_DELAY_MS + 50);
    });
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  it('keeps the counts still when the count vibration is off', async () => {
    (Haptics.impactAsync as jest.Mock).mockClear();
    (Haptics.notificationAsync as jest.Mock).mockClear();
    await openAtMany({ zikrCount: false });
    await screen.findByTestId('azkar-screen');
    await fireEvent.press(screen.getByTestId('tap-counter'));
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('tap-counter'));
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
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
    await renderWithApp(<AzkarScreen initialKind="m" />, { progress: progressWith({ 'm:2026-11-19': counts }) });
    const basmala = await screen.findByTestId('basmala');
    expect(basmala.props.children).toBe(BASMALA);
    expect(basmala.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ textAlign: 'center' })]));
    expect(String(screen.getByTestId('zikr-text').props.children).startsWith('قُلْ هُوَ')).toBe(true);
  });
});

describe('swipeable zikr card', () => {
  it('makes the zikr card draggable and keeps the arrows working', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />);
    const card = await screen.findByTestId('zikr-card');
    expect(card.props.onResponderMove).toEqual(expect.any(Function));
    const first = screen.getByTestId('zikr-title').props.children;
    await fireEvent.press(screen.getByTestId('next'));
    expect(screen.getByTestId('zikr-title').props.children).not.toBe(first);
    await fireEvent.press(screen.getByTestId('prev'));
    expect(screen.getByTestId('zikr-title').props.children).toBe(first);
  });
});

describe('tap-anywhere lock', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { shacklePath } = require('../../src/ui/components/LockToggle');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { LOCK_HINT_MS } = require('../../src/ui/screens/AzkarScreen');
  // A repeated zikr, so a tap shows up as a lower count.
  const repeated = AZKAR.findIndex((z) => z.repeat >= 3);
  const openAtRepeated = () => {
    const counts = AZKAR.map((z, i) => (i < repeated ? z.repeat : 0));
    return renderWithApp(<AzkarScreen initialKind="m" />, { progress: progressWith({ 'm:2026-11-19': counts }) });
  };
  const left = () => screen.getByTestId('remaining').props.children;
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('morphs the shackle: same commands, lifted and free on the left when open', () => {
    const closed = shacklePath(0);
    const open = shacklePath(1);
    expect(closed).toBe('M8 11 V7.5 C8 5.29 9.79 3.5 12 3.5 C14.21 3.5 16 5.29 16 7.5 V11');
    expect(open).toBe('M8 8 V5 C8 2.79 9.79 1 12 1 C14.21 1 16 2.79 16 5 V11');
    expect(shacklePath(0.5).replace(/[\d.]+/g, '#')).toBe(closed.replace(/[\d.]+/g, '#'));
    expect(shacklePath(0.5)).toBe('M8 9.5 V6.25 C8 4.04 9.79 2.25 12 2.25 C14.21 2.25 16 4.04 16 6.25 V11');
  });

  it('starts locked: tapping the card does not count, only the button does', async () => {
    await openAtRepeated();
    const lock = await screen.findByTestId('tap-lock');
    expect(lock.props.accessibilityState.checked).toBe(false);
    expect(screen.getByTestId('tap-lock-shackle').props.d).toBe(shacklePath(0));
    const before = left();
    await fireEvent.press(screen.getByTestId('zikr-card-tap'));
    expect(left()).toBe(before);
  });

  it('when open, a tap anywhere on the card counts like the button, and it is remembered', async () => {
    const { services } = await openAtRepeated();
    await fireEvent.press(await screen.findByTestId('tap-lock'));
    expect(screen.getByTestId('tap-lock').props.accessibilityState.checked).toBe(true);
    expect(services.saveSettings.mock.calls.at(-1)![0].tapAnywhere).toBe(true);
    expect(screen.getByTestId('tap-lock-hint').props.children).toBe('اضغط في أي مكان على البطاقة للعدّ');
    const before = left();
    await fireEvent.press(screen.getByTestId('zikr-card-tap'));
    expect(left()).not.toBe(before);
    await act(() => jest.advanceTimersByTime(LOCK_HINT_MS));
    expect(screen.queryByTestId('tap-lock-hint')).toBeNull();
    // Closing it again stops the card from counting.
    await fireEvent.press(screen.getByTestId('tap-lock'));
    expect(screen.getByTestId('tap-lock-hint').props.children).toBe('البطاقة لا تعدّ، العدّ من الزر فقط');
    const now = left();
    await fireEvent.press(screen.getByTestId('zikr-card-tap'));
    expect(left()).toBe(now);
  });

  it('keeps the text scrollable when the card counts: the scroll view is not inside a touchable', async () => {
    await openAtRepeated();
    await fireEvent.press(await screen.findByTestId('tap-lock'));
    // The text inside the scroll view counts too.
    const before = left();
    await fireEvent.press(screen.getByTestId('zikr-text-tap'));
    expect(left()).not.toBe(before);
    // No pressable wraps the scroll view (Android would then not scroll it).
    let p = screen.getByTestId('zikr-scroll').parent;
    while (p) {
      expect(p.props.testID).not.toBe('zikr-card-tap');
      expect(typeof p.props.onPress === 'function' && p.props.testID !== 'zikr-card').toBe(false);
      p = p.parent;
    }
  });
});

describe('azkar header countdown', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { computeDayTimes } = require('../../src/domain/prayerTimes');
  const times = computeDayTimes(new Date(2026, 10, 19, 12), DEFAULT_SETTINGS.location);
  const before = (kind: 'm' | 'e') => ({ ...DEFAULT_SETTINGS, reminders: { ...DEFAULT_SETTINGS.reminders, [kind]: { on: true, anchor: 'before', minutes: 20 } } });

  it('counts down to Maghrib in the evening header once the "before" reminder has started', async () => {
    await renderWithApp(<AzkarScreen initialKind="e" />, { now: new Date(times.maghrib.getTime() - 10 * 60000), settings: before('e') });
    const pill = await screen.findByTestId('azkar-time-left');
    expect(pill.props.accessibilityLabel).toContain('حتى المغرب');
    expect(String(screen.getByTestId('azkar-time-left-clock').props.children)).toMatch(/[٠-٩]/);
  });

  it('sits in the header only on wide phones (narrower ones and large text get their own row)', () => {
    // Tablets and the widest phones; since the header gained «إعدادات الأذكار» (5 Dec) a 412 dp phone gets its own row.
    expect(timeLeftInHeader(480, 1)).toBe(true);
    expect(timeLeftInHeader(412, 1)).toBe(false);
    expect(timeLeftInHeader(393, 1)).toBe(false);
    expect(timeLeftInHeader(360, 1)).toBe(false);
    expect(timeLeftInHeader(480, 1.3)).toBe(false);
  });

  it('ticks on the real second, whatever the counter does', async () => {
    jest.useFakeTimers();
    let nowMs = times.sunrise.getTime() - 10 * 60000;
    const step = async (ms: number) => {
      nowMs += ms;
      await act(() => jest.advanceTimersByTime(ms));
    };
    await renderWithApp(<AzkarScreen initialKind="m" />, { now: () => new Date(nowMs), settings: before('m') });
    await screen.findByTestId('azkar-time-left');
    const read = () => String(screen.getByTestId('azkar-time-left-clock').props.children);
    expect(read()).toBe('١٠:٠٠');
    // A tap 0.7 s in used to restart the timer, so the next second showed 0.7 s late.
    await step(700);
    await fireEvent.press(screen.getByTestId('tap-counter'));
    await step(400);
    expect(read()).toBe('٠٩:٥٨');
    await step(1000);
    expect(read()).toBe('٠٩:٥٧');
    jest.useRealTimers();
  });

  it('counts down to sunrise in the morning header', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />, { now: new Date(times.sunrise.getTime() - 10 * 60000), settings: before('m') });
    expect((await screen.findByTestId('azkar-time-left')).props.accessibilityLabel).toContain('حتى الشروق');
  });

  it('stays hidden on the other session, and before the reminder starts', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />, { now: new Date(times.maghrib.getTime() - 10 * 60000), settings: before('e') });
    await screen.findByTestId('zikr-title');
    expect(screen.queryByTestId('azkar-time-left')).toBeNull();
  });

  it('is hidden when there is still time before the reminder', async () => {
    await renderWithApp(<AzkarScreen initialKind="e" />, { now: new Date(times.maghrib.getTime() - 60 * 60000), settings: before('e') });
    await screen.findByTestId('zikr-title');
    expect(screen.queryByTestId('azkar-time-left')).toBeNull();
  });
});

describe('salawat alternative', () => {
  it('shows the short salawat, then the Ibrahimi salah under a rule', async () => {
    const index = AZKAR.findIndex((z) => z.kind === 'salawat');
    const counts = AZKAR.map((z, i) => (i < index ? z.repeat : 0));
    await renderWithApp(<AzkarScreen initialKind="m" />, { progress: progressWith({ 'm:2026-11-19': counts }) });
    expect(String((await screen.findByTestId('zikr-text')).props.children)).toBe('اللَّهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ.');
    expect(screen.getByTestId('zikr-alternative')).toBeTruthy();
    expect(screen.getByText('أو الصلاة الإبراهيمية، وثوابها أكبر:')).toBeTruthy();
    expect(screen.getByText(/كَمَا صَلَّيْتَ عَلَى سَيِّدِنَا إِبْرَاهِيمَ/)).toBeTruthy();
  });
});

describe('count direction', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { arrowPath, barHeights } = require('../../src/ui/components/CountDirectionToggle');
  const repeated = AZKAR.findIndex((z) => z.repeat >= 3);
  const openAtRepeated = () => {
    const counts = AZKAR.map((z, i) => (i < repeated ? z.repeat : 0));
    return renderWithApp(<AzkarScreen initialKind="m" />, { progress: progressWith({ 'm:2026-11-19': counts }) });
  };

  it('morphs the icon: bars step down then up, the arrow turns over', () => {
    expect(barHeights(0)).toEqual([13, 9, 5]);
    expect(barHeights(1)).toEqual([5, 9, 13]);
    expect(arrowPath(0)).toBe('M20 5 V19 M17 15 L20 19 L23 15');
    expect(arrowPath(1)).toBe('M20 19 V5 M17 9 L20 5 L23 9');
  });

  it('counts down by default, and counts up to the target once switched, remembering the choice', async () => {
    const { services } = await openAtRepeated();
    const total = AZKAR[repeated].repeat;
    const btn = await screen.findByTestId('count-direction');
    expect(btn.props.accessibilityState.checked).toBe(false);
    await fireEvent.press(screen.getByTestId('tap-counter'));
    const leftAfterOne = remainingText();
    await fireEvent.press(btn);
    expect(screen.getByTestId('count-direction').props.accessibilityState.checked).toBe(true);
    expect(services.saveSettings.mock.calls.at(-1)![0].countDirection).toBe('up');
    // Counting up: one done, out of the total.
    expect(remainingText()).not.toBe(leftAfterOne);
    expect(screen.getByText(new RegExp(`^من `))).toBeTruthy();
    expect(screen.getByTestId('tap-lock-hint').props.children).toBe('عدّ تصاعدي: يزيد الرقم حتى العدد المطلوب');
    await fireEvent.press(screen.getByTestId('count-direction'));
    expect(remainingText()).toBe(leftAfterOne);
    expect(total).toBeGreaterThan(1);
  });
});

describe('the line of the ticket (Mohamed, 27 Dec)', () => {
  it('sits at two thirds of the card above the counter, a little higher on a short one', () => {
    expect(seamAt(64, 386)).toBe(236); // 300 of 450
    expect(seamAt(64, 236)).toBe(101); // 165 of 300
    expect(seamAt(0, 0)).toBe(0);
  });

  it('is in the same place for every dhikr, and only a longer text pushes it down', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" />);
    await screen.findByTestId('azkar-screen');
    const layout = (id: string, height: number) => fireEvent(screen.getByTestId(id), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height } } });
    await layout('zikr-head', 64);
    await layout('zikr-scroll', 386);
    const at = () => StyleSheet.flatten(screen.getByTestId('zikr-upper').props.style);
    const first = at().minHeight;
    expect(first).toBeGreaterThan(200);
    for (let i = 0; i < 6; i++) {
      await fireEvent.press(screen.getByTestId('next'));
      expect(at().minHeight).toBe(first);
      expect(at().height).toBeUndefined();
    }
  });

  it('says nothing of an azkar being «not of the morning» (Mohamed, 27 Dec)', async () => {
    for (const id of ['z25', 'z26']) {
      const hidden = AZKAR.map((z) => z.id).filter((x) => x !== id && x !== 'z00');
      const { unmount } = await renderWithApp(<AzkarScreen initialKind="m" initialAt={AZKAR.findIndex((z) => z.id === id)} />, { settings: { ...DEFAULT_SETTINGS, onboarded: true, hidden } });
      await screen.findByTestId('azkar-screen');
      expect(screen.getByTestId('virtue-text').props.children).toBe(AZKAR.find((z) => z.id === id)!.virtue!.text);
      expect(screen.queryByTestId('zikr-notice')).toBeNull();
      expect(screen.queryByText(/ليس من أذكار/)).toBeNull();
      await unmount();
    }
  });
});
