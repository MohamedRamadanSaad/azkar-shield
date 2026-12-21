/** The sky picture moving softly to the next weather (board «weathericons», 21 Dec), and at once under reduced motion. */
import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { KIND_PARAMS } from '../../src/art/skyIcon';
import type { WeatherLook } from '../../src/domain/weather';
import { MORPH_MS, useSkyMorph } from '../../src/ui/useSkyMorph';

const SUN: WeatherLook = { kind: 'sun', night: false, dim: false };
const RAIN: WeatherLook = { kind: 'rain', night: false, dim: false };

describe('useSkyMorph', () => {
  afterEach(() => jest.useRealTimers());

  it('goes part by part from a bright sun to rain, then rests on the rain', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    jest.useFakeTimers();
    const { result, rerender } = await renderHook(({ look }: { look: WeatherLook }) => useSkyMorph(look), { initialProps: { look: SUN } });
    await act(async () => undefined);
    expect(result.current).toEqual(KIND_PARAMS.sun);
    await rerender({ look: RAIN });
    await act(async () => {
      jest.advanceTimersByTime(MORPH_MS * 0.4);
    });
    // Midway: the rays mostly gone, the cloud coming, no rain yet.
    expect(result.current.rays).toBeLessThan(0.5);
    expect(result.current.cloud).toBeGreaterThan(0);
    expect(result.current.rain).toBeLessThan(0.2);
    await act(async () => {
      jest.advanceTimersByTime(MORPH_MS);
    });
    expect(result.current).toEqual(KIND_PARAMS.rain);
  });

  it('shows the new sky at once under reduced motion', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const { result, rerender } = await renderHook(({ look }: { look: WeatherLook }) => useSkyMorph(look), { initialProps: { look: SUN } });
    await act(async () => undefined);
    await rerender({ look: RAIN });
    await act(async () => undefined);
    expect(result.current).toEqual(KIND_PARAMS.rain);
  });
});
