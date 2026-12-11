/**
 * The chapter of رياض الصالحين read aloud, streamed from the book's site (one mp3 per
 * chapter). One player for the whole app: opening another chapter or leaving stops it.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

export type RiyadhAudioState = 'idle' | 'loading' | 'playing' | 'error';

let player: AudioPlayer | null = null;
let current: string | null = null;
let listener: ((s: RiyadhAudioState) => void) | null = null;

function emit(s: RiyadhAudioState) {
  listener?.(s);
}

export function stopRiyadhAudio(): void {
  const p = player;
  player = null;
  current = null;
  if (p) {
    try {
      p.pause();
      p.remove();
    } catch {
      // already gone
    }
  }
  emit('idle');
}

export function onRiyadhAudio(cb: ((s: RiyadhAudioState) => void) | null): void {
  listener = cb;
}

export async function playRiyadhAudio(url: string): Promise<void> {
  stopRiyadhAudio();
  emit('loading');
  try {
    await setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
    const p = createAudioPlayer({ uri: url });
    player = p;
    current = url;
    p.addListener('playbackStatusUpdate', (st) => {
      if (player !== p) return;
      if (st.didJustFinish) stopRiyadhAudio();
      else if (st.playing) emit('playing');
      else if (!st.isLoaded) emit('loading');
    });
    p.play();
  } catch {
    stopRiyadhAudio();
    emit('error');
  }
}

export const riyadhAudioUrl = (): string | null => current;
