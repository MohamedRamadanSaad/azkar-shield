/** «الإعلان المتحرك» on home (Mohamed, 2 Jan, design أ): he comes once for what is new, and the line stays until it is read. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Linking } from 'react-native';
import { decor as store } from '../../src/services/decor';
import { lettersStore } from '../../src/services/letters';
import { AppShell } from '../../src/ui/AppShell';
import { ENTER_AFTER_MS } from '../../src/ui/stage/useStage';
import * as spots from '../../src/ui/tour/spots';
import { ALL_SHOWN, at, renderWithApp } from '../helpers';

const press = (id: string) => act(async () => void fireEvent.press(screen.getByTestId(id)));
const wait = (ms: number) => act(() => new Promise<void>((ok) => setTimeout(ok, ms)));
const shell = <AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />;
const STAGE = { on: true, who: 'all', source: 'letter', bell: true, mail: true, spread: true, line: true, walk: 'fast', pace: 'usual', times: 'daily', when: 'always' };
const letter = (id: number) => ({ id, title: `مقال ${id}`, body: [{ k: 'p', s: 1, c: 0, a: 0, t: [['كلام المقال', 0]] }], cover: 0, at: '2027-01-01T08:00:00Z', words: [0, 0, 0, 0], opens: 1, avg: 0 });
const site = (stage: object | null, letters = [letter(7)]) => {
  global.fetch = jest.fn(async (url: string) => {
    const x = String(url).endsWith('/api/decor') ? { decor: { on: false }, stage } : String(url).includes('/api/letters') ? { letters, more: false, coming: [] } : null;
    return x ? { ok: true, json: async () => x } : Promise.reject(new Error('offline'));
  }) as never;
};
const real = global.fetch;
beforeEach(async () => {
  await AsyncStorage.clear();
  store.reset();
  lettersStore.reset();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  jest.spyOn(spots, 'measureNode').mockResolvedValue({ x: 0, y: 0, w: 390, h: 800 });
  jest.spyOn(spots, 'measureSpot').mockImplementation(async (id) => (id === 'home-mail' ? { x: 124, y: 20, w: 44, h: 44 } : id === 'home-bell' ? { x: 72, y: 20, w: 44, h: 44 } : null));
});
afterEach(() => {
  jest.restoreAllMocks();
  global.fetch = real;
});
const open = async (stage: object | null = STAGE, letters?: ReturnType<typeof letter>[]) => {
  site(stage, letters);
  await renderWithApp(shell, { settings: { ...ALL_SHOWN } });
  await act(async () => void (await lettersStore.refresh(true, '')));
};

it('comes in for a new article, once in the day, and its line opens it; read, the line goes', async () => {
  await open();
  await waitFor(() => expect(screen.getByTestId('stage-walker', { includeHiddenElements: true })).toBeTruthy(), { timeout: ENTER_AFTER_MS + 2000 });
  expect(screen.getByTestId('stage-message').props.accessibilityLabel).toMatch(/^مقال جديد: مقال 7\nتذكير اليوم: .+/);
  // The words that point at the mail step aside for him.
  expect(screen.queryByTestId('home-mail-pointer')).toBeNull();
  expect(JSON.parse((await AsyncStorage.getItem('decor.staged'))!).ids).toEqual(['l:7', 'b:azkar']);
  // He left for another page and came back: the line is in its row, and he does not come again.
  await press('tab-clips');
  expect(screen.queryByTestId('stage-walker', { includeHiddenElements: true })).toBeNull();
  await press('tab-home');
  await waitFor(() => expect(screen.getByTestId('stage-line')).toBeTruthy());
  await wait(ENTER_AFTER_MS + 300);
  expect(screen.queryByTestId('stage-walker', { includeHiddenElements: true })).toBeNull();
  await press('stage-line');
  await waitFor(() => expect(screen.getByTestId('letter-screen')).toBeTruthy());
  await press('letter-back');
  await waitFor(() => expect(screen.getByTestId('tab-home')).toBeTruthy());
  expect(screen.queryByTestId('stage-line')).toBeNull();
});

it('under «تقليل الحركة» the line stands at once, with his own words and their link', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const url = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await open({ ...STAGE, source: 'words', title: 'مسابقة', text: 'تبدأ أول رمضان', link: 'https://sabil-elmomneen.org/x' });
  await waitFor(() => expect(screen.getByTestId('stage-line').props.accessibilityLabel).toBe('مسابقة: تبدأ أول رمضان'));
  await wait(ENTER_AFTER_MS + 300);
  expect(screen.queryByTestId('stage-walker', { includeHiddenElements: true })).toBeNull();
  await press('stage-line');
  expect(url).toHaveBeenCalledWith('https://sabil-elmomneen.org/x');
});

it('for the test builds alone, nobody else sees him', async () => {
  await open({ ...STAGE, who: 'test' });
  await wait(ENTER_AFTER_MS + 500);
  expect(screen.queryByTestId('stage-walker', { includeHiddenElements: true })).toBeNull();
  expect(screen.queryByTestId('stage-line')).toBeNull();
});

const walker = () => screen.queryByTestId('stage-walker', { includeHiddenElements: true });

it('with nothing said of him on the site he comes by himself, and again an hour later for what is not opened (Mohamed, 2 Jan)', async () => {
  const told = (ago: number) => AsyncStorage.setItem('decor.staged', JSON.stringify({ at: at(13, 0).getTime() - ago, opening: 'x', ids: ['l:7', 'b:azkar'] }));
  await told(61 * 60_000);
  await open(null);
  await waitFor(() => expect(walker()).toBeTruthy(), { timeout: ENTER_AFTER_MS + 2000 });
  await screen.unmount();
  store.reset();
  lettersStore.reset();
  await told(20 * 60_000);
  await open(null);
  await wait(ENTER_AFTER_MS + 500);
  expect(walker()).toBeNull();
  expect(screen.getByTestId('stage-line')).toBeTruthy();
});

it('tells of the bell’s reminder alone too: his message opens the bell, and no line stays', async () => {
  await open(null, []);
  await waitFor(() => expect(walker()).toBeTruthy(), { timeout: ENTER_AFTER_MS + 2000 });
  expect(screen.getByTestId('stage-message').props.accessibilityLabel).toMatch(/^تذكير اليوم\n.+/);
  expect(screen.queryByTestId('home-bell-panel')).toBeNull();
  await press('stage-message');
  expect(screen.getByTestId('home-bell-panel')).toBeTruthy();
  expect(screen.queryByTestId('stage-line')).toBeNull();
});
