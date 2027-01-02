import { StyleSheet } from 'react-native';
/** The occasion's bunting, its celebration and the moving words (Mohamed, 1 Jan: ج, then ب, and the lantern brings it back). */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { LANGS } from '../../src/domain/settings';
import { DECOR_TEXT } from '../../src/i18n/decor';
import { decor as store } from '../../src/services/decor';
import { AppShell } from '../../src/ui/AppShell';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import { placesOn } from '../../src/ui/decor/Bunting';
import { ALL_SHOWN, renderWithApp } from '../helpers';

const wait = (ms: number) => act(() => new Promise<void>((ok) => setTimeout(ok, ms)));
const press = (id: string) => act(async () => void fireEvent.press(screen.getByTestId(id)));
const shell = <AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />;
const DECOR = { on: true, shape: 'khayamiya', motion: 'breeze', party: 'daily', sky: true, when: 'always', from: null, to: null };
const WORDS = { on: true, text: 'كل عام وأنتم بخير', motion: 'pass', color: 1, when: 'always', from: null, to: null };
const site = (x: unknown) => {
  global.fetch = jest.fn(async (url: string) => (String(url).endsWith('/api/decor') ? { ok: true, json: async () => x } : Promise.reject(new Error('offline')))) as never;
};
const real = global.fetch;
beforeEach(async () => {
  await AsyncStorage.clear();
  store.reset();
});
afterEach(() => {
  global.fetch = real;
});

