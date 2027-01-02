/**
 * «علامة عند دقيقة محددة» (Mohamed, 2 Jan 2027: «بحيث اقدر اكمل من عندها مره اخري»): the places he marked in the sounds of
 * «المكتبة الصوتية», kept on the phone with what is needed to hear each again.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Clip } from '../domain/clips';

const KEY = 'clips.marks.v1';
const MOST = 300;

export interface ClipMark {
  /** In seconds. */
  readonly at: number;
  readonly clip: Clip;
  /** Its card's colour. */
  readonly color: string;
}

let marks: readonly ClipMark[] = [];
let begun: Promise<void> | null = null;
const subs = new Set<() => void>();
const set = (next: readonly ClipMark[]) => {
  marks = next;
  subs.forEach((fn) => fn());
};
const same = (a: ClipMark, b: ClipMark) => a.clip.id === b.clip.id && a.at === b.at;
const good = (m: ClipMark | null) => typeof m?.at === 'number' && typeof m.color === 'string' && typeof m.clip?.id === 'string' && typeof m.clip.name === 'string';

const load = (): Promise<void> =>
  (begun ??= (async () => {
    try {
      const kept = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]') as ClipMark[];
      if (Array.isArray(kept) && kept.length) set([...kept.filter(good), ...marks]);
    } catch {
      // Nothing readable was kept: no marks.
    }
  })());
const write = async (next: readonly ClipMark[]) => {
  set(next);
  await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
};

export const clipMarks = {
  /** The newest last. */
  get: (): readonly ClipMark[] => marks,
  subscribe(fn: () => void): () => void {
    subs.add(fn);
    return () => void subs.delete(fn);
  },
  load,
  async add(m: ClipMark): Promise<void> {
    await load();
    const { id, name, about, secs, type, wave, url, group } = m.clip;
    const clip: Clip = { id, name, about, secs, type, ...(wave ? { wave } : {}), ...(url ? { url } : {}), ...(group ? { group } : {}) };
    await write([...marks.filter((x) => !same(x, m)), { ...m, clip }].slice(-MOST));
  },
  async drop(m: ClipMark): Promise<void> {
    await load();
    await write(marks.filter((x) => !same(x, m)));
  },
  /** For the tests: as when the app opens. */
  reset(): void {
    begun = null;
    marks = [];
  },
};
