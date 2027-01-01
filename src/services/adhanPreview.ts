/** Plays a short adhan preview in settings: each voice's opening takbirs (the 30 s wav clips weighed 13 MB more). */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import type { MuezzinId } from '../domain/types';

/* eslint-disable @typescript-eslint/no-require-imports */
export const PREVIEW_SOURCES: Record<MuezzinId, number> = {
  mulla: require('../../assets/sounds/adhan_mulla_short.mp3'),
  // «أذان للفجر»: the opening of that very recording, which Mulla's takbir was cut from.
  fajr: require('../../assets/sounds/adhan_mulla_short.mp3'),
  october: require('../../assets/sounds/adhan_october_short.mp3'),
  surayhi: require('../../assets/sounds/adhan_surayhi_short.mp3'),
  abdulbasit: require('../../assets/sounds/adhan_abdulbasit_short.mp3'),
  qassas: require('../../assets/sounds/adhan_qassas_short.mp3'),
  tobar: require('../../assets/sounds/adhan_tobar_short.mp3'),
  ramadan: require('../../assets/sounds/adhan_ramadan_short.mp3'),
  qatami: require('../../assets/sounds/adhan_qatami_short.mp3'),
  rifaat: require('../../assets/sounds/adhan_rifaat_short.mp3'),
  minshawi: require('../../assets/sounds/adhan_minshawi_short.mp3'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

let player: AudioPlayer | null = null;

export function stopPreview(): void {
  if (!player) return;
  try {
    player.pause();
    player.remove();
  } finally {
    player = null;
  }
}

export async function playPreview(id: MuezzinId): Promise<void> {
  stopPreview();
  await setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
  player = createAudioPlayer(PREVIEW_SOURCES[id]);
  player.play();
}
