import { render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, LayoutAnimation, Text } from 'react-native';
import { ScreenFade, SCREEN_MS, SCREEN_SHIFT, SOFT_MS, pageMoveOf, pageShift, softLayout } from '../../src/ui/motion';

const flatStyle = (testID: string) => {
  const style = screen.getByTestId(testID).props.style;
  return Array.isArray(style) ? Object.assign({}, ...style.flat()) : style;
};

describe('calm motion (Mohamed, 14 Dec)', () => {
  it('glides the next layout change for 260 ms, easing in and out', () => {
    const spy = jest.spyOn(LayoutAnimation, 'configureNext').mockImplementation(() => undefined);
    softLayout();
    expect(spy).toHaveBeenCalledTimes(1);
    const config = spy.mock.calls[0][0];
    expect(config.duration).toBe(SOFT_MS);
    expect(SOFT_MS).toBe(260);
    expect(config.update?.type).toBe('easeInEaseOut');
    spy.mockRestore();
  });

  it('opens a page faded and shifted, then runs it into place on the native driver in 240 ms', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    await render(
      <ScreenFade testID="page" move="forward" rtl>
        <Text>محتوى</Text>
      </ScreenFade>,
    );
    expect(screen.getByText('محتوى')).toBeTruthy();
    const flat = flatStyle('page');
    expect(flat.opacity).toBe(0);
    expect(flat.transform[0].translateX).toBe(-SCREEN_SHIFT);
    expect(SCREEN_MS).toBe(240);
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 1, duration: SCREEN_MS, useNativeDriver: true }));
    timing.mockRestore();
  });

  it('stays still when the phone asks for reduced motion: the slide is stopped and the page set in place', async () => {
    const reduce = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const real = Animated.timing;
    const runs: { stopped: boolean }[] = [];
    const timing = jest.spyOn(Animated, 'timing').mockImplementation((...args: Parameters<typeof Animated.timing>) => {
      const anim = real(...args);
      const run = { stopped: false };
      runs.push(run);
      return { ...anim, start: () => undefined, stop: () => { run.stopped = true; } };
    });
    const setValue = jest.spyOn(Animated.Value.prototype, 'setValue');
    await render(
      <ScreenFade testID="page" move="back">
        <Text>محتوى</Text>
      </ScreenFade>,
    );
    await new Promise((r) => setTimeout(r, 0));
    expect(runs.every((r) => r.stopped)).toBe(true);
    expect(setValue).toHaveBeenCalledWith(1);
    setValue.mockRestore();
    timing.mockRestore();
    reduce.mockRestore();
  });
});

describe('page moves (Mohamed, 20 Dec, option «أ»)', () => {
  const at = (n: number) => ({ history: Array.from({ length: n }, (_, i) => i) });

  it('a page opened slides forward, back slides the other way, and a tab or a finished page only fades', () => {
    expect(pageMoveOf(at(0), at(1))).toBe('forward');
    expect(pageMoveOf(at(2), at(1))).toBe('back');
    expect(pageMoveOf(at(1), at(2), 'tab')).toBe('fade');
    expect(pageMoveOf(at(1), at(1), 'replace')).toBe('fade');
    expect(pageMoveOf(at(0), at(0))).toBe('fade');
  });

  it('forward comes from the side text runs towards: the left in Arabic, the right otherwise', () => {
    expect(pageShift('forward', true)).toBe(-SCREEN_SHIFT);
    expect(pageShift('forward', false)).toBe(SCREEN_SHIFT);
    expect(pageShift('back', true)).toBe(SCREEN_SHIFT);
    expect(pageShift('back', false)).toBe(-SCREEN_SHIFT);
    expect(pageShift('fade', true)).toBe(0);
    expect(SCREEN_SHIFT).toBe(10);
  });
});
