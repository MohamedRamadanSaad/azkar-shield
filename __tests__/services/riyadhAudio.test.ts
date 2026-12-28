/** The chapter read aloud goes on with the phone locked or the app left (Mohamed, 28 Dec). */
import type * as Audio from 'expo-audio';
import { onRiyadhAudio, playRiyadhAudio, resumeRiyadhAudio, stopRiyadhAudio } from '../../src/services/riyadhAudio';
import { listenController } from '../../src/services/quranListen';

type Status = Partial<Audio.AudioStatus>;
const players: { status: (s: Status) => void; play: jest.Mock; pause: jest.Mock; remove: jest.Mock; setActiveForLockScreen: jest.Mock; clearLockScreenControls: jest.Mock }[] = [];
// eslint-disable-next-line @typescript-eslint/no-require-imports
const audio = require('expo-audio') as { setAudioModeAsync: unknown; createAudioPlayer: unknown };
const mode = jest.fn(async (_m: Partial<Audio.AudioMode>) => undefined);
const seen: string[] = [];
const now = { title: 'باب التوبة', artist: 'رياض الصالحين' };

beforeEach(() => {
  players.length = 0;
  seen.length = 0;
  mode.mockClear();
  jest.spyOn(audio as never, 'setAudioModeAsync').mockImplementation(mode as never);
  jest.spyOn(audio as never, 'createAudioPlayer').mockImplementation((() => {
    let cb: (s: Status) => void = () => undefined;
    const p = { play: jest.fn(), pause: jest.fn(), remove: jest.fn(), setActiveForLockScreen: jest.fn(), clearLockScreenControls: jest.fn(), addListener: (_: string, f: typeof cb) => ((cb = f), { remove: jest.fn() }), status: (s: Status) => cb(s) };
    players.push(p);
    return p;
  }) as never);
  onRiyadhAudio((s) => seen.push(s));
});
afterEach(() => {
  onRiyadhAudio(null);
  stopRiyadhAudio();
  jest.restoreAllMocks();
});

describe('the chapter read aloud', () => {
  it('plays on in the background, with the media controls naming the chapter', async () => {
    await playRiyadhAudio('https://x/1.mp3', now);
    expect(mode).toHaveBeenLastCalledWith(expect.objectContaining({ shouldPlayInBackground: true, interruptionMode: 'doNotMix' }));
    expect(players[0].setActiveForLockScreen).toHaveBeenCalledWith(true, now, expect.anything());
    expect(players[0].play).toHaveBeenCalled();
  });

  it('paused from the locked screen, goes on from its place', async () => {
    await playRiyadhAudio('https://x/1.mp3', now);
    players[0].status({ isLoaded: true, playing: false, isBuffering: true });
    expect(seen.at(-1)).toBe('loading');
    players[0].status({ isLoaded: true, playing: true });
    players[0].status({ isLoaded: true, playing: false, isBuffering: true });
    expect(seen.at(-1)).toBe('loading');
    players[0].status({ isLoaded: true, playing: false });
    expect(seen.at(-1)).toBe('paused');
    resumeRiyadhAudio();
    expect(players).toHaveLength(1);
    expect(players[0].play).toHaveBeenCalledTimes(2);
  });

  it('stopped or finished, takes its controls away and gives the background back', async () => {
    await playRiyadhAudio('https://x/1.mp3', now);
    players[0].status({ isLoaded: true, didJustFinish: true });
    expect(players[0].clearLockScreenControls).toHaveBeenCalled();
    expect(players[0].remove).toHaveBeenCalled();
    expect(mode).toHaveBeenLastCalledWith(expect.objectContaining({ shouldPlayInBackground: false }));
    expect(seen.at(-1)).toBe('idle');
  });

  it('with nothing playing, leaving the page does not touch a recitation in the background', () => {
    stopRiyadhAudio();
    expect(mode).not.toHaveBeenCalled();
  });

  it('left while it was starting, never begins', async () => {
    const started = playRiyadhAudio('https://x/1.mp3', now);
    stopRiyadhAudio();
    await started;
    expect(players).toHaveLength(0);
    expect(seen.at(-1)).toBe('idle');
  });

  it('a file that fails says so', async () => {
    await playRiyadhAudio('https://x/1.mp3', now);
    players[0].status({ isLoaded: false, playing: false, error: 'no network' });
    expect(seen.at(-1)).toBe('error');
  });

  it('the Quran playing in the background gives way', async () => {
    const quran = listenController();
    jest.spyOn(quran, 'state').mockReturnValue({ active: true } as never);
    const stop = jest.spyOn(quran, 'stop').mockImplementation(() => undefined);
    await playRiyadhAudio('https://x/1.mp3', now);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
