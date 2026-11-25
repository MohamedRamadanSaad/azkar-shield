import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AppShell } from '../../src/ui/AppShell';
import { HomeScreen } from '../../src/ui/screens/HomeScreen';
import { at, fullBucket, progressWith, renderWithApp } from '../helpers';

describe('HomeScreen', () => {
  it('shows the next prayer with a countdown', async () => {
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: at(14, 6) });
    expect((await screen.findByTestId('next-name')).props.children).toBe('العصر');
    expect(screen.getByTestId('next-countdown').props.children).toBe('بعد ٣٨ دقيقة');
  });

  it('ticks a live h:mm:ss countdown to the next prayer', async () => {
    let t = at(14, 6);
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: () => t });
    const first = (await screen.findByTestId('next-clock')).props.children as string;
    expect(first).toMatch(/^٠:٣[٧٨]:[٠-٩]{2}$/);
    t = new Date(t.getTime() + 10 * 60000);
    await waitFor(() => expect(screen.getByTestId('next-clock').props.children).toMatch(/^٠:٢[٧٨]:/), { timeout: 2500 });
  });

  it('shows the place and the calculation method in the header', async () => {
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: at(13) });
    expect(await screen.findByText('الرياض، أم القرى')).toBeTruthy();
  });

  it('shows the morning shield during the day and the evening shield after Maghrib', async () => {
    const view = await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: at(13) });
    expect(await screen.findByText('درع الصباح')).toBeTruthy();
    await view.unmount();
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: at(18) });
    expect(await screen.findByText('درع المساء')).toBeTruthy();
  });

  it('fills the shield from saved progress', async () => {
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, {
      now: at(13),
      progress: progressWith({ 'm:2026-11-19': fullBucket() }),
    });
    expect(await screen.findByLabelText('الدرع مكتمل بنسبة ١٠٠ بالمئة')).toBeTruthy();
    expect(screen.getByText('اكتمل درعك، حفظك الله')).toBeTruthy();
  });

  it('opens the right azkar from the cards', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<HomeScreen onOpenAzkar={onOpen} />);
    await fireEvent.press(await screen.findByTestId('open-evening'));
    expect(onOpen).toHaveBeenCalledWith('e');
    await fireEvent.press(screen.getByTestId('shield-card'));
    expect(onOpen).toHaveBeenLastCalledWith('m');
    await fireEvent.press(screen.getByTestId('open-essentials'));
    expect(onOpen).toHaveBeenLastCalledWith('m', true);
  });
});

describe('AppShell', () => {
  it('opens the essentials straight from the home shortcut', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await fireEvent.press(await screen.findByTestId('open-essentials'));
    expect(screen.getByTestId('essential-filter').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('progress-label').props.children).toBe('الذكر ١ من ١٥، أُنجز ٠');
  });

  it('opens the evening azkar when its reminder is tapped', async () => {
    let open: ((k: 'm' | 'e') => void) | null = null;
    const azkarOpens = { subscribe: (cb: (k: 'm' | 'e') => void) => ((open = cb), () => undefined) };
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} azkarOpens={azkarOpens} />);
    await screen.findByTestId('home-screen');
    await act(async () => open!('e'));
    expect(screen.getByTestId('azkar-screen')).toBeTruthy();
    expect(screen.getByTestId('kind-e').props.accessibilityState.selected).toBe(true);
  });

  it('navigates between the five tabs and opens settings from the header', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    expect(await screen.findByTestId('home-screen')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tab-azkar'));
    expect(screen.getByTestId('azkar-screen')).toBeTruthy();
    expect(screen.getByTestId('tab-azkar').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('tab-stats'));
    expect(screen.getByTestId('stats-screen')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tab-qibla'));
    expect(screen.getByTestId('qibla-screen')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tab-calendar'));
    expect(screen.getByTestId('calendar-screen')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('open-settings'));
    expect(screen.getByTestId('settings-screen')).toBeTruthy();
    expect(screen.getByText('الإعدادات')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tab-home'));
    expect(screen.getByTestId('home-screen')).toBeTruthy();
  });

  it('switches the whole app to English (left to right) and to dark mode from the header', async () => {
    const { services } = await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('home-screen');
    await fireEvent.press(screen.getByTestId('toggle-language'));
    expect(await screen.findByText('Muslim Shield')).toBeTruthy();
    expect(screen.getByText('Next prayer')).toBeTruthy();
    expect(screen.getByTestId('tab-qibla').props.accessibilityLabel).toBe('Qibla');
    await fireEvent.press(screen.getByTestId('toggle-dark'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ language: 'en', appearance: 'dark' })));
  });
});

describe('reset rule, end to end', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('evening azkar said before Asr stay lit when the shield turns to the evening at Asr', async () => {
    let now = at(13, 30);
    const { services } = await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { now: () => now, tickMs: 1000 });
    await screen.findByTestId('home-screen');
    expect(screen.getByText('درع الصباح')).toBeTruthy();

    // Say the first evening zikr before Asr.
    await fireEvent.press(screen.getByTestId('open-evening'));
    await fireEvent.press(screen.getByTestId('tap-counter'));
    await fireEvent.press(screen.getByTestId('tab-home'));

    // Morning shield is still showing, untouched.
    expect(screen.getByLabelText('الدرع مكتمل بنسبة ٠ بالمئة')).toBeTruthy();

    // Asr comes: the shield switches to the evening and keeps that zikr lit.
    now = at(14, 45);
    await act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByText('درع المساء')).toBeTruthy();
    expect(screen.getByLabelText('الدرع مكتمل بنسبة ٣ بالمئة')).toBeTruthy();
    expect(screen.getByTestId('medal-0').props.accessibilityState.checked).toBe(true);

    // The widget was refreshed with the new session.
    const lastWidget = services.updateWidgets.mock.calls.at(-1)![0];
    expect(lastWidget.session.key).toBe('e:2026-11-19');
    expect(lastWidget.summary.doneCount).toBe(1);
  });

  it('morning progress disappears at Asr if no evening azkar were said', async () => {
    let now = at(10);
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, {
      now: () => now,
      tickMs: 1000,
      progress: progressWith({ 'm:2026-11-19': fullBucket() }),
    });
    expect(await screen.findByLabelText('الدرع مكتمل بنسبة ١٠٠ بالمئة')).toBeTruthy();
    now = at(14, 43);
    await act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByLabelText('الدرع مكتمل بنسبة ١٠٠ بالمئة')).toBeTruthy();
    now = at(14, 45);
    await act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByLabelText('الدرع مكتمل بنسبة ٠ بالمئة')).toBeTruthy();
  });
});

describe('settings icon', () => {
  it('is a gear with eight identical teeth around the centre', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { ICONS } = require('../../src/ui/components/Icon');
    const outline = (ICONS.settings as string).split('Z')[0];
    const pts = [...outline.matchAll(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g)].map((m) => [Number(m[1]) - 12, Number(m[2]) - 12]);
    expect(pts).toHaveLength(32);
    const rotate = ([x, y]: number[], deg: number) => {
      const a = (deg * Math.PI) / 180;
      return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    };
    // every point, turned by one tooth (45°), lands on the matching point of the next tooth
    pts.forEach((p, i) => {
      const [x, y] = rotate(p, 45);
      const q = pts[(i + 4) % 32];
      expect(Math.abs(x - q[0])).toBeLessThan(0.02);
      expect(Math.abs(y - q[1])).toBeLessThan(0.02);
    });
  });
});
