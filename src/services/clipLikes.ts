/**
 * The heart on a clip (Mohamed, 2 Jan 2027, design ٢): put with a touch and taken back with another. It shows at once; the site
 * then says how many there are, and where it does not answer the heart goes back as it was.
 *
 * Nothing about the reader is sent: a number this phone made up for the hearts alone, so it counts once.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ACADEMY_URL } from '../domain/academy';
import type { Clip } from '../domain/clips';

const KEY = 'clips.liked.v1';
const TIMEOUT = 15_000;

export interface ClipHearts {
  /** The clips this phone has a heart on. */
  readonly mine: readonly string[];
  /** What the site last said after a touch here; the list's own number stands for the others. */
  readonly counts: Readonly<Record<string, number>>;
}

let now: ClipHearts = { mine: [], counts: {} };
let reader = '';
let begun: Promise<void> | null = null;
/** Those on their way: a second touch waits for the first. */
const busy = new Set<string>();
const subs = new Set<() => void>();
const set = (next: ClipHearts) => {
  now = next;
  subs.forEach((fn) => fn());
};
const madeUp = () => Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10).padEnd(8, '0')).join('');

const load = (): Promise<void> =>
  (begun ??= (async () => {
    let kept: { readonly mine?: unknown; readonly reader?: unknown } = {};
    try {
      kept = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}') as typeof kept;
    } catch {
      // Nothing readable was kept: no hearts.
    }
    reader = typeof kept.reader === 'string' && /^[a-z0-9]{16,64}$/.test(kept.reader) ? kept.reader : madeUp();
    const mine = Array.isArray(kept.mine) ? kept.mine.filter((x): x is string => typeof x === 'string') : [];
    if (mine.length) set({ ...now, mine });
  })());

async function send(id: string, on: boolean): Promise<number> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  try {
    const res = await fetch(`${ACADEMY_URL}/v1/clips/${id}/like`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reader, on }), signal: stop.signal });
    const { likes } = (await res.json()) as { likes?: unknown };
    if (!res.ok || typeof likes !== 'number') throw new Error('like');
    return likes;
  } finally {
    clearTimeout(timer);
  }
}

export const clipLikes = {
  get: (): ClipHearts => now,
  subscribe(fn: () => void): () => void {
    subs.add(fn);
    return () => void subs.delete(fn);
  },
  load,
  async press(clip: Clip): Promise<void> {
    await load();
    const { id } = clip;
    if (busy.has(id)) return;
    busy.add(id);
    const on = !now.mine.includes(id);
    const before = now.counts[id] ?? clip.likes ?? 0;
    const mark = (has: boolean, count: number) => set({ mine: has ? [...now.mine.filter((x) => x !== id), id] : now.mine.filter((x) => x !== id), counts: { ...now.counts, [id]: count } });
    mark(on, Math.max(0, before + (on ? 1 : -1)));
    try {
      mark(on, await send(id, on));
      await AsyncStorage.setItem(KEY, JSON.stringify({ mine: now.mine, reader }));
    } catch {
      mark(!on, before);
    } finally {
      busy.delete(id);
    }
  },
  /** A new list came: its numbers are the newer ones. */
  listed(): void {
    if (Object.keys(now.counts).length && !busy.size) set({ ...now, counts: {} });
  },
  /** For the tests: as when the app opens. */
  reset(): void {
    begun = null;
    reader = '';
    now = { mine: [], counts: {} };
  },
};
