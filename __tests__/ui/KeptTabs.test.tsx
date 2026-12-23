/** The tab pages stay built and are only hidden (Mohamed, 23 Dec: «لسه مشكلة التهنيجة موجودة»). */
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Text } from 'react-native';
import { AppShell } from '../../src/ui/AppShell';
import { deferral } from '../../src/ui/deferred';
import { KEPT_TABS, WARM_AFTER_MS, WARM_EVERY_MS } from '../../src/ui/shell/KeptTabs';
import { HeldApp, HOLD_MS, useApp } from '../../src/state/AppState';
import { renderWithApp } from '../helpers';

let homeMounts = 0;
let homeDraws = 0;
jest.mock('../../src/ui/screens/HomeScreen', () => {
  const real = jest.requireActual('../../src/ui/screens/HomeScreen');
  const R = jest.requireActual('react');
  return {
    ...real,
    HomeScreen: (p: object) => {
      homeDraws += 1;
      R.useState(() => (homeMounts += 1));
      return R.createElement(real.HomeScreen, p);
    },
  };
});

const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const open = async () => {
  const r = await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
  await screen.findByTestId('home-screen');
  return r;
};

describe('the tab pages', () => {
  beforeEach(() => {
    homeMounts = 0;
    homeDraws = 0;
    deferral.on = true;
  });
  afterEach(() => {
    deferral.on = false;
  });

  it('home is built once: back on its tab it is only shown again', async () => {
    await open();
    await wait(100);
    for (const k of ['quran', 'hisn', 'misbaha']) {
      await fireEvent.press(screen.getByTestId(`tab-${k}`));
      const before = homeDraws;
      await fireEvent.press(screen.getByTestId('tab-home'));
      expect(homeDraws).toBe(before);
    }
    expect(homeMounts).toBe(1);
    expect(screen.getByTestId('home-screen')).toBeTruthy();
  });

  it('prepares the tabs not opened yet while the phone is idle', async () => {
    await open();
    expect(screen.queryByTestId('quran-index', { includeHiddenElements: true })).toBeNull();
    await wait(WARM_AFTER_MS + WARM_EVERY_MS * KEPT_TABS.length + 300);
    // Home stays the page shown, and the others open without a word missing.
    expect(screen.getByTestId('home-screen')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tab-quran'));
    expect(screen.getByTestId('quran-index')).toBeTruthy();
  }, 15000);

  it('keeps where the misbaha was, and a page left closes its sheets', async () => {
    await open();
    await fireEvent.press(await screen.findByTestId('prayer-row-asr'));
    await waitFor(() => expect(screen.getAllByTestId(/prayer-sheet/).length).toBeGreaterThan(0));
    await fireEvent.press(screen.getByTestId('tab-misbaha'));
    await wait(100);
    await fireEvent.press(await screen.findByTestId('misbaha-next'));
    const at = JSON.stringify(screen.getByTestId('misbaha-position').props.accessibilityLabel);
    await fireEvent.press(screen.getByTestId('tab-home'));
    await wait(100);
    expect(screen.queryByTestId('prayer-sheet')).toBeNull();
    await fireEvent.press(screen.getByTestId('tab-misbaha'));
    expect(JSON.stringify(screen.getByTestId('misbaha-position').props.accessibilityLabel)).toBe(at);
  });
});

it('a hidden page takes changes in once things are quiet, a shown one at once', async () => {
  const seen: { on: string[]; off: string[] } = { on: [], off: [] };
  const Probe = ({ list }: { list: string[] }) => {
    const { settings } = useApp();
    useEffect(() => void list.push(settings.appearance));
    return null;
  };
  const Flip = () => {
    const { updateSettings } = useApp();
    return <Text testID="flip" onPress={() => updateSettings((s) => ({ ...s, appearance: 'dark' }))}>x</Text>;
  };
  await renderWithApp(
    <>
      <Flip />
      <HeldApp active><Probe list={seen.on} /></HeldApp>
      <HeldApp active={false}><Probe list={seen.off} /></HeldApp>
    </>,
  );
  await fireEvent.press(await screen.findByTestId('flip'));
  expect(seen.on.at(-1)).toBe('dark');
  expect(seen.off).not.toContain('dark');
  await wait(HOLD_MS + 100);
  expect(seen.off.at(-1)).toBe('dark');
});
