/** The home bell (Mohamed, 18 Dec, design ب): count, panel rows, and slow motion that stops under reduced motion. */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated } from 'react-native';
import { BADGE_FADE_MS, Bell, SWING_TIMES, type Warning } from '../../src/ui/components/HomeBell';
import { renderWithApp } from '../helpers';

const two = (a = jest.fn(), b = jest.fn()): Warning[] => [
  { key: 'azkar', title: 'لم تقرأ أذكار المساء بعد', action: 'اقرأها الآن', onPress: a },
  { key: 'talib', title: 'لم تُكمل درس «طالب العلم» اليوم', action: 'أكمله', onPress: b },
];

afterEach(() => jest.restoreAllMocks());

describe('HomeBell', () => {
  it('is not there with no warning', async () => {
    await renderWithApp(<Bell warnings={[]} />);
    expect(screen.queryByTestId('home-bell')).toBeNull();
  });

  it('counts the warnings on its red badge and in its label', async () => {
    await renderWithApp(<Bell warnings={two()} />);
    expect(screen.getByTestId('home-bell').props.accessibilityLabel).toBe('تذكير اليوم: ٢');
    expect(screen.getByText('٢')).toBeTruthy();
  });

  it('lists each warning under the bell, and each row does what its card did', async () => {
    const azkar = jest.fn();
    const talib = jest.fn();
    await renderWithApp(<Bell warnings={two(azkar, talib)} />);
    await fireEvent.press(screen.getByTestId('home-bell'));
    expect(screen.getByTestId('home-bell-panel')).toBeTruthy();
    expect(screen.getByText('أكمله')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('home-bell-row-talib'));
    expect(talib).toHaveBeenCalledTimes(1);
    expect(azkar).not.toHaveBeenCalled();
    expect(screen.queryByTestId('home-bell-panel')).toBeNull();
    await fireEvent.press(screen.getByTestId('home-bell'));
    await fireEvent.press(screen.getByTestId('home-bell-row-azkar'));
    expect(azkar).toHaveBeenCalledTimes(1);
  });

  it('fades the badge slowly, never a quick blink', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    await renderWithApp(<Bell warnings={two()} />);
    await act(async () => undefined);
    const fades = timing.mock.calls.filter(([, cfg]) => (cfg as Animated.TimingAnimationConfig).toValue === 0.35);
    expect(fades.length).toBeGreaterThan(0);
    expect((fades[0][1] as Animated.TimingAnimationConfig).duration).toBe(BADGE_FADE_MS / 2);
    expect(BADGE_FADE_MS).toBeGreaterThanOrEqual(2500);
    expect((fades[0][1] as Animated.TimingAnimationConfig).useNativeDriver).toBe(true);
  });

  it('stands still with a steady red badge under reduced motion', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const real = Animated.loop;
    const loops: { stopped: boolean }[] = [];
    jest.spyOn(Animated, 'loop').mockImplementation((...args: Parameters<typeof Animated.loop>) => {
      const anim = real(...args);
      const rec = { stopped: false };
      loops.push(rec);
      return { ...anim, stop: () => { rec.stopped = true; anim.stop(); } };
    });
    await renderWithApp(<Bell warnings={two()} />);
    await act(async () => undefined);
    await act(async () => undefined);
    // Whatever started before the setting was read has stopped, and nothing runs now.
    expect(loops.every((l) => l.stopped)).toBe(true);
    const style = [screen.getByTestId('home-bell-badge').props.style].flat(3).reduce((m, x) => ({ ...m, ...(x ?? {}) }), {} as Record<string, unknown>);
    expect(style.opacity).toBe(1);
    expect(style.backgroundColor).toBe('#D93025');
  });

  it('runs its slow loops when motion is allowed, and stops them when it goes away', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const real = Animated.loop;
    const loops: { stopped: boolean }[] = [];
    jest.spyOn(Animated, 'loop').mockImplementation((...args: Parameters<typeof Animated.loop>) => {
      const anim = real(...args);
      const rec = { stopped: false };
      loops.push(rec);
      return { ...anim, stop: () => { rec.stopped = true; anim.stop(); } };
    });
    const r = await renderWithApp(<Bell warnings={two()} />);
    await act(async () => undefined);
    expect(loops.some((l) => !l.stopped)).toBe(true);
    await act(async () => {
      await r.unmount();
    });
    expect(loops.every((l) => l.stopped)).toBe(true);
  });
  // Islamic review, 18 Dec: the bell swings twice on opening, then rests; only the badge keeps its slow fade.
  it('swings the bell a fixed number of times, while the badge fades on', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const real = Animated.loop;
    const iterations: (number | undefined)[] = [];
    jest.spyOn(Animated, 'loop').mockImplementation((...args: Parameters<typeof Animated.loop>) => {
      iterations.push(args[1]?.iterations);
      return real(...args);
    });
    await renderWithApp(<Bell warnings={two()} />);
    await act(async () => undefined);
    expect(iterations).toContain(SWING_TIMES);
    expect(iterations).toContain(undefined);
  });
});
