/**
 * «المكتبة الصوتية» heard as a list (Mohamed, 1 Jan: «زي ساوند كلاود… اقفل الموبايل وهو يظل شغال لو نزلت
 * التطبيق تحت ايضا»): a clip is streamed from the site, or played from the phone when it is there, and the
 * one after it follows. One player for the whole app; it plays on with the phone locked or the app
 * left, with the phone's own media controls, and from page to page (Mohamed, 2 Jan 2027: «لو روحت للرئيسية… عاوزه يظل
 * شغال»), until he stops it, it ends, or another voice is asked for (oneVoice). What was heard of it stays on the
 * phone (expo-audio's KeptSound, up to 200 MB), and a long one goes on from where he stopped (clipPlaces).
 */
import { createAudioPlaylist, setAudioModeAsync, type AudioPlaylist } from 'expo-audio';
import { prayerVibration } from '../../modules/prayer-vibration';
import type { ClipsAt } from '../domain/audioLib';
import { clipPlaces } from './clipPlaces';
import { clipVoice } from './oneVoice';
import { listenController } from './quranListen';

export interface ClipTrack {
  readonly id: string;
  /** An address, a file on the phone, or the name of a sound that came with the app. */
  readonly source: string;
  readonly title: string;
  readonly artist: string;
  readonly secs: number;
  /** Where in the library he played it from: the page opens there again. */
  readonly place?: ClipsAt;
}
export interface ClipPlay {
  readonly state: 'idle' | 'loading' | 'playing' | 'paused' | 'failed';
  readonly track: ClipTrack | null;
  /** Where it is, and how long it is, in seconds. */
  readonly at: number;
  readonly length: number;
}
export const SILENT_CLIP: ClipPlay = { state: 'idle', track: null, at: 0, length: 0 };
/** What a press on the phone's own player opens: the page, at what is heard (routes: parseDeepLink). */
export const CLIP_LINK = 'muslimshield://clips';
/** No sound this long after a clip starts: say so instead of waiting. */
const PATIENCE = 20_000;

let s: ClipPlay = SILENT_CLIP;
const subs = new Set<() => void>();
const set = (next: ClipPlay) => {
  s = next;
  subs.forEach((fn) => fn());
};
/** For the screen gallery only. */
export const showClip = (part: Partial<ClipPlay>): void => set({ ...SILENT_CLIP, ...part });
export const clipPlayer = {
  state: () => s,
  subscribe(fn: () => void) {
    subs.add(fn);
    return () => void subs.delete(fn);
  },
};

let list: AudioPlaylist | null = null;
let tracks: readonly ClipTrack[] = [];
let appName = '';
let timer: ReturnType<typeof setTimeout> | null = null;
/** Moves at each start and stop: a start still waiting when it is stopped must not begin. */
let turn = 0;
/** The place a clip was asked to start from, shown until it has come there: the wave must not jump back. */
let goal = 0;

const calm = () => {
  if (timer) clearTimeout(timer);
  timer = null;
};
function release(): void {
  turn++;
  calm();
  const p = list;
  list = null;
  if (!p) return;
  try {
    p.clearLockScreenControls();
    p.pause();
    p.destroy();
  } catch {
    // already gone
  }
}
/** Keeps where the clip heard now has come to; `now` when it stops there. */
const keepPlace = (now = false) => {
  if (s.track && s.at > 0) clipPlaces.keep(s.track.id, s.at, s.length, now);
};
export function stopClip(): void {
  const had = list;
  keepPlace(true);
  release();
  tracks = [];
  // The short sounds after it stop with the app again.
  if (had) setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false }).catch(() => undefined);
  if (s !== SILENT_CLIP) set(SILENT_CLIP);
}
clipVoice.by(stopClip);
function fail(): void {
  keepPlace(true);
  release();
  set({ ...s, state: 'failed' });
}
const watch = () => {
  calm();
  timer = setTimeout(fail, PATIENCE);
};

