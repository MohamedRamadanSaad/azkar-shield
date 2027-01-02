/**
 * How many clips of «سحابة درع المسلم الصوتية» are new to him (Mohamed, 2 Jan 2027: «يكون في رقم ظاهر على الصوتيات الإسلامية في المزيد»):
 * those the site has that he has not had before him in the page. Asked for at the opening and when the app is in front again,
 * not more than once in ten minutes; without internet the last list stands. It never fails to its callers.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Clip } from '../domain/clips';
import { newClips, savedClips } from './clips';

const KEY = 'clips.seen.v1';
const FRESH_MS = 10 * 60_000;

let listed: readonly string[] = [];
/** Null until what was kept is read: nothing is said before. */
let seen: readonly string[] | null = null;
let begun: Promise<void> | null = null;
let askedAt = 0;
let count = 0;
const subs = new Set<() => void>();

const tell = () => {
  const had = new Set(seen ?? []);
  const now = seen ? listed.filter((id) => !had.has(id)).length : 0;
  if (now === count) return;
  count = now;
  subs.forEach((fn) => fn());
};
const begin = (): Promise<void> =>
  (begun ??= (async () => {
    let kept: unknown = null;
    try {
      kept = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
    } catch {
      // Nothing readable was kept: all are new.
    }
    seen = [...(Array.isArray(kept) ? kept.filter((x): x is string => typeof x === 'string') : []), ...(seen ?? [])];
    if (!listed.length) listed = ((await savedClips())?.clips ?? []).map((c) => c.id);
    tell();
  })());

export const clipNews = {
  get: (): number => count,
  subscribe(fn: () => void): () => void {
    subs.add(fn);
    return () => void subs.delete(fn);
  },
  async refresh(): Promise<void> {
    await begin();
    if (Date.now() - askedAt < FRESH_MS) return;
    askedAt = Date.now();
    try {
      listed = (await newClips()).clips.map((c) => c.id);
      tell();
    } catch {
      // No internet: asked again at the next opening.
      askedAt = 0;
    }
  },
  /** They are before him in the page. */
  async saw(clips: readonly Clip[]): Promise<void> {
    await begin();
    const had = new Set(seen ?? []);
    const more = clips.map((c) => c.id).filter((id) => !had.has(id));
    if (!more.length) return;
    // Those the site took away are forgotten with time.
    seen = [...(seen ?? []), ...more].slice(-400);
    tell();
    await AsyncStorage.setItem(KEY, JSON.stringify(seen)).catch(() => undefined);
  },
  /** For tests. */
  reset(): void {
    listed = [];
    seen = null;
    begun = null;
    askedAt = 0;
    count = 0;
    subs.clear();
  },
};
