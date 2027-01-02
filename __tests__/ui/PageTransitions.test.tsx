import { act, fireEvent, screen } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import { AppShell } from '../../src/ui/AppShell';
import { SCREEN_SHIFT } from '../../src/ui/motion';
import { renderWithApp } from '../helpers';

// Page transitions (Mohamed, 20 Dec, option «أ»): in Arabic a page opened comes from the left,
// back from the right; a tab only fades.
type Listener = Parameters<typeof BackHandler.addEventListener>[1];
let listeners: Listener[] = [];
beforeEach(() => {
  listeners = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, fn) => {
    listeners.push(fn);
    return { remove: () => { listeners = listeners.filter((l) => l !== fn); } };
  });
});
afterEach(() => jest.restoreAllMocks());
const pressBack = async () => {
  let handled = false;
  await act(async () => {
    for (let i = listeners.length - 1; i >= 0 && !handled; i--) handled = !!listeners[i]({} as never);
  });
  return handled;
};
const shell = () => renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
const startX = () => {
  const style = screen.getByTestId('screen-fade').props.style;
  const flat = Array.isArray(style) ? Object.assign({}, ...style.flat()) : style;
  return flat.transform[0].translateX as number;
};

describe('page transitions (option «أ»)', () => {
  it('a tab fades, a page opened slides from the left in Arabic, and back from the right', async () => {
    await shell();
    await screen.findByTestId('home-screen');
    await fireEvent.press(screen.getByTestId('tab-more'));
    await fireEvent.press(await screen.findByTestId('more-hisn'));
    await screen.findByTestId('hisn-row-1');
    await fireEvent.press(screen.getByTestId('hisn-row-1'));
    await screen.findByTestId('hisn-chapter');
    expect(startX()).toBe(-SCREEN_SHIFT);
    expect(await pressBack()).toBe(true);
    await screen.findByTestId('hisn-row-1');
    expect(startX()).toBe(SCREEN_SHIFT);
  });

  it('two quick moves end on the last page, and the phone back button still works', async () => {
    await shell();
    await screen.findByTestId('home-screen');
    await act(async () => {
      fireEvent.press(screen.getByTestId('tab-misbaha'));
      fireEvent.press(screen.getByTestId('tab-clips'));
    });
    expect(await screen.findByTestId('clips-screen')).toBeTruthy();
    expect(screen.getByTestId('tab-clips').props.accessibilityState.selected).toBe(true);
    expect(await pressBack()).toBe(true);
    expect(screen.getByTestId('tab-misbaha').props.accessibilityState.selected).toBe(true);
  });
});
