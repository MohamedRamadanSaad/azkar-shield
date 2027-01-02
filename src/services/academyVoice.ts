/** One recording heard at a time in the academies' pages: a submission's sound or the sheikh's answer. */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type RecordingOptions } from 'expo-audio';
import { clipVoice } from './oneVoice';

/** Speech, one channel: about 0.35 MB a minute, clear enough for tajweed. Always an MPEG-4 file. */
export const VOICE: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 44100,
  numberOfChannels: 1,
  bitRate: 48000,
  isMeteringEnabled: true,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: 'aac ', audioQuality: 96, linearPCMBitDepth: 16, linearPCMIsBigEndian: false, linearPCMIsFloat: false },
  web: { mimeType: 'audio/mp4', bitsPerSecond: 48000 },
};

export interface Heard {
  readonly key: string | null;
  readonly playing: boolean;
  readonly at: number;
}
const SILENT: Heard = { key: null, playing: false, at: 0 };
let player: AudioPlayer | null = null;
let heard: Heard = SILENT;
const listeners = new Set<() => void>();
const set = (h: Heard) => {
  heard = h;
  listeners.forEach((f) => f());
};

export const voice = {
  get: () => heard,
  subscribe: (f: () => void) => {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
  stop: () => {
    const p = player;
    player = null;
    if (p) {
      try {
        p.pause();
        p.remove();
      } catch {
        // already gone
      }
    }
    if (heard !== SILENT) set(SILENT);
  },
  /** Plays from second `from`; the same one again pauses, and goes on from there. */
  toggle: async (key: string, source: { uri: string; headers?: Record<string, string> }, from?: number) => {
    if (player && heard.key === key && from === undefined) {
      if (heard.playing) player.pause();
      else player.play();
      set({ ...heard, playing: !heard.playing });
      return;
    }
    voice.stop();
    clipVoice.hush();
    try {
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => undefined);
      const p = createAudioPlayer(source, { updateInterval: 200 });
      player = p;
      set({ key, playing: true, at: from ?? 0 });
      p.addListener('playbackStatusUpdate', (st) => {
        if (player !== p) return;
        if (st.didJustFinish) voice.stop();
        else set({ key, playing: st.playing || st.isBuffering, at: st.currentTime });
      });
      if (from) await p.seekTo(from);
      p.play();
    } catch {
      voice.stop();
    }
  },
};
