/**
 * «استماع» beside each adhan in the settings: the whole of it, to its end, with the screen dark or the app left
 * (Mohamed, 1 Jan 2027: «عاوز الاذان لما اعمل استماع يكمل للآخر»; it used to be the opening takbirs alone). It is the file the phone
 * already has for the prayer's alert, asked for by its name, so nothing is added to the app.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Paths } from 'expo-file-system';
import { clipVoice } from './oneVoice';
import { soundBase } from '../data/muezzins';
import { IPHONE } from '../phone';
import type { MuezzinId } from '../domain/types';

let player: AudioPlayer | null = null;
/** Moves at each start and stop: a start still waiting when he stops or leaves must not begin. */
let turn = 0;

function release(): void {
  turn++;
  const p = player;
  player = null;
  if (!p) return;
  try {
    p.clearLockScreenControls();
    p.pause();
    p.remove();
  } catch {
    // already gone
  }
}

export function stopPreview(): void {
  const had = player !== null;
  release();
  // The short sounds after it stop with the app again.
  if (had) setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false }).catch(() => undefined);
}

/** `name` is what the phone's media controls say; `onEnd` hears when it has come to its end by itself. */
export async function playPreview(id: MuezzinId, name = '', onEnd: () => void = () => undefined): Promise<void> {
  release();
  clipVoice.hush();
  const mine = turn;
  await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(() => undefined);
  if (turn !== mine) return;
  // Android knows the file by its name; an iPhone by its place inside the app.
  const file = soundBase(id, undefined);
  const p = createAudioPlayer({ uri: IPHONE ? `${Paths.bundle.uri.replace(/\/?$/, '/')}${file}.mp3` : file });
  player = p;
  p.addListener('playbackStatusUpdate', (st) => {
    if (player !== p || !st.didJustFinish) return;
    stopPreview();
    onEnd();
  });
  try {
    // Android stops a sound of the background after a while unless it has the media controls.
    p.setActiveForLockScreen(true, { title: name });
  } catch {
    // no media controls on this platform
  }
  p.play();
}
