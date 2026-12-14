import { render, screen } from '@testing-library/react-native';
import { Animated, LayoutAnimation, Text } from 'react-native';
import { ScreenFade, SCREEN_MS, SCREEN_RISE, SOFT_MS, softLayout } from '../../src/ui/motion';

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

  it('opens a page faded and lowered, then runs it into place on the native driver', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    await render(
      <ScreenFade testID="page">
        <Text>محتوى</Text>
      </ScreenFade>,
    );
    expect(screen.getByText('محتوى')).toBeTruthy();
    const style = screen.getByTestId('page').props.style;
    const flat = Array.isArray(style) ? Object.assign({}, ...style.flat()) : style;
    expect(flat.opacity).toBe(0);
    expect(flat.transform[0].translateY).toBe(SCREEN_RISE);
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 1, duration: SCREEN_MS, useNativeDriver: true }));
    timing.mockRestore();
  });
});
