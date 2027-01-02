/**
 * Recitation, ayah by ayah: plays the plan from domain/quranSettings (one ayah,
 * a range or on to the end, each ayah and the range repeated, a silence after
 * each ayah), and tells the screens which ayah is being recited.
 *
 * The ayahs and the silences between them are queued in one native playlist,
 * so sound never stops between ayahs. On Android the app is frozen soon after
 * playback stops when it is in the background (1.0.59 finished the ayah and
 * went quiet): with the queue, the phone plays on by itself and the app only
 * follows which item is playing and tops the queue up a few items ahead.
 * Silences are short silent clips (1 s and 10 s), not timers.
 *
 * The controller only needs a small queue port, so tests drive it with a fake;
 * the app uses an expo-audio playlist (expoQueuePort).
 */
import { createAudioPlaylist, setAudioModeAsync, type AudioPlaylist, type AudioPlaylistStatus } from 'expo-audio';
import { clipVoice } from './oneVoice';
import { Asset } from 'expo-asset';
import { ayahAudioUrl, firstStep, nextStep, pauseAfter, PAUSE_AS_LONG, type ListenPlan, type ListenStep } from '../domain/quranSettings';
import { saveAyah, savedUri } from './recitationCache';

/** What the phone shows in its media controls, and whether to play on in the background. */
export interface NowPlaying {
  readonly title: string;
  readonly artist: string;
  readonly background: boolean;
}

/** One item of the queue: an ayah's file, or a silent clip. */
export type QueueSource = { readonly ayah: string } | { readonly silence: 1 | 10 };

export interface QueueEvents {
  /** The item now playing. */
  index(i: number): void;
  /** How long item i lasts, once its file is loaded. */
  duration(i: number, seconds: number): void;
  /** The queue played to its end. */
  ended(): void;
  /** The item now playing cannot be played (no connection, missing file). */
  failed(): void;
}

