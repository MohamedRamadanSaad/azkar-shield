/**
 * The azkar read aloud (28 Dec): one dhikr, or one after another from the card on view («استماع متواصل»),
 * each once or each as many times as it is said. One voice for the whole app. The continuous reading is
 * one queue handed to the phone, so it goes on with the phone locked, with the phone's media controls.
 * What is not on the phone yet comes first, and it reads when all of it is here (30 Dec).
 */
import { createAudioPlayer, createAudioPlaylist, setAudioModeAsync, type AudioPlayer, type AudioPlaylist } from 'expo-audio';
import { clipVoice } from './oneVoice';
import { bringVoices, voiceHere, voicesToCome } from './azkarVoiceFiles';
import { listenController } from './quranListen';

export interface ZikrVoiceState {
  /** One dhikr, or the list from here on; null when nothing is read. */
  readonly mode: 'one' | 'list' | null;
  readonly playing: boolean;
  /** How much of this reading was read, 0 to 1. */
  readonly read: number;
  /** In the list: which dhikr is read now, and which of its times (from 1). */
  readonly index: number | null;
  readonly round: number;
  readonly rounds: number;
  /** What is on its way to the phone, before it is read: one dhikr or the list; and how much of it came, 0 to 1. */
  readonly getting: 'one' | 'list' | null;
  readonly got: number;
}
/** played; cancelled: stopped, or another asked for meanwhile; failed: it could not come. */
export type ZikrStart = 'played' | 'cancelled' | 'failed';
export interface ZikrInList {
  readonly index: number;
  /** One recording for each time it is said. */
  readonly files: readonly string[];
  readonly title: string;
}

const SILENT: ZikrVoiceState = { mode: null, playing: false, read: 0, index: null, round: 1, rounds: 1, getting: null, got: 0 };
let s: ZikrVoiceState = SILENT;
const subs = new Set<() => void>();
const set = (next: ZikrVoiceState) => {
  s = next;
  subs.forEach((f) => f());
};
/** For the screen gallery only: the page as it is while a recording comes. */
export const showZikrVoice = (part: Partial<ZikrVoiceState>): void => set({ ...SILENT, ...part });
export const zikrVoice = {
  state: () => s,
  subscribe(fn: () => void) {
    subs.add(fn);
    return () => void subs.delete(fn);
  },
};

let player: AudioPlayer | AudioPlaylist | null = null;
let list: { readonly player: AudioPlaylist; readonly tracks: readonly { zikr: ZikrInList; round: number }[] } | null = null;
/** Moves at each start and stop: a start still waiting when the page is left must not begin. */
let turn = 0;

export function stopZikr(): void {
  turn++;
  const p = player;
  const queue = list;
  player = null;
  list = null;
  if (p) {
    try {
      if (queue) queue.player.clearLockScreenControls();
      p.pause();
      if (queue) queue.player.destroy();
      else (p as AudioPlayer).remove();
    } catch {
      // already gone
    }
    if (queue) setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false }).catch(() => undefined);
  }
  if (s !== SILENT) set(SILENT);
}

/** Pauses what is read, or goes on from its place. */
export function pauseZikr(): void {
  if (s.playing) player?.pause();
  else player?.play();
}

/** Silences whatever else is read, and sets the phone's sound; false when stopped meanwhile. */
async function ready(background: boolean): Promise<boolean> {
  stopZikr();
  const mine = turn;
  // A recitation left playing in the background gives way: never two voices.
  const quran = listenController();
  if (quran.state().active) quran.stop();
  clipVoice.hush();
  await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: background, interruptionMode: 'doNotMix' }).catch(() => undefined);
  return turn === mine;
}

/** Brings the recordings that are not on the phone, telling the page; 'played' when all are here. */
async function here(names: readonly string[], getting: 'one' | 'list'): Promise<ZikrStart> {
  if (!voicesToCome(names).length) return 'played';
  stopZikr();
  const mine = turn;
  set({ ...SILENT, getting });
  try {
    await bringVoices(
      names,
      (got) => {
        // A hundred steps at most, not one for every few kilobytes.
        if (turn === mine && Math.floor(got * 100) !== Math.floor(s.got * 100)) set({ ...s, got });
      },
      () => turn === mine,
    );
  } catch {
    if (turn !== mine) return 'cancelled';
    stopZikr();
    return 'failed';
  }
  return turn === mine ? 'played' : 'cancelled';
}

const readOf = (st: { currentTime: number; duration: number }) => (st.duration > 0 ? Math.min(1, st.currentTime / st.duration) : 0);

export async function playZikr(name: string): Promise<ZikrStart> {
  const start = await here([name], 'one');
  if (start !== 'played') return start;
  if (!(await ready(false))) return 'cancelled';
  try {
    const p = createAudioPlayer(voiceHere(name), { updateInterval: 200 });
    player = p;
    set({ ...SILENT, mode: 'one' });
    p.addListener('playbackStatusUpdate', (st) => {
      if (player !== p) return;
      if (st.didJustFinish || st.error) stopZikr();
      else set({ ...s, playing: st.playing, read: readOf(st) });
    });
    p.play();
  } catch {
    stopZikr();
  }
  return 'played';
}

/** Reads the azkar one after another; `artist` is the list's name, for the phone's media controls. */
export async function playZikrList(azkar: readonly ZikrInList[], artist: string): Promise<ZikrStart> {
  if (!azkar.length) return 'cancelled';
  const start = await here(azkar.flatMap((z) => z.files), 'list');
  if (start !== 'played') return start;
  if (!(await ready(true))) return 'cancelled';
  try {
    const tracks = azkar.flatMap((zikr) => zikr.files.map((_, i) => ({ zikr, round: i + 1 })));
    const p = createAudioPlaylist({ sources: azkar.flatMap((z) => z.files.map(voiceHere)), updateInterval: 200 });
    player = p;
    list = { player: p, tracks };
    let at = -1;
    const show = (i: number) => {
      at = i;
      const { zikr, round } = tracks[i];
      set({ ...SILENT, mode: 'list', playing: s.playing, index: zikr.index, round, rounds: zikr.files.length });
      return zikr;
    };
    const meta = { title: show(0).title, artist };
    p.addListener('playlistStatusUpdate', (st) => {
      if (player !== p) return;
      if (st.didJustFinish && st.currentIndex >= tracks.length - 1) {
        stopZikr();
        return;
      }
      if (st.currentIndex !== at && tracks[st.currentIndex]) {
        const zikr = show(st.currentIndex);
        try {
          p.updateLockScreenMetadata({ title: zikr.title, artist });
        } catch {
          // no media controls on this platform
        }
      }
      set({ ...s, playing: st.playing, read: readOf(st) });
    });
    try {
      // Android stops a sound of the background after a few minutes unless it has the media controls.
      p.setActiveForLockScreen(true, meta, { showSeekForward: false, showSeekBackward: false });
    } catch {
      // no media controls on this platform
    }
    p.play();
  } catch {
    stopZikr();
  }
  return 'played';
}

/** The card was moved by hand while the list is read: the voice goes to that dhikr (it stops when it has no recording). */
export function moveZikrTo(index: number): void {
  if (!list || s.index === index) return;
  const i = list.tracks.findIndex((t) => t.zikr.index === index);
  if (i < 0) stopZikr();
  else {
    const { zikr } = list.tracks[i];
    set({ ...s, read: 0, index, round: 1, rounds: zikr.files.length });
    list.player.skipTo(i);
    list.player.play();
  }
}
