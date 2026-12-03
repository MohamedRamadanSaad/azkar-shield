/**
 * A recitation started on al-Fatiha with the default settings («إلى نهاية المصحف») plays on
 * into al-Baqarah: the real queue port drives a fake native playlist through every status the
 * phone sends, and the open mushaf follows to page 2 without an error.
 */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { listenController } from '../../src/services/quranListen';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { renderWithApp } from '../helpers';

type Status = { currentIndex: number; trackCount: number; duration: number; isLoaded: boolean; didJustFinish: boolean; playing: boolean };
const fake = {
  listener: null as ((s: Status) => void) | null,
  sources: [] as { uri: string }[],
  calls: [] as string[],
};

jest.mock('expo-audio', () => ({
  createAudioPlayer: () => ({ play: jest.fn(), pause: jest.fn(), remove: jest.fn(), addListener: () => ({ remove: jest.fn() }), replace: jest.fn() }),
  createAudioPlaylist: ({ sources }: { sources: { uri: string }[] }) => {
    fake.sources = [...sources];
    return {
      play: () => fake.calls.push('play'),
      pause: () => fake.calls.push('pause'),
      add: (s: { uri: string }) => fake.sources.push(s),
      insert: (s: { uri: string }, i: number) => fake.sources.splice(i, 0, s),
      skipTo: jest.fn(),
      addListener: (_: string, fn: (s: Status) => void) => {
        fake.listener = fn;
        return { remove: () => (fake.listener = null) };
      },
      setActiveForLockScreen: jest.fn(),
      updateLockScreenMetadata: jest.fn(),
      clearLockScreenControls: jest.fn(),
      release: () => fake.calls.push('release'),
      get isLoaded() {
        return true;
      },
      get trackCount() {
        return fake.sources.length;
      },
    };
  },
  setAudioModeAsync: () => Promise.resolve(),
}));

const layout = async () => fireEvent(await screen.findByTestId('mushaf-view'), 'layout', { nativeEvent: { layout: { width: 400, height: 760 } } });
const emit = async (s: Partial<Status>) =>
  act(async () => {
    fake.listener?.({ currentIndex: 0, trackCount: fake.sources.length, duration: 0, isLoaded: true, didJustFinish: false, playing: true, ...s });
  });

// Fake timers: the 20 s no-sound watch and the app's minute tick never outlive the test.
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

// LOOK: the same run in the plain look is ListenCrossingPlain.test.tsx (its own module registry,
// since the player is one for the app's whole run).
const LOOK = (process.env.MUSHAF_LOOK as 'green' | 'plain' | undefined) ?? 'green';
it(`plays on from al-Fatiha into al-Baqarah and follows to page 2 (${LOOK} look)`, async () => {
  const look = LOOK;
  const errors = jest.spyOn(console, 'error');
  await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: { ...DEFAULT_SETTINGS, quran: { ...DEFAULT_SETTINGS.quran, look } } });
  await layout();
  await fireEvent.press(screen.getAllByTestId('ayah-0')[0]);
  await fireEvent.press(await screen.findByTestId('menu-listen'));
  await fireEvent.press(await screen.findByTestId('listen-start'));
  await act(async () => {
    await Promise.resolve();
  });
  expect(fake.listener).not.toBeNull();
  // Each ayah: starts, its length becomes known, it finishes.
  for (let i = 0; i < 12; i++) {
    await emit({ currentIndex: i, isLoaded: false });
    await emit({ currentIndex: i, duration: 3 });
    await emit({ currentIndex: i, duration: 3, didJustFinish: true });
  }
  expect(fake.calls).not.toContain('release');
  expect(fake.sources.length).toBeGreaterThan(12);
  expect(screen.getByTestId('mushaf-sura').props.children).toBe('سورة البقرة');
  expect(errors).not.toHaveBeenCalled();
  act(() => listenController().stop());
});
