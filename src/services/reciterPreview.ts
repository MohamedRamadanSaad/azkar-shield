/**
 * A reciter heard before choosing (Mohamed, 15 Dec, the reciter list ب): the ayah the
 * recitation would start from, streamed in that reciter's voice. One at a time;
 * pressing the same one again, choosing, or closing the sheet stops it.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { ayahAudioUrl } from '../domain/quranSettings';

let player: AudioPlayer | null = null;
let playing: string | null = null;
let listener: ((reciter: string | null) => void) | null = null;

/** The reciter being previewed, or null. */
export const previewing = (): string | null => playing;

export function onPreview(cb: ((reciter: string | null) => void) | null): void {
  listener = cb;
}

export function stopPreview(): void {
  const p = player;
  player = null;
  playing = null;
  if (p) {
    try {
      p.pause();
      p.remove();
    } catch {
      // already gone
    }
  }
  listener?.(null);
}

/** Plays ayah g by this reciter; the same reciter again stops it. */
export async function togglePreview(reciter: string, g: number): Promise<void> {
  const again = playing === reciter;
  stopPreview();
  if (again) return;
  try {
    await setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
    const p = createAudioPlayer({ uri: ayahAudioUrl(reciter, g) });
    player = p;
    playing = reciter;
    listener?.(reciter);
    p.addListener('playbackStatusUpdate', (st) => {
      if (player === p && st.didJustFinish) stopPreview();
    });
    p.play();
  } catch {
    stopPreview();
  }
}
