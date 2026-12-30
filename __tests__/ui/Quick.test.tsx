/** «وصول سريع», the misbaha's three, and «أذكار النوم» as he uses them (Mohamed, 30 Dec). */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { SLEEP_AZKAR, type SleepProgress } from '../../src/domain/sleepAzkar';
import { STORAGE_KEYS } from '../../src/services/storage';
import { AppShell } from '../../src/ui/AppShell';
import { takeBackStep } from '../../src/ui/backSteps';
import { ADVANCE_DELAY_MS } from '../../src/ui/screens/AzkarScreen';
import { SleepScreen } from '../../src/ui/screens/SleepScreen';
import { QuickAccess } from '../../src/ui/quick/QuickAccess';
import { ALL_SHOWN, at, renderWithApp } from '../helpers';

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success' },
  ImpactFeedbackStyle: { Light: 'light' },
}));
beforeEach(() => AsyncStorage.clear());
const press = (id: string) => act(async () => void fireEvent.press(screen.getByTestId(id)));
const shell = () => renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { now: at(22, 0) });
/** The bar tells where the misbaha stands, as on a phone. */
const lay = async () => {
  const box = (id: string, x: number, width: number, height = 60) => act(async () => void fireEvent(screen.getByTestId(id), 'layout', { nativeEvent: { layout: { x, y: 0, width, height } } }));
  await box('tab-bar', 0, 390, 78);
  await box('tab-misbaha', 140, 60);
};

describe('«وصول سريع»', () => {
  it('asks for a first favourite, adds what is chosen, opens it, and takes it away', async () => {
    const open = jest.fn();
    await renderWithApp(<QuickAccess onOpen={open} />, { now: at(22, 0) });
    expect(screen.getByText('أضف مفضلتك للوصول السريع')).toBeTruthy();
    expect(screen.queryByTestId('quick-edit')).toBeNull();
    await press('quick-add');
    await press('quick-row-sleep');
    expect(screen.getByTestId('quick-row-sleep').props.accessibilityState.checked).toBe(true);
    await act(async () => void fireEvent.changeText(screen.getByTestId('quick-search'), 'الكهف'));
    await press('quick-row-sura:18');
    await press('quick-done');
    expect(screen.getAllByTestId('quick-name').map((x) => x.props.children)).toEqual(['أذكار النوم', 'سورة الكهف']);
    await press('quick-sura:18');
    expect(open).toHaveBeenCalledWith({ k: 'sura:18' });
    await press('quick-edit');
    expect(screen.getByLabelText('إزالة أذكار النوم')).toBeTruthy();
    await press('quick-sleep');
    await press('quick-sura:18');
    expect(open).toHaveBeenCalledTimes(1);
    expect(screen.getByText('أضف مفضلتك للوصول السريع')).toBeTruthy();
  });

  it('stands on the home page and opens the page itself', async () => {
    const { services } = await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { now: at(22, 0), settings: { ...ALL_SHOWN, quick: [{ k: 'sleep' }, { k: 'hisn:26' }] } });
    expect(services).toBeTruthy();
    await press('quick-hisn:26');
    expect(screen.getByTestId('hisn-chapter')).toBeTruthy();
  });
});

describe('the misbaha’s button', () => {
  it('opens three over itself; back and a press beside them put them away', async () => {
    await shell();
    await lay();
    await press('tab-misbaha');
    expect(screen.getAllByTestId('beads-fan-label').map((x) => x.props.children)).toEqual(['أذكار النوم', 'المسبحة', 'ذكر من الحصن']);
    expect(screen.queryByTestId('misbaha-screen')).toBeNull();
    await act(async () => void takeBackStep());
    await waitFor(() => expect(screen.queryByTestId('beads-fan')).toBeNull());
    await press('tab-misbaha');
    await press('beads-fan-close');
    await waitFor(() => expect(screen.queryByTestId('beads-fan')).toBeNull());
  });

  it('pressed again, opens the misbaha', async () => {
    await shell();
    await lay();
    await press('tab-misbaha');
    await press('beads-fan-button');
    expect(await screen.findByTestId('misbaha-screen')).toBeTruthy();
  });

  it('opens the sleep azkar', async () => {
    await shell();
    await lay();
    await press('tab-misbaha');
    await press('beads-fan-sleep');
    expect(await screen.findByTestId('sleep-screen')).toBeTruthy();
    expect(screen.getByTestId('tab-misbaha').props.accessibilityState.selected).toBe(true);
    await press('top-back');
    expect(screen.queryByTestId('sleep-screen')).toBeNull();
  });

  it('brings a dhikr of the book to the misbaha with its count', async () => {
    await shell();
    await lay();
    await press('tab-misbaha');
    await press('beads-fan-hisn');
    await act(async () => void fireEvent.changeText(screen.getByTestId('beads-search'), 'حسبي الله'));
    const key = screen.getAllByTestId(/^beads-2[78]-\d+$/)[0].props.testID as string;
    await press(key);
    await waitFor(() => expect(String(screen.getByTestId('misbaha-text').props.children)).toMatch(/^حَسْبِيَ اللَّهُ/));
    await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.misbaha))!).items.at(-1)).toMatchObject({ target: 7, count: 0 }));
  });
});

describe('«أذكار النوم»', () => {
  const show = async (counts?: number[]) => {
    const save = jest.fn(async (_: SleepProgress) => undefined);
    const load = async () => ({ night: '2026-11-19', counts: counts ?? SLEEP_AZKAR.map(() => 0) });
    await renderWithApp(<SleepScreen onBack={jest.fn()} load={load} save={save} />, { now: at(22, 0) });
    return save;
  };
  const words = () => screen.getByTestId('sleep-arabic-text').props.children as string;

  it('counts each to its number, goes on to the next, and keeps what was said', async () => {
    jest.useFakeTimers();
    try {
      const save = await show();
      expect(words()).toBe(SLEEP_AZKAR[0].text);
      expect(screen.getByText('الذكر ١ من ١٥، أُنجز ٠')).toBeTruthy();
      for (let i = 0; i < 3; i++) await press('sleep-counter');
      expect(save.mock.calls.at(-1)![0].counts[0]).toBe(3);
      await act(async () => void jest.advanceTimersByTime(ADVANCE_DELAY_MS + 10));
      expect(words()).toBe(SLEEP_AZKAR[1].text);
      // The next tap in the pause before the third is counted on the third.
      await press('sleep-counter');
      await press('sleep-counter');
      expect(words()).toBe(SLEEP_AZKAR[2].text);
      expect(save.mock.calls.at(-1)![0].counts.slice(0, 3)).toEqual([3, 1, 1]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('opens where he stopped, moves by its numbers, and ends with its own page', async () => {
    const save = await show(SLEEP_AZKAR.map((z, i) => (i === 6 ? 0 : z.count)));
    expect(words()).toBe(SLEEP_AZKAR[6].text);
    await press('sleep-at-2');
    expect(words()).toBe(SLEEP_AZKAR[2].text);
    await press('sleep-at-6');
    await press('sleep-counter');
    expect(await screen.findByTestId('sleep-done')).toBeTruthy();
    await press('sleep-look');
    expect(words()).toBe(SLEEP_AZKAR[0].text);
    await press('sleep-again');
    expect(save.mock.calls.at(-1)![0].counts.every((n) => n === 0)).toBe(true);
  });
});
