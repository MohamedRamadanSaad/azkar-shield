/** The home cards' motion (Mohamed, 20 Dec, option ب): slow native loops that rest under reduced motion and in the background. */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, AppState, StyleSheet, Text, View, type AppStateStatus } from 'react-native';
import { BEAT_MS, MOTION_OF, STAR_TURN_MS } from '../../src/ui/components/CardMotion';
import { QUICK_EVERY_MS, QuickCarousel, type QuickCard } from '../../src/ui/components/QuickCarousel';
import { renderWithApp } from '../helpers';

const card = (key: string, onOpen = jest.fn()): QuickCard => ({ key, title: key, sub: 'sub', color: '#047857', art: <Text>art</Text>, onOpen });

/** Records every loop started, the timing it repeats, and whether it was stopped. */
function watchLoops() {
  const realLoop = Animated.loop;
  const realTiming = Animated.timing;
  const configs = new WeakMap<object, Animated.TimingAnimationConfig>();
  jest.spyOn(Animated, 'timing').mockImplementation((value, cfg) => {
    const anim = realTiming(value, cfg);
    configs.set(anim, cfg);
    return anim;
  });
  const loops: { ms?: number; native?: boolean; stopped: boolean }[] = [];
  jest.spyOn(Animated, 'loop').mockImplementation((anim, cfg) => {
    const timing = configs.get(anim);
    const rec = { ms: timing?.duration, native: timing?.useNativeDriver, stopped: false };
    loops.push(rec);
    const made = realLoop(anim, cfg);
    return { ...made, stop: () => { rec.stopped = true; made.stop(); } };
  });
  return loops;
}

afterEach(() => jest.restoreAllMocks());

describe('Home card motion', () => {
  it('turns the star and beats the pictures on two shared native loops', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const loops = watchLoops();
    await renderWithApp(<QuickCarousel cards={[card('quran'), card('hisn'), card('qibla')]} />);
    await act(async () => undefined);
    const running = loops.filter((l) => !l.stopped);
    expect(running.map((l) => l.ms)).toEqual(expect.arrayContaining([BEAT_MS, STAR_TURN_MS]));
    expect(running.every((l) => l.native)).toBe(true);
  });

  it('rests under reduced motion', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const loops = watchLoops();
    await renderWithApp(<QuickCarousel cards={[card('quran'), card('hisn')]} />);
    await act(async () => undefined);
    await act(async () => undefined);
    expect(loops.every((l) => l.stopped)).toBe(true);
  });

  it('pauses in the background and goes on when the app comes back', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    let change: ((s: AppStateStatus) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, fn) => {
      change = fn as (s: AppStateStatus) => void;
      return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
    const loops = watchLoops();
    await renderWithApp(<QuickCarousel cards={[card('quran'), card('hisn')]} />);
    await act(async () => undefined);
    expect(loops.some((l) => !l.stopped)).toBe(true);
    await act(async () => change?.('background'));
    expect(loops.every((l) => l.stopped)).toBe(true);
    await act(async () => change?.('active'));
    expect(loops.some((l) => !l.stopped)).toBe(true);
  });

  it('stops when the home screen goes', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const loops = watchLoops();
    const r = await renderWithApp(<QuickCarousel cards={[card('quran'), card('hisn')]} />);
    await act(async () => undefined);
    await act(async () => {
      await r.unmount();
    });
    expect(loops.every((l) => l.stopped)).toBe(true);
  });

  it('draws the dots from the place of the cards themselves, all the way through a move (Mohamed, 26 and 30 Dec)', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    // A move that never ends, so its middle can be looked at.
    let place: Animated.Value | undefined;
    const real = Animated.timing;
    jest.spyOn(Animated, 'timing').mockImplementation((v, cfg) => {
      if (cfg.duration !== 520) return real(v, cfg);
      place = v as Animated.Value;
      return { start: jest.fn(), stop: jest.fn(), reset: jest.fn() } as never;
    });
    const every = jest.spyOn(global, 'setInterval');
    await renderWithApp(<QuickCarousel cards={[{ ...card('hisn'), color: '#0284C7' }, { ...card('wird'), color: '#15803D' }, card('qibla')]} />);
    await fireEvent(screen.getByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { width: 400, height: 152 } } });
    await act(async () => undefined);
    const lit = (key: string) => StyleSheet.flatten(screen.getByTestId(`home-cards-lit-${key}`).props.style);
    const all = () => ['hisn', 'wird', 'qibla'].map((k) => Number(lit(k).opacity));
    expect(all()).toEqual([1, 0, 0]);
    expect(lit('wird').backgroundColor).toBe('#15803D');
    const next = every.mock.calls.filter(([, ms]) => ms === QUICK_EVERY_MS).at(-1)![0] as () => void;
    await act(async () => next());
    await act(async () => place!.setValue(0.5));
    expect(all()).toEqual([0.5, 0.5, 0]);
    await act(async () => place!.setValue(1));
    expect(all()).toEqual([0, 1, 0]);
    // Past the last card it comes round to the first, and back before the first to the last.
    await act(async () => place!.setValue(3));
    expect(all()).toEqual([1, 0, 0]);
    await act(async () => place!.setValue(-1));
    expect(all()).toEqual([0, 0, 1]);
  });

  it('keeps each card a button that opens its section', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const open = jest.fn();
    await renderWithApp(<QuickCarousel cards={[card('quran', open), card('hisn')]} />);
    await fireEvent(screen.getByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { width: 400, height: 152 } } });
    expect(screen.getByTestId('home-card-quran-backdrop')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('home-card-quran'));
    expect(open).toHaveBeenCalled();
  });

  // Build 242 (Mohamed, 21 Dec): the Talib picture, drawn with absoluteFill, was 0×0 inside the moving box.
  it('gives a picture drawn to fill its box the whole art square to fill', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const filled: QuickCard = { ...card('talib'), art: <View testID="filled-art" style={StyleSheet.absoluteFill} /> };
    await renderWithApp(<QuickCarousel cards={[filled, card('hisn')]} />);
    await fireEvent(screen.getByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { width: 400, height: 152 } } });
    const box = screen.getAllByTestId('filled-art')[0].parent;
    const style = StyleSheet.flatten(box?.props.style);
    expect(style).toEqual(expect.objectContaining({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }));
  });

  it('gives every home card a motion that fits it', () => {
    for (const key of ['tasmee', 'talib', 'quran', 'riyadh', 'hadith', 'hisn', 'wird', 'calendar', 'stats', 'qibla']) expect(MOTION_OF[key]).toBeDefined();
  });
});
