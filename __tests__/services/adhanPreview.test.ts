/** «استماع» in the settings: the whole adhan, from the file the phone has for the alert, to its end. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createAudioPlayer } from 'expo-audio';
import { MUEZZINS } from '../../src/data/muezzins';
import { playPreview, stopPreview } from '../../src/services/adhanPreview';

const mockMade: { uri: string; say: (st: object) => void; play: jest.Mock; remove: jest.Mock; setActiveForLockScreen: jest.Mock }[] = [];
const mockMode = jest.fn();
jest.mock('expo-audio', () => ({
  setAudioModeAsync: async (m: object) => void mockMode(m),
  createAudioPlayer: jest.fn((source: { uri: string }) => {
    const p = { uri: source.uri, say: (): void => undefined, play: jest.fn(), pause: jest.fn(), remove: jest.fn(), clearLockScreenControls: jest.fn(), setActiveForLockScreen: jest.fn(), addListener: (_: string, fn: () => void) => void (p.say = fn) };
    mockMade.push(p as never);
    return p;
  }),
}));
beforeEach(() => {
  stopPreview();
  mockMade.length = 0;
  mockMode.mockClear();
});

it('plays the whole adhan of every voice, each a file the build bundles', async () => {
  const app = JSON.parse(readFileSync(join(__dirname, '../../app.json'), 'utf8'));
  const [, plugin] = app.expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-notifications');
  for (const m of MUEZZINS) {
    await playPreview(m.id);
    const { uri } = mockMade[mockMade.length - 1];
    expect(uri).not.toMatch(/_short$/);
    expect(plugin.sounds).toContain(`./assets/sounds/${uri}.mp3`);
  }
  expect(mockMade.map((p) => p.uri)).toEqual(expect.arrayContaining(['adhan_mulla', 'adhan_october_fajr', 'adhan_mulla_fajr', 'adhan_ramadan']));
});
it('goes on with the screen dark, and says when it has ended', async () => {
  const end = jest.fn();
  await playPreview('tobar', 'نصر الدين طوبار', end);
  const [p] = mockMade;
  expect(mockMode).toHaveBeenLastCalledWith(expect.objectContaining({ shouldPlayInBackground: true }));
  expect(p.setActiveForLockScreen).toHaveBeenCalledWith(true, { title: 'نصر الدين طوبار' });
  p.say({ didJustFinish: false });
  expect(end).not.toHaveBeenCalled();
  p.say({ didJustFinish: true });
  expect([end.mock.calls.length, p.remove.mock.calls.length]).toEqual([1, 1]);
  expect(mockMode).toHaveBeenLastCalledWith(expect.objectContaining({ shouldPlayInBackground: false }));
});
it('one stopped before it began never begins, and the end of an old one is not heard', async () => {
  const waiting = playPreview('mulla');
  stopPreview();
  const two = [playPreview('mulla'), playPreview('tobar')];
  await Promise.all([waiting, ...two]);
  expect(mockMade.map((p) => p.uri)).toEqual(['adhan_tobar']);
  const end = jest.fn();
  await playPreview('surayhi', '', end);
  mockMade[0].say({ didJustFinish: true });
  expect(end).not.toHaveBeenCalled();
  expect(createAudioPlayer).toHaveBeenCalled();
});
