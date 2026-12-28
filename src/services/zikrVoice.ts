/** One dhikr read aloud at a time (28 Dec, design أ). Another dhikr, another page or the end stops it. */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { listenController } from './quranListen';

export interface ZikrVoiceState {
  readonly playing: boolean;
  /** How much was read, 0 to 1. */
  readonly read: number;
}
export const SILENT: ZikrVoiceState = { playing: false, read: 0 };

let player: AudioPlayer | null = null;
let tell: ((s: ZikrVoiceState) => void) | null = null;
/** Moves at each start and stop: a start still waiting when the card is left must not begin. */
let turn = 0;

export function stopZikr(): void {
  turn++;
  const p = player;
  const cb = tell;
  player = null;
  tell = null;
  if (p) {
    try {
      p.pause();
      p.remove();
    } catch {
      // already gone
    }
  }
  cb?.(SILENT);
}

/** Pauses what plays, or goes on from its place. */
export function pauseZikr(playing: boolean): void {
  if (playing) player?.pause();
  else player?.play();
}

export async function playZikr(source: number, cb: (s: ZikrVoiceState) => void): Promise<void> {
  stopZikr();
  const mine = turn;
  tell = cb;
  // A recitation left playing in the background gives way: never two voices.
  const quran = listenController();
  if (quran.state().active) quran.stop();
  try {
    await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'doNotMix' }).catch(() => undefined);
    if (turn !== mine) return;
    const p = createAudioPlayer(source, { updateInterval: 200 });
    player = p;
    p.addListener('playbackStatusUpdate', (st) => {
      if (player !== p) return;
      if (st.didJustFinish || st.error) stopZikr();
      else cb({ playing: st.playing, read: st.duration > 0 ? Math.min(1, st.currentTime / st.duration) : 0 });
    });
    p.play();
  } catch {
    stopZikr();
  }
}