/**
 * Plays the first of them from this moment of it (in seconds), or from where he stopped in it, and the others after it. The phone's
 * own player has the app's name for its title (Mohamed, 2 Jan 2027), and the clip's under it.
 */
export async function playClips(app: string, queue: readonly ClipTrack[], from?: number): Promise<void> {
  keepPlace(true);
  release();
  const mine = turn;
  tracks = queue;
  appName = app;
  const [first] = queue;
  if (!first) return stopClip();
  // Never two voices: a recitation left playing in the background, or an alarm's sound, gives way.
  const quran = listenController();
  if (quran.state().active) quran.stop();
  prayerVibration.stopSound();
  const show = (i: number, more: Partial<ClipPlay>) => set({ state: 'loading', track: queue[i], at: 0, length: queue[i].secs, ...more });
  if (from === undefined) await clipPlaces.load();
  if (turn !== mine) return;
  const start = from === undefined ? clipPlaces.of(first.id) : from;
  show(0, { at: start });
  await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(() => undefined);
  if (turn !== mine) return;
  try {
    const p = createAudioPlaylist({ sources: queue.map((t) => (t.source.startsWith('https:') ? { uri: t.source, name: 'keep' } : { uri: t.source })), updateInterval: 500 });
    list = p;
    let index = 0;
    let began = false;
    goal = start;
    const words = (i: number) => ({ title: app, artist: queue[i].title, albumTitle: queue[i].artist, link: CLIP_LINK });
    p.addListener('playlistStatusUpdate', (st) => {
      if (list !== p) return;
      if ((st as { error?: unknown }).error) return fail();
      if (st.currentIndex !== index && queue[st.currentIndex]) {
        // The one before it was heard to its end, or passed over: it starts again next time.
        clipPlaces.keep(queue[index].id, 0, queue[index].secs);
        index = st.currentIndex;
        began = false;
        watch();
        try {
          p.updateLockScreenMetadata(words(index));
        } catch {
          // no media controls on this platform
        }
      }
      if (st.didJustFinish && index >= queue.length - 1) {
        s = { ...s, at: 0 };
        clipPlaces.keep(queue[index].id, 0, queue[index].secs);
        return stopClip();
      }
      if (st.playing && st.isLoaded) began = true;
      if (began) calm();
      const was = s.state;
      const state = st.playing ? 'playing' : !st.isLoaded || st.isBuffering || !began ? 'loading' : 'paused';
      if (index > 0 || st.currentTime >= goal - 1) goal = 0;
      show(index, { state, at: goal || st.currentTime, length: st.duration > 0 ? st.duration : queue[index].secs });
      if (state === 'playing' || (state === 'paused' && was !== 'paused')) keepPlace(state === 'paused');
    });
    try {
      // Android stops a sound of the background after a few minutes unless it has the media controls.
      p.setActiveForLockScreen(true, words(0), { showSeekForward: false, showSeekBackward: false, showNextTrack: true, showPreviousTrack: true });
    } catch {
      // no media controls on this platform
    }
    if (start > 0) void p.seekTo(start).catch(() => undefined);
    p.play();
    watch();
  } catch {
    fail();
  }
}

/** Pauses what is heard, or goes on from its place; after a failure it tries again from the same clip. */
export function toggleClip(): void {
  if (s.state === 'failed') {
    const from = tracks.findIndex((t) => t.id === s.track?.id);
    void playClips(appName, tracks.slice(Math.max(0, from)));
  } else if (s.state === 'paused') list?.play();
  else list?.pause();
}
export function seekClip(at: number): void {
  if (!list || !s.length) return;
  const to = Math.max(0, Math.min(s.length, at));
  goal = 0;
  clipPlaces.keep(s.track?.id ?? '', to, s.length);
  void list.seekTo(to).catch(() => undefined);
  set({ ...s, at: to });
}
