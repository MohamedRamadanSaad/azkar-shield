/**
 * Recitation, ayah by ayah: plays the plan from domain/quranSettings (one ayah,
 * a range or on to the end, each ayah and the range repeated, a silence after
 * each ayah), and tells the screens which ayah is being recited.
 *
 * The controller only needs a small audio port, so tests drive it with a fake;
 * the app uses expo-audio (expoAudioPort).
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { ayahAudioUrl, firstStep, nextStep, pauseAfter, type ListenPlan, type ListenStep } from '../domain/quranSettings';
import { saveAyah, savedUri } from './recitationCache';

/** What the phone shows in its media controls, and whether to play on in the background. */
export interface NowPlaying {
  readonly title: string;
  readonly artist: string;
  readonly background: boolean;
}

export interface AudioPort {
  /** Loads and plays a file; `onEnd` gets the seconds it took, `onFail` is called when it cannot play. */
  play(url: string, onEnd: (took: number) => void, onFail: () => void, now?: NowPlaying): void;
  pause(): void;
  resume(): void;
  stop(): void;
}

export interface ListenState {
  readonly active: boolean;
  readonly playing: boolean;
  /** In the silence after an ayah. */
  readonly waiting: boolean;
  readonly failed: boolean;
  readonly plan: ListenPlan | null;
  readonly step: ListenStep | null;
  readonly reciter: string;
  readonly pause: number;
}

const IDLE: ListenState = { active: false, playing: false, waiting: false, failed: false, plan: null, step: null, reciter: '', pause: 0 };

/** How a recitation is played, beside its plan. */
export interface ListenOptions {
  /** Save each ayah on the phone and play saved ones from there. */
  readonly keep?: boolean;
  /** Play on after the mushaf closes or the phone locks. */
  readonly background?: boolean;
  /** The media controls' title for an ayah, and the reciter's name. */
  readonly title?: (g: number) => string;
  readonly artist?: string;
  /** Called when the plan has been recited to its end (not when stopped). */
  readonly onDone?: () => void;
}

/** Where the files come from: the saved copy or the internet. Tests pass their own. */
export interface AyahFiles {
  source(reciter: string, g: number, keep: boolean): string;
  save(reciter: string, g: number): void;
}

export const phoneFiles: AyahFiles = {
  source: (reciter, g, keep) => (keep && savedUri(reciter, g)) || ayahAudioUrl(reciter, g),
  save: saveAyah,
};
const streamOnly: AyahFiles = { source: (reciter, g) => ayahAudioUrl(reciter, g), save: () => undefined };

export interface ListenController {
  state(): ListenState;
  subscribe(fn: (s: ListenState) => void): () => void;
  start(plan: ListenPlan, reciter: string, pause: number, options?: ListenOptions): void;
  toggle(): void;
  stop(): void;
  /** To the next (+1) or previous (-1) ayah within the plan. */
  skip(dir: 1 | -1): void;
}

