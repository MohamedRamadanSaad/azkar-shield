/** Plays a short adhan preview in settings (the 30 s clips). */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import type { MuezzinId } from '../domain/types';

/* eslint-disable @typescript-eslint/no-require-imports */
export const PREVIEW_SOURCES: Record<MuezzinId, number> = {
  mulla: require('../../assets/sounds/adhan_mulla_ios.wav'),
  surayhi: require('../../assets/sounds/adhan_surayhi_ios.wav'),
  abdulbasit: require('../../assets/sounds/adhan_abdulbasit_ios.wav'),
  qassas: require('../../assets/sounds/adhan_qassas_ios.wav'),
  tobar: require('../../assets/sounds/adhan_tobar_ios.wav'),
  ramadan: require('../../assets/sounds/adhan_ramadan_ios.wav'),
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