export interface QueuePort {
  /** Replaces the queue and plays it from its first item. */
  load(items: readonly QueueSource[], now: NowPlaying, on: QueueEvents): void;
  append(items: readonly QueueSource[]): void;
  insert(index: number, items: readonly QueueSource[]): void;
  skipTo(i: number): void;
  pause(): void;
  resume(): void;
  stop(): void;
  nowPlaying(now: NowPlaying): void;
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

/** Silent clips adding up to `seconds` (10 s clips, then 1 s ones). */
export function silenceOf(seconds: number): QueueSource[] {
  const s = Math.max(0, Math.round(seconds));
  return [...Array<QueueSource>(Math.floor(s / 10)).fill({ silence: 10 }), ...Array<QueueSource>(s % 10).fill({ silence: 1 })];
}

/** Items kept queued after the one playing. */
const AHEAD = 6;

type Item = { readonly kind: 'ayah'; readonly step: ListenStep } | { readonly kind: 'silence'; readonly after: ListenStep };

export function createListenController(port: QueuePort, files: AyahFiles = streamOnly): ListenController {
  let s: ListenState = IDLE;
  let opts: ListenOptions = {};
  let items: Item[] = [];
  let index = 0;
  /** The last ayah step generated into the queue (null once the plan is all queued). */
  let tail: ListenStep | null = null;
  let token = 0;
  const subs = new Set<(s: ListenState) => void>();
  const set = (next: Partial<ListenState>) => {
    s = { ...s, ...next };
    subs.forEach((f) => f(s));
  };
  const now = (g: number): NowPlaying => ({ title: opts.title?.(g) ?? '', artist: opts.artist ?? '', background: opts.background === true });
  const keep = () => opts.keep === true;
  const fixedPause = () => (s.pause === PAUSE_AS_LONG ? 0 : pauseAfter(s.pause, 0));

  /**
   * Queue items from `start` (itself included, or only what follows it), at least `min` of them:
   * each ayah, with the fixed silence before every ayah but the first. `last` is the last ayah
   * queued while the plan goes on, or null once all of it is queued.
   */
  const generate = (start: ListenStep, includeStart: boolean, min: number): { list: Item[]; sources: QueueSource[]; last: ListenStep | null } => {
    const list: Item[] = [];
    const sources: QueueSource[] = [];
    let prev: ListenStep | null = includeStart ? null : start;
    let step: ListenStep | null = includeStart ? start : s.plan ? nextStep(s.plan, start) : null;
    while (step && list.length < min) {
      if (prev)
        for (const clip of silenceOf(fixedPause())) {
          list.push({ kind: 'silence', after: prev });
          sources.push(clip);
        }
      list.push({ kind: 'ayah', step });
      sources.push({ ayah: files.source(s.reciter, step.g, keep()) });
      prev = step;
      step = s.plan ? nextStep(s.plan, step) : null;
    }
    return { list, sources, last: step ? prev : null };
  };

  const topUp = () => {
    if (!tail || items.length - index > AHEAD) return;
    const more = generate(tail, false, AHEAD);
    items = items.concat(more.list);
    tail = more.last;
    if (more.sources.length) port.append(more.sources);
  };

  const events = (mine: number): QueueEvents => ({
    index(i) {
      if (mine !== token) return;
      index = i;
      const it = items[i];
      if (!it) return;
      if (it.kind === 'ayah') {
        set({ step: it.step, waiting: false, failed: false });
        port.nowPlaying(now(it.step.g));
        if (keep() && s.plan) {
          files.save(s.reciter, it.step.g);
          // the next ayah is saved ahead, so a later recitation plays it from the phone
          const ahead = nextStep(s.plan, it.step);
          if (ahead && ahead.g !== it.step.g) files.save(s.reciter, ahead.g);
        }
      } else set({ waiting: true });
      topUp();
    },
    duration(i, seconds) {
      // «بطول الآية»: the silence after an ayah lasts as long as the ayah, once its length is known.
      if (mine !== token || s.pause !== PAUSE_AS_LONG) return;
      const it = items[i];
      if (!it || it.kind !== 'ayah' || items[i + 1]?.kind === 'silence') return;
      const isLast = !s.plan || (!nextStep(s.plan, it.step) && i === items.length - 1);
      if (isLast) return;
      const clips = silenceOf(pauseAfter(PAUSE_AS_LONG, seconds));
      if (!clips.length) return;
      items.splice(i + 1, 0, ...clips.map((): Item => ({ kind: 'silence', after: it.step })));
      port.insert(i + 1, clips);
    },
    ended() {
      if (mine !== token || tail) return;
      token++;
      set({ ...IDLE });
      opts.onDone?.();
    },
    failed() {
      if (mine !== token) return;
      set({ playing: false, failed: true });
    },
  });

  /** (Re)starts the queue at an ayah step. */
  const playFrom = (step: ListenStep) => {
    const mine = ++token;
    const first = generate(step, true, AHEAD + 1);
    items = first.list;
    index = 0;
    tail = first.last;
    set({ step, playing: true, waiting: false, failed: false });
    port.load(first.sources, now(step.g), events(mine));
    if (keep()) files.save(s.reciter, step.g);
  };

  return {
    state: () => s,
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    start(plan, reciter, pause, options = {}) {
      token++;
      port.stop();
      opts = options;
      s = { ...IDLE, active: true, plan, reciter, pause };
      playFrom(firstStep(plan));
    },
    toggle() {
      if (!s.active || !s.step) return;
      if (s.failed) return playFrom(s.step);
      if (s.playing) {
        port.pause();
        set({ playing: false });
      } else {
        port.resume();
        set({ playing: true });
      }
    },
    stop() {
      token++;
      port.stop();
      items = [];
      tail = null;
      set({ ...IDLE });
    },
    skip(dir) {
      if (!s.plan || !s.step) return;
      const g = Math.max(s.plan.from, Math.min(s.plan.to, s.step.g + dir));
      playFrom({ g, ayahRound: 1, rangeRound: s.step.rangeRound });
    },
  };
}

/** The silent clips' files, resolved once from the app's assets. */
const SILENCE_MODULES = { 1: require('../../assets/audio/silence-1s.mp3'), 10: require('../../assets/audio/silence-10s.mp3') } as const; // eslint-disable-line @typescript-eslint/no-require-imports
const silenceUri: Partial<Record<1 | 10, string>> = {};
export async function prepareSilence(): Promise<void> {
  for (const k of [1, 10] as const) {
    if (silenceUri[k]) continue;
    const a = Asset.fromModule(SILENCE_MODULES[k]);
    await a.downloadAsync();
    silenceUri[k] = a.localUri ?? a.uri;
  }
}

/** The app's queue port: one expo-audio playlist, with the phone's media controls when playing on in the background. */
export function expoQueuePort(): QueuePort {
  let list: AudioPlaylist | null = null;
  let subs: { remove: () => void }[] = [];
  let failTimer: ReturnType<typeof setTimeout> | null = null;
  let lockScreen = false;
  let lastIndex = -1;
  let lastDuration = -1;
  let on: QueueEvents | null = null;
  const src = (q: QueueSource) => ('ayah' in q ? { uri: q.ayah } : { uri: silenceUri[q.silence] ?? '' });
  const clearFail = () => {
    if (failTimer) clearTimeout(failTimer);
    failTimer = null;
  };
  // No sound 20 s after an item starts (no connection, missing file): say so instead of waiting.
  const watch = () => {
    clearFail();
    failTimer = setTimeout(() => {
      if (list && !list.isLoaded) on?.failed();
    }, 20000);
  };
  const release = () => {
    clearFail();
    subs.forEach((x) => x.remove());
    subs = [];
    if (list) {
      try {
        if (lockScreen) list.clearLockScreenControls();
        list.pause();
        (list as unknown as { release?: () => void }).release?.();
      } catch {
        // already released
      }
    }
    lockScreen = false;
    list = null;
  };
  const media = (now: NowPlaying) => {
    const bg = now.background;
    clipVoice.hush();
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: bg, interruptionMode: bg ? 'doNotMix' : 'duckOthers' }).catch(() => undefined);
    if (!list) return;
    const meta = { title: now.title, artist: now.artist };
    try {
      if (bg && !lockScreen) {
        list.setActiveForLockScreen(true, meta, { showSeekForward: false, showSeekBackward: false });
        lockScreen = true;
      } else if (bg) list.updateLockScreenMetadata(meta);
    } catch {
      // no media controls on this platform
    }
  };
  return {
    load(items, now, events) {
      release();
      on = events;
      lastIndex = -1;
      lastDuration = -1;
      void prepareSilence().then(() => {
        if (on !== events) return; // stopped or restarted meanwhile
        const p = createAudioPlaylist({ sources: items.map(src), updateInterval: 300 });
        list = p;
        media(now);
        subs.push(
          p.addListener('playlistStatusUpdate', (st: AudioPlaylistStatus & { error?: unknown }) => {
            if (st.currentIndex !== lastIndex) {
              lastIndex = st.currentIndex;
              lastDuration = -1;
              watch();
              events.index(st.currentIndex);
            }
            if (st.isLoaded) clearFail();
            if (st.duration > 0 && st.duration !== lastDuration) {
              lastDuration = st.duration;
              events.duration(st.currentIndex, st.duration);
            }
            if (st.error) events.failed();
            if (st.didJustFinish && st.currentIndex >= p.trackCount - 1) events.ended();
          }),
        );
        p.play();
        watch();
      });
    },
    append(items) {
      items.forEach((q) => list?.add(src(q)));
    },
    insert(index, items) {
      items.forEach((q, k) => list?.insert(src(q), index + k));
    },
    skipTo(i) {
      list?.skipTo(i);
    },
    pause: () => list?.pause(),
    resume: () => list?.play(),
    stop: () => {
      on = null;
      release();
    },
    nowPlaying: (now) => media(now),
  };
}

let shared: ListenController | null = null;
/** The app's one recitation controller, shared by every mushaf screen. */
export const listenController = () => (shared ??= createListenController(expoQueuePort(), phoneFiles));