export function createListenController(
  port: AudioPort,
  timers: { set: (fn: () => void, ms: number) => unknown; clear: (h: unknown) => void } = { set: setTimeout, clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) },
  files: AyahFiles = streamOnly,
): ListenController {
  let s: ListenState = IDLE;
  let opts: ListenOptions = {};
  let wait: unknown = null;
  /** The ayah due after the current silence (kept when paused in it). */
  let pending: ListenStep | null = null;
  let token = 0;
  const subs = new Set<(s: ListenState) => void>();
  const set = (next: Partial<ListenState>) => {
    s = { ...s, ...next };
    subs.forEach((f) => f(s));
  };
  const clearWait = () => {
    if (wait !== null) timers.clear(wait);
    wait = null;
  };
  const playStep = (step: ListenStep) => {
    const mine = ++token;
    pending = null;
    set({ step, playing: true, waiting: false, failed: false });
    const keep = opts.keep === true;
    if (keep && s.plan) {
      files.save(s.reciter, step.g);
      // The next ayah is fetched ahead, so it plays from the phone without a gap.
      const ahead = nextStep(s.plan, step);
      if (ahead && ahead.g !== step.g) files.save(s.reciter, ahead.g);
    }
    port.play(
      files.source(s.reciter, step.g, keep),
      (took) => {
        if (mine !== token || !s.plan) return;
        const next = nextStep(s.plan, step);
        if (!next) {
          set({ ...IDLE });
          opts.onDone?.();
          return;
        }
        const secs = pauseAfter(s.pause, took);
        if (secs <= 0) return playStep(next);
        pending = next;
        set({ waiting: true });
        wait = timers.set(() => {
          wait = null;
          pending = null;
          if (mine === token) playStep(next);
        }, secs * 1000);
      },
      () => mine === token && set({ playing: false, failed: true }),
      { title: opts.title?.(step.g) ?? '', artist: opts.artist ?? '', background: opts.background === true },
    );
  };
  return {
    state: () => s,
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    start(plan, reciter, pause, options = {}) {
      clearWait();
      port.stop();
      opts = options;
      s = { ...IDLE, active: true, plan, reciter, pause };
      playStep(firstStep(plan));
    },
    toggle() {
      if (!s.active || !s.step) return;
      if (s.failed) return playStep(s.step);
      if (s.playing) {
        clearWait();
        port.pause();
        set({ playing: false, waiting: false });
      } else if (pending) {
        playStep(pending);
      } else {
        set({ playing: true });
        port.resume();
      }
    },
    stop() {
      token++;
      pending = null;
      clearWait();
      port.stop();
      set({ ...IDLE });
    },
    skip(dir) {
      if (!s.plan || !s.step) return;
      const g = Math.max(s.plan.from, Math.min(s.plan.to, s.step.g + dir));
      clearWait();
      port.stop();
      playStep({ g, ayahRound: 1, rangeRound: s.step.rangeRound });
    },
  };
}

/** The app's audio port: one expo-audio player for every ayah, with the phone's media controls when playing on in the background. */
export function expoAudioPort(): AudioPort {
  let player: AudioPlayer | null = null;
  let sub: { remove: () => void } | null = null;
  let failTimer: ReturnType<typeof setTimeout> | null = null;
  let lockScreen = false;
  const done = () => {
    sub?.remove();
    sub = null;
    if (failTimer) clearTimeout(failTimer);
    failTimer = null;
  };
  const media = (p: AudioPlayer, now: NowPlaying | undefined) => {
    const bg = now?.background === true;
    // Media controls need exclusive focus; in the foreground other sounds are only lowered.
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: bg, interruptionMode: bg ? 'doNotMix' : 'duckOthers' }).catch(() => undefined);
    const meta = { title: now?.title ?? '', artist: now?.artist ?? '' };
    try {
      if (bg && !lockScreen) {
        p.setActiveForLockScreen(true, meta, { showSeekForward: false, showSeekBackward: false });
        lockScreen = true;
      } else if (bg) {
        p.updateLockScreenMetadata(meta);
      } else if (lockScreen) {
        p.setActiveForLockScreen(false);
        lockScreen = false;
      }
    } catch {
      // no media controls on this platform
    }
  };
  return {
    play(url, onEnd, onFail, now) {
      done();
      if (!player) player = createAudioPlayer(null, { updateInterval: 250 });
      const p = player;
      media(p, now);
      p.replace({ uri: url });
      // No sound after 20 s (no connection, missing file): say so instead of waiting.
      failTimer = setTimeout(() => {
        if (!p.isLoaded) {
          done();
          onFail();
        }
      }, 20000);
      sub = p.addListener('playbackStatusUpdate', (st) => {
        if (st.isLoaded && failTimer) {
          clearTimeout(failTimer);
          failTimer = null;
        }
        if (st.didJustFinish) {
          done();
          onEnd(st.duration || st.currentTime || 0);
        }
      });
      p.play();
    },
    pause: () => player?.pause(),
    resume: () => player?.play(),
    stop: () => {
      done();
      player?.pause();
      if (player && lockScreen) {
        try {
          player.setActiveForLockScreen(false);
        } catch {
          // already off
        }
        lockScreen = false;
      }
    },
  };
}

let shared: ListenController | null = null;
/** The app's one recitation (so it keeps playing across the Quran screens). */
export const listenController = () => (shared ??= createListenController(expoAudioPort(), undefined, phoneFiles));
