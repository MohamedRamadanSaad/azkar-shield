import { act, fireEvent, screen } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import { AppShell } from '../../src/ui/AppShell';
import { renderWithApp } from '../helpers';

// The phone's back button: the newest listener answers first, as on Android.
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

describe('the phone back button', () => {
  it('walks back through the pages opened, then leaves the app from home', async () => {
    await shell();
    await screen.findByTestId('home-screen');
    await fireEvent.press(screen.getByTestId('tab-more'));
    await fireEvent.press(await screen.findByTestId('more-hisn'));
    await fireEvent.press(await screen.findByTestId('hisn-row-1'));
    expect(await screen.findByTestId('hisn-chapter')).toBeTruthy();
    expect(await pressBack()).toBe(true);
    expect(await screen.findByTestId('hisn-row-1')).toBeTruthy();
    expect(await pressBack()).toBe(true);
    // «المزيد», where it was opened from, and then home alone.
    expect(await screen.findByTestId('more-sheet')).toBeTruthy();
    expect(await pressBack()).toBe(true);
    expect(await screen.findByTestId('home-screen')).toBeTruthy();
    expect(await pressBack()).toBe(false);
  });
  it('returns from a tab to the tab before it, not straight out of the app', async () => {
    await shell();
    await screen.findByTestId('home-screen');
    await fireEvent.press(screen.getByTestId('tab-misbaha'));
    await fireEvent.press(screen.getByTestId('tab-quran'));
    expect(await pressBack()).toBe(true);
    expect(screen.getByTestId('tab-misbaha').props.accessibilityState.selected).toBe(true);
  });
  it('agrees with the header arrow: after the arrow, back does not reopen the page left', async () => {
    await shell();
    await screen.findByTestId('home-screen');
    await fireEvent.press(screen.getByTestId('tab-more'));
    await fireEvent.press(screen.getByTestId('more-hadith'));
    await fireEvent.press(await screen.findByTestId('hadith-root-5'));
    await fireEvent.press(screen.getByTestId('top-back'));
    expect(await screen.findByTestId('hadith-tab-fav')).toBeTruthy();
    expect(await pressBack()).toBe(true);
    expect(await screen.findByTestId('home-screen')).toBeTruthy();
  });
});
