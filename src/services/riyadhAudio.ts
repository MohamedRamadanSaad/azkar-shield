/**
 * The chapter of رياض الصالحين read aloud, streamed from the book's site (one mp3 per chapter). One
 * player for the whole app: opening another chapter or leaving the page stops it. It reads on with the
 * phone locked or the app left, with the phone's own media controls (Mohamed, 28 Dec: «المفروض لو حد
 * شغله وقفل الموبايل أو نزل التطبيق يشتغل في الخلفية»).
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { clipVoice } from './oneVoice';
import { listenController } from './quranListen';

export type RiyadhAudioState = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

/** What the phone's media controls name: the chapter and its reader. */
export interface RiyadhNowPlaying {
  readonly title: string;
  readonly artist: string;
}

let player: AudioPlayer | null = null;
let listener: ((s: RiyadhAudioState) => void) | null = null;
/** Moves at each start and stop: a start still waiting when the page is left must not begin. */
let turn = 0;

function emit(s: RiyadhAudioState) {
  listener?.(s);
}

export function stopRiyadhAudio(): void {
  turn++;
  const p = player;
  player = null;
  if (p) {
    try {
      p.clearLockScreenControls();
      p.pause();
      p.remove();
    } catch {
      // already gone
    }
    // The short sounds after it stop with the app again.
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false }).catch(() => undefined);
  }
  emit('idle');
}

export function onRiyadhAudio(cb: ((s: RiyadhAudioState) => void) | null): void {
  listener = cb;
}

/** Goes on from where the phone's media controls paused it. */
export function resumeRiyadhAudio(): void {
  player?.play();
}

export async function playRiyadhAudio(url: string, now: RiyadhNowPlaying): Promise<void> {
  stopRiyadhAudio();
  const mine = turn;
  // A recitation left playing in the background gives way: never two voices.
  const quran = listenController();
  if (quran.state().active) quran.stop();
  clipVoice.hush();
  emit('loading');
  try {
    await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(() => undefined);
    if (turn !== mine) return;
    const p = createAudioPlayer({ uri: url });
    player = p;
    let began = false;
    p.addListener('playbackStatusUpdate', (st) => {
      if (player !== p) return;
      if (st.didJustFinish) stopRiyadhAudio();
      else if (st.error) {
        stopRiyadhAudio();
        emit('error');
      } else if (st.playing) {
        began = true;
        emit('playing');
      } else if (!st.isLoaded || st.isBuffering || !began) emit('loading');
      else emit('paused');
    });
    try {
      // Android stops a sound of the background after a few minutes unless it has the media controls.
      p.setActiveForLockScreen(true, { title: now.title, artist: now.artist }, { showSeekForward: false, showSeekBackward: false });
    } catch {
      // no media controls on this platform
    }
    p.play();
  } catch {
    stopRiyadhAudio();
    emit('error');
  }
}
