/** The home page tiles (Mohamed, 15 Dec, design أ): sections in a logical order, each tile opens its place. */
import { fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { AppShell } from '../../src/ui/AppShell';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { HomeScreen } from '../../src/ui/screens/HomeScreen';
import { at, renderWithApp } from '../helpers';

const home = (over: Partial<Parameters<typeof HomeScreen>[0]> = {}) => (
  <HomeScreen onOpenAzkar={jest.fn()} onOpenWird={jest.fn()} onOpenQuran={jest.fn()} onOpenSection={jest.fn()} {...over} />
);

describe('home tiles', () => {
  it('orders the page: now, the Quran, the books, then the prayer times', async () => {
    await renderWithApp(home(), { now: at(13) });
    const ids = ['home-sec-now', 'open-morning', 'home-sec-quran', 'home-continue', 'home-teach', 'home-wird', 'home-sec-books', 'home-tile-hisn', 'home-tile-nawawi', 'home-tile-riyadh', 'home-sec-times', 'prayer-row-fajr', 'shield-card'];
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

  it('lays the books two a row on a small phone and three a row on a wide one', async () => {
    const width = () => StyleSheet.flatten(screen.getByTestId('home-book-hisn').props.style)?.width;
    const spy = jest.spyOn(require('react-native'), 'useWindowDimensions');
    spy.mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 1 });
    const view = await renderWithApp(home(), { now: at(13) });
    expect(width()).toBe('48.3%');
    await view.unmount();
    spy.mockReturnValue({ width: 412, height: 915, scale: 2, fontScale: 1 });
    await renderWithApp(home(), { now: at(13) });
    expect(width()).toBe('31.4%');
    spy.mockRestore();
  });

  it('stands still when the phone asks for reduced motion, the ring and check already drawn', async () => {
    const spy = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await renderWithApp(home(), { now: at(13) });
    expect(await screen.findByTestId('tile-wird-ring')).toBeTruthy();
    expect(screen.getByTestId('tile-check')).toBeTruthy();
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
});