it('the day’s first opening has the celebration, then the bunting stays; the lantern brings it back', async () => {
  site({ decor: DECOR });
  await renderWithApp(shell, { settings: { ...ALL_SHOWN } });
  await waitFor(() => expect(screen.getByTestId('decor-strip')).toBeTruthy());
  await waitFor(() => expect(screen.getByTestId('celebration')).toBeTruthy(), { timeout: 3000 });
  // A touch ends it.
  await press('celebration');
  // While it goes up it takes no touch: the tabs under it work at once.
  expect(screen.getByTestId('celebration').props.pointerEvents).toBe('none');
  await waitFor(() => expect(screen.queryByTestId('celebration')).toBeNull(), { timeout: 3000 });
  await wait(1000);
  expect(screen.queryByTestId('celebration')).toBeNull();
  // It stands there by itself: nothing fades it that the phone could leave unseen (Mohamed's phone, 1 Jan).
  for (let v = screen.getByTestId('decor-lantern').parent; v && v.props.testID !== 'decor-strip'; v = v.parent) expect((StyleSheet.flatten(v.props.style as never) as { opacity?: unknown } | undefined)?.opacity).toBeUndefined();
  await press('decor-lantern');
  await waitFor(() => expect(screen.getByTestId('celebration')).toBeTruthy());
  // On the other pages too, and not on the day's second opening.
  await press('celebration');
  await waitFor(() => expect(screen.queryByTestId('celebration')).toBeNull(), { timeout: 3000 });
  await press('tab-clips');
  await waitFor(() => expect(screen.getByTestId('decor-strip')).toBeTruthy());
  expect(await AsyncStorage.getItem('decor.party')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

it('with «عند الضغط» it does not come by itself, and with none the lantern is not pressed', async () => {
  site({ decor: { ...DECOR, party: 'tap' } });
  await renderWithApp(shell, { settings: { ...ALL_SHOWN } });
  await waitFor(() => expect(screen.getByTestId('decor-lantern')).toBeTruthy());
  await wait(1200);
  expect(screen.queryByTestId('celebration')).toBeNull();
  site({ decor: { ...DECOR, party: 'off' } });
  await act(() => store.refresh(true));
  await press('decor-lantern');
  await wait(50);
  expect(screen.queryByTestId('celebration')).toBeNull();
});

it('nothing shows outside its days, where he put it off, or when the site put it off; the words have their own switch', async () => {
  site({ decor: { ...DECOR, on: false }, words: WORDS });
  await renderWithApp(shell, { settings: { ...ALL_SHOWN } });
  await waitFor(() => expect(screen.getByTestId('moving-words')).toBeTruthy());
  expect(screen.getByTestId('moving-words').props.accessibilityLabel).toBe(WORDS.text);
  expect(screen.queryByTestId('decor-strip')).toBeNull();
  await press('tab-clips');
  await waitFor(() => expect(screen.queryByTestId('moving-words')).toBeNull());
});

it('the mushaf has no bunting and no notice, whatever the site says: it is for the Quran alone (Mohamed, 2 Jan)', async () => {
  site({ decor: DECOR, words: WORDS });
  await act(() => store.refresh(true));
  await renderWithApp(<MushafScreen page={334} onBack={jest.fn()} onIndex={jest.fn()} />, { settings: { ...ALL_SHOWN } });
  await waitFor(() => expect(screen.getByTestId('mushaf-screen')).toBeTruthy());
  await wait(300);
  expect(screen.queryAllByTestId(/^(decor|moving-words|stage|celebration)/)).toHaveLength(0);
});

it('whoever put it off in his settings does not see it', async () => {
  site({ decor: DECOR });
  await renderWithApp(shell, { settings: { ...ALL_SHOWN, decor: false } });
  await act(() => store.refresh(true));
  await wait(900);
  expect(screen.queryByTestId('decor-strip')).toBeNull();
  expect(screen.queryByTestId('celebration')).toBeNull();
});

it('with no internet and a broken memory the app is as it was', async () => {
  await AsyncStorage.setItem('decor.v1', '{broken');
  global.fetch = jest.fn(async () => Promise.reject(new Error('offline'))) as never;
  await renderWithApp(shell, { settings: { ...ALL_SHOWN } });
  await act(() => store.refresh(true));
  expect(store.get()).toMatchObject({ ready: true });
  expect(screen.queryByTestId('decor-strip')).toBeNull();
});

it('what was kept stands until the site is heard', async () => {
  await AsyncStorage.setItem('decor.v1', JSON.stringify({ decor: { ...DECOR, party: 'off' } }));
  global.fetch = jest.fn(async () => ({ ok: false, json: async () => ({}) })) as never;
  await renderWithApp(shell, { settings: { ...ALL_SHOWN } });
  await waitFor(() => expect(screen.getByTestId('decor-strip')).toBeTruthy());
});

it('the trial of the test tools shows it at once with its celebration, whatever the days are', async () => {
  site({ decor: { ...DECOR, on: false } });
  await renderWithApp(shell, { settings: { ...ALL_SHOWN } });
  await act(() => store.refresh(true));
  expect(screen.queryByTestId('decor-strip')).toBeNull();
  await act(async () => store.trial(true));
  await waitFor(() => expect(screen.getByTestId('celebration')).toBeTruthy());
  await act(async () => store.trial(false));
  await waitFor(() => expect(screen.queryByTestId('decor-strip')).toBeNull());
});

it('the flags fill the string from end to end, hang lower in the middle, and lean with it', () => {
  const p = placesOn({ from: [0, 0], to: [200, 0], sag: 9, w: 25, h: 28, k: 0, lamps: [0.5] });
  expect(p).toHaveLength(7);
  expect(p[0]!.x).toBeGreaterThan(0);
  expect(p[6]!.x).toBeLessThan(200);
  expect(p[3]!.y).toBeCloseTo(9, 1);
  expect(p[0]!.lean).toBeGreaterThan(0);
  expect(p[6]!.lean).toBeLessThan(0);
  expect(p.map((x) => x.lamp)).toEqual([false, false, false, true, false, false, false]);
});

it('is written in every language', () => {
  for (const l of LANGS) {
    expect(Object.keys(DECOR_TEXT[l]).sort()).toEqual(Object.keys(DECOR_TEXT.ar).sort());
    for (const s of Object.values(DECOR_TEXT[l])) expect(s.trim().length).toBeGreaterThan(3);
  }
});
