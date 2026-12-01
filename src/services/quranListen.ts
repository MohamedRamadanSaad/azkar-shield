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

export interface AudioPort {
  /** Loads and plays a file; `onEnd` gets the seconds it took, `onFail` is called when it cannot play. */
  play(url: string, onEnd: (took: number) => void, onFail: () => void): void;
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

export interface ListenController {
  state(): ListenState;
  subscribe(fn: (s: ListenState) => void): () => void;
  start(plan: ListenPlan, reciter: string, pause: number): void;
  toggle(): void;
  stop(): void;
  /** To the next (+1) or previous (-1) ayah within the plan. */
  skip(dir: 1 | -1): void;
}

export function createListenController(port: AudioPort, timers: { set: (fn: () => void, ms: number) => unknown; clear: (h: unknown) => void } = { set: setTimeout, clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) }): ListenController {
  let s: ListenState = IDLE;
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
    port.play(
      ayahAudioUrl(s.reciter, step.g),
      (took) => {
        if (mine !== token || !s.plan) return;
        const next = nextStep(s.plan, step);
        if (!next) return set({ ...IDLE });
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
    );
  };
  return {
    state: () => s,
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    start(plan, reciter, pause) {
      clearWait();
      port.stop();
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

/** The app's audio port: one expo-audio player, streaming each ayah's file. */
export function expoAudioPort(): AudioPort {
  let player: AudioPlayer | null = null;
  let sub: { remove: () => void } | null = null;
  let failTimer: ReturnType<typeof setTimeout> | null = null;
  const done = () => {
    sub?.remove();
    sub = null;
    if (failTimer) clearTimeout(failTimer);
    failTimer = null;
  };
  return {
    play(url, onEnd, onFail) {
      done();
      setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => undefined);
      if (!player) player = createAudioPlayer(null, { updateInterval: 250 });
      const p = player;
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
    },
  };
}

let shared: ListenController | null = null;
/** The app's one recitation (so it keeps playing across the Quran screens). */
export const listenController = () => (shared ??= createListenController(expoAudioPort()));
