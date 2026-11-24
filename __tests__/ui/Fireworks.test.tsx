import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { Fireworks, ROCKETS, SHOW_MS, SPARKS_PER_BURST, sparkVector } from '../../src/ui/components/Fireworks';

describe('Fireworks', () => {
  afterEach(() => jest.restoreAllMocks());

  it('spreads every burst evenly with a little gravity', () => {
    const v = Array.from({ length: SPARKS_PER_BURST }, (_, i) => sparkVector(i, 60));
    const meanX = v.reduce((a, p) => a + p.dx, 0) / v.length;
    const meanY = v.reduce((a, p) => a + p.dy, 0) / v.length;
    expect(Math.abs(meanX)).toBeLessThan(5);
    expect(meanY).toBeGreaterThan(10); // pulled down
    expect(ROCKETS).toHaveLength(3);
    expect(SHOW_MS).toBeLessThan(3500); // short and gentle
  });

  it('plays once, never catches touches, then removes itself', async () => {
    jest.useFakeTimers();
    const onDone = jest.fn();
    await render(<Fireworks onDone={onDone} />);
    const layer = screen.getByTestId('fireworks');
    expect(layer.props.pointerEvents).toBe('none');
    await act(async () => layer.props.onLayout({ nativeEvent: { layout: { width: 360, height: 600 } } }));
    await act(async () => {
      jest.advanceTimersByTime(SHOW_MS + 500);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('fireworks')).toBeNull();
    jest.useRealTimers();
  });

  it('is skipped when the system asks for reduced motion', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const onDone = jest.fn();
    await render(<Fireworks onDone={onDone} />);
    await act(async () => undefined);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('fireworks')).toBeNull();
  });
});
