/** «استمع» beside the dhikr's name (Mohamed, 28 Dec, design أ). */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { AZKAR } from '../../src/data/azkar';
import { AZKAR_VOICE, voiceOf } from '../../src/data/azkarVoice';
import { AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import { at, renderWithApp } from '../helpers';

type Status = { playing?: boolean; currentTime?: number; duration?: number; didJustFinish?: boolean };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const audio = require('expo-audio') as { createAudioPlayer: unknown };
const players: { say: (s: Status) => void; play: jest.Mock; pause: jest.Mock; remove: jest.Mock }[] = [];
beforeEach(() => {
  players.length = 0;
  jest.spyOn(audio as never, 'createAudioPlayer').mockImplementation((() => {
    let cb: (s: Status) => void = () => undefined;
    const p = { play: jest.fn(), pause: jest.fn(), remove: jest.fn(), addListener: (_: string, f: typeof cb) => ((cb = f), { remove: jest.fn() }), say: (s: Status) => cb(s) };
    players.push(p);
    return p;
  }) as never);
});
afterEach(() => jest.restoreAllMocks());

const press = (id: string) => act(async () => void fireEvent.press(screen.getByTestId(id)));
const left = () => Number(screen.getByTestId('zikr-listen-ring').props.strokeDashoffset);
const morning = AZKAR.findIndex((z) => z.id === 'z08');

describe('the dhikr read aloud', () => {
  it('has a recording of every dhikr, and none for evening words not recorded', () => {
    for (const z of AZKAR) {
      expect(AZKAR_VOICE[z.id]).toBeDefined();
      expect(existsSync(join(__dirname, '../../assets/azkar-voice', `${z.id}.mp3`))).toBe(true);
      expect(voiceOf(z, 'm')).not.toBeNull();
      if (z.text.e && AZKAR_VOICE[z.id].e === undefined) expect(voiceOf(z, 'e')).toBeNull();
      if (!z.text.e) expect(voiceOf(z, 'e')).toBe(voiceOf(z, 'm'));
    }
  });

  it('plays, fills its ring, pauses and goes on from its place, and is ready again at the end', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" initialAt={morning} />, { now: at(7) });
    expect(screen.getByLabelText('استمع إلى الذكر')).toBeTruthy();
    const empty = left();
    await press('zikr-listen');
    expect(players[0].play).toHaveBeenCalledTimes(1);
    await act(async () => players[0].say({ playing: true, currentTime: 5, duration: 10 }));
    expect(screen.getByLabelText('إيقاف الاستماع')).toBeTruthy();
    expect(left()).toBeCloseTo(empty / 2);
    await press('zikr-listen');
    expect(players[0].pause).toHaveBeenCalledTimes(1);
    await act(async () => players[0].say({ playing: false, currentTime: 5, duration: 10 }));
    await press('zikr-listen');
    expect(players).toHaveLength(1);
    expect(players[0].play).toHaveBeenCalledTimes(2);
    await act(async () => players[0].say({ didJustFinish: true }));
    expect(players[0].remove).toHaveBeenCalled();
    expect(left()).toBeCloseTo(empty);
    await press('zikr-listen');
    expect(players).toHaveLength(2);
  });

  it('stops with its card: the next dhikr is silent until asked', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" initialAt={morning} />, { now: at(7) });
    await press('zikr-listen');
    await act(async () => players[0].say({ playing: true, currentTime: 5, duration: 10 }));
    await press('next');
    expect(players[0].remove).toHaveBeenCalled();
    expect(screen.getByLabelText('استمع إلى الذكر')).toBeTruthy();
    expect(players).toHaveLength(1);
  });

  it('listening counts nothing', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" initialAt={morning} />, { now: at(7) });
    const saved = services.saveProgress.mock.calls.length;
    await press('zikr-listen');
    await act(async () => players[0].say({ didJustFinish: true }));
    expect(services.saveProgress.mock.calls.length).toBe(saved);
  });

  it('is not on an evening card whose words were not recorded', async () => {
    await renderWithApp(<AzkarScreen initialKind="e" initialAt={morning} />, { now: at(17, 30) });
    expect(AZKAR_VOICE.z08.e).toBeUndefined();
    expect(screen.queryByTestId('zikr-listen')).toBeNull();
  });
});
