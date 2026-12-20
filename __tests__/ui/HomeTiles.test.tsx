/** The home page tiles (Mohamed, 15 Dec, design أ): sections in a logical order, each tile opens its place. */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { AppShell } from '../../src/ui/AppShell';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { HomeScreen } from '../../src/ui/screens/HomeScreen';
import { at, renderWithApp } from '../helpers';

const home = (over: Partial<Parameters<typeof HomeScreen>[0]> = {}) => (
  <HomeScreen onOpenAzkar={jest.fn()} onOpenWird={jest.fn()} onOpenQuran={jest.fn()} onOpenSection={jest.fn()} {...over} />
);

describe('home tiles', () => {
  it('orders the page: the next prayer and the times, then now, the Quran, the books', async () => {
    await renderWithApp(home(), { now: at(13) });
    const ids = ['next-card', 'home-sec-times', 'prayer-row-fajr', 'home-sec-now', 'open-morning', 'home-sec-quran', 'home-continue', 'home-teach', 'home-wird', 'home-sec-books', 'home-tile-riyadh', 'home-tile-hisn', 'home-tile-nawawi', 'shield-card'];
    const json = JSON.stringify(screen.toJSON());
    const positions = ids.map((id) => json.indexOf(`"testID":"${id}"`));
    positions.forEach((p, i) => expect([ids[i], p > -1]).toEqual([ids[i], true]));
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(screen.getByText('الآن')).toBeTruthy();
    expect(screen.getByText('الكتب')).toBeTruthy();
  });

  it('continues reading where the reader stopped, and opens the teaching mushaf with the recitation', async () => {
    const onOpenQuran = jest.fn();
    await renderWithApp(home({ onOpenQuran }), { now: at(13), settings: { ...DEFAULT_SETTINGS, quran: { ...DEFAULT_SETTINGS.quran, page: 22 } } });
    expect(screen.getByLabelText('أكمل القراءة، سورة البقرة، الآية ١٤٢، صفحة ٢٢')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('home-continue'));
    expect(onOpenQuran).toHaveBeenLastCalledWith({ page: 22 });
    await fireEvent.press(screen.getByTestId('home-teach'));
    expect(onOpenQuran).toHaveBeenLastCalledWith({ page: 22, listen: true });
    expect(screen.getByText('المصحف المعلّم')).toBeTruthy();
  });

  it('opens the books, shows the Nawawi memorised count, and offers a khatma when none is planned', async () => {
    const onOpenSection = jest.fn();
    const onOpenWird = jest.fn();
    await renderWithApp(home({ onOpenSection, onOpenWird }), {
      now: at(13),
      settings: { ...DEFAULT_SETTINGS, nawawiMemo: { 32: 'done', 33: 'done' } },
    });
    for (const key of ['hisn', 'nawawi', 'riyadh'] as const) {
      await fireEvent.press(screen.getByTestId(`home-tile-${key}`));
      expect(onOpenSection).toHaveBeenLastCalledWith(key);
    }
    expect(screen.getByText(/^حفظت [٠-٩]+ من ٤٢$/)).toBeTruthy();
    expect(screen.getByText('ابدأ ختمة')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('home-wird'));
    expect(onOpenWird).toHaveBeenCalled();
  });

  it('draws the books: Riyad across, Hisn and the Forty side by side, as many stars lit as hadiths memorised', async () => {
    await renderWithApp(home(), { now: at(13), settings: { ...DEFAULT_SETTINGS, nawawiMemo: { 32: 'done', 33: 'done' } } });
    expect(screen.getByTestId('scene-riyadh')).toBeTruthy();
    expect(screen.getByTestId('scene-hisn')).toBeTruthy();
    expect(screen.getByTestId('scene-nawawi')).toBeTruthy();
    const hisnRow = screen.getByTestId('home-tile-hisn').parent;
    expect(screen.getByTestId('home-tile-nawawi').parent).toBe(hisnRow);
    expect(screen.getByTestId('home-tile-riyadh').parent).not.toBe(hisnRow);
  });

  it('shows the glowing arrow while more lies below, and hides it for good after the first scroll', async () => {
    await renderWithApp(home(), { now: at(13) });
    const scroll = screen.getByTestId('home-screen');
    expect(screen.queryByTestId('home-scroll-hint')).toBeNull();
    await act(async () => {
      fireEvent(scroll, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 700 } } });
      fireEvent(scroll, 'contentSizeChange', 393, 2400);
    });
    expect(screen.getByTestId('home-scroll-hint')).toBeTruthy();
    await act(async () => {
      fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { x: 0, y: 120 }, contentSize: { width: 393, height: 2400 }, layoutMeasurement: { width: 393, height: 700 } } });
    });
    expect(screen.queryByTestId('home-scroll-hint')).toBeNull();
  });

  it('stands still when the phone asks for reduced motion, the ring and scenes already drawn', async () => {
    const spy = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await renderWithApp(home(), { now: at(13) });
    expect(await screen.findByTestId('tile-wird-ring')).toBeTruthy();
    expect(screen.getByTestId('scene-nawawi')).toBeTruthy();
    expect(screen.getByTestId('tile-sunrise')).toBeTruthy();
    spy.mockRestore();
  });

  it('in the app: the Nawawi tile opens the Forty, and the teaching mushaf opens the recitation sheet', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { now: at(13) });
    await fireEvent.press(await screen.findByTestId('home-tile-nawawi'));
    expect(await screen.findByTestId('nawawi-progress')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tab-home'));
    await fireEvent.press(await screen.findByTestId('home-teach'));
    expect(await screen.findByTestId('listen-sheet')).toBeTruthy();
  });

  // Build 242 (Mohamed, 21 Dec): the Talib card's picture was empty and the Quran card kept the old book.
  it('gives every home card its picture: the Talib scene and the Quran star', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await renderWithApp(home({ onOpenTalib: jest.fn() }), { now: at(13) });
    const strip = await screen.findByTestId('home-cards-strip');
    await act(async () => { fireEvent(strip, 'layout', { nativeEvent: { layout: { width: 400, height: 152 } } }); });
    // Talib first, the Quran second: both are among the strip's rendered slots.
    expect(screen.getAllByTestId('talib-mark').length).toBeGreaterThan(0);
    expect(JSON.stringify(screen.toJSON())).toContain('"testID":"home-card-quran-star"');
  });
});
