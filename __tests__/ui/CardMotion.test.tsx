/** The home cards' motion (Mohamed, 20 Dec, option ب): slow native loops that rest under reduced motion and in the background. */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, AppState, StyleSheet, Text, View, type AppStateStatus } from 'react-native';
import { BEAT_MS, MOTION_OF, STAR_TURN_MS } from '../../src/ui/components/CardMotion';
import { QUICK_EVERY_MS, QuickCarousel, type QuickCard } from '../../src/ui/components/QuickCarousel';
import { ringOf } from '../../src/domain/ring';
import { renderWithApp } from '../helpers';
import { useEffect, useState } from 'react';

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
    let x: Animated.Value | undefined;
    // Reckoned here, not by a phone.
    const event = Animated.event;
    jest.spyOn(Animated, 'event').mockImplementation((m, c) => event(m, { ...c, useNativeDriver: false } as never));
    const real = Animated.divide;
    jest.spyOn(Animated, 'divide').mockImplementation((v, by) => {
      x = v as Animated.Value;
      return real(v, by);
    });
    await renderWithApp(<QuickCarousel cards={[{ ...card('hisn'), color: '#0284C7' }, { ...card('wird'), color: '#15803D' }, card('qibla')]} />);
    await fireEvent(screen.getByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { width: 400, height: 152 } } });
    await act(async () => undefined);
    const ring = ringOf(3);
    // The phone's own scroll, in cards from the first; in Arabic it runs the other way.
    const to = (cards: number) => act(async () => x!.setValue((ring.length - 1 - ring.start - cards) * 358));
    const lit = (key: string) => StyleSheet.flatten(screen.getByTestId(`home-cards-lit-${key}`).props.style);
    const all = () => ['hisn', 'wird', 'qibla'].map((k) => Number(lit(k).opacity));
    expect(all()).toEqual([1, 0, 0]);
    expect(lit('wird').backgroundColor).toBe('#15803D');
    await to(0.5);
    expect(all().map((v) => Math.round(v * 100) / 100)).toEqual([0.5, 0.5, 0]);
    await to(1);
    expect(all()).toEqual([0, 1, 0]);
    // Past the last card it comes round to the first, and back before the first to the last.
    await to(3);
    expect(all()).toEqual([1, 0, 0]);
    await to(-1);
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

describe('the home cards go with the phone’s own scroll (31 Dec: slow, and once dead until the app was closed)', () => {
  const STEP = 390 - 52 + 10;
  const keys = ['quran', 'hisn', 'riyadh', 'qibla', 'stats'];
  const ring = ringOf(keys.length);
  const strip = async (open = jest.fn()) => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    await renderWithApp(<QuickCarousel cards={keys.map((k) => card(k, open))} />);
    await act(async () => void fireEvent(screen.getByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 152 } } }));
    await act(async () => undefined);
  };
  const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
  /** The phone scrolled to that many cards after the first (Arabic: from the other end). */
  const scrolled = (cards: number) => act(async () => void fireEvent.scroll(screen.getByTestId('home-cards-scroll'), { nativeEvent: { contentOffset: { x: (ring.length - 1 - ring.start - cards) * STEP, y: 0 } } }));
  const current = () => keys.find((k) => screen.queryByTestId(`home-card-${k}`));

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('is a native scroll, one card at a time', async () => {
    await strip();
    const p = screen.getByTestId('home-cards-scroll').props;
    expect(p).toMatchObject({ horizontal: true, snapToInterval: STEP, disableIntervalMomentum: true, contentOffset: { x: (ring.length - 1 - ring.start) * STEP } });
  });

  it('makes each card once: five hundred swipes make none, and it still answers', async () => {
    const made = jest.fn();
    const Art = () => {
      useEffect(() => void made(), []);
      return null;
    };
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    await renderWithApp(<QuickCarousel cards={keys.map((k) => ({ ...card(k), art: <Art /> }))} />);
    await act(async () => void fireEvent(screen.getByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 152 } } }));
    expect(made).toHaveBeenCalledTimes(5);
    for (let i = 1; i <= 500; i++) {
      await scrolled((i % 90) - 45);
      if (i % 5 === 0) await wait(200);
    }
    await wait(200);
    expect(made).toHaveBeenCalledTimes(5);
    await scrolled(2);
    await wait(200);
    expect(current()).toBe('riyadh');
  });

  it('draws nothing while it moves, and says which card is on view once it rests', async () => {
    await strip();
    await scrolled(0.6);
    await scrolled(1);
    expect(current()).toBe('quran');
    await wait(200);
    expect(current()).toBe('hisn');
    await scrolled(-1);
    await wait(200);
    expect(current()).toBe('stats');
  });

  it('goes on by itself from where a finger left it, not while touched, nor while the app is away', async () => {
    await strip();
    await scrolled(3);
    await act(async () => void fireEvent(screen.getByTestId('home-cards-scroll'), 'scrollBeginDrag'));
    await wait(QUICK_EVERY_MS);
    expect(current()).toBe('qibla');
    const was = AppState.currentState;
    (AppState as { currentState: unknown }).currentState = 'background';
    await wait(QUICK_EVERY_MS * 4);
    expect(current()).toBe('qibla');
    (AppState as { currentState: unknown }).currentState = was;
  });

  it('a card opens what it opens now, not what it did when it was made', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const old = jest.fn();
    const fresh = jest.fn();
    let change: () => void = () => undefined;
    const Page = () => {
      const [open, setOpen] = useState(() => old);
      change = () => setOpen(() => fresh);
      return <QuickCarousel cards={keys.map((k) => card(k, open))} />;
    };
    await renderWithApp(<Page />);
    await act(async () => void fireEvent(screen.getByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 152 } } }));
    await act(async () => change());
    await act(async () => void fireEvent.press(screen.getByTestId('home-card-quran')));
    expect(old).not.toHaveBeenCalled();
    expect(fresh).toHaveBeenCalledTimes(1);
  });
});
