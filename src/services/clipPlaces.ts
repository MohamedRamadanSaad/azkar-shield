/**
 * Where he stopped in each long clip of «المكتبة الصوتية» (Mohamed, 1 Jan 2027: «يسيف عنده لحد الحته اللي هو سامع عندها»):
 * played again, it goes on from there. A short one always starts from its beginning.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'clips.places.v1';
const LONG = 120;
/** This near either end there is nothing to go back to. */
const EDGE = 10;
const MOST = 100;
/** Written to the phone this often while it is heard, and at each stop. */
const EVERY = 10_000;

let places: Readonly<Record<string, number>> = {};
let loading: Promise<void> | null = null;
let wrote = 0;
const subs = new Set<() => void>();

/** After what was kept before is read, so that none of it is written over. */
const write = () => {
  wrote = Date.now();
  void clipPlaces.load().then(() => AsyncStorage.setItem(KEY, JSON.stringify(places)).catch(() => undefined));
};

export const clipPlaces = {
  /** In seconds; 0 when it starts from its beginning. */
  of: (id: string): number => places[id] ?? 0,
  /** Of the clips whose id begins so, the one heard last that he has not finished. */
  last: (start: string): string | undefined => Object.keys(places).filter((id) => id.startsWith(start)).pop(),
  subscribe(fn: () => void) {
    subs.add(fn);
    return () => void subs.delete(fn);
  },
  load: (): Promise<void> =>
    (loading ??= (async () => {
      try {
        const kept = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}') as Record<string, unknown>;
        const good = Object.entries(kept).filter((e): e is [string, number] => typeof e[1] === 'number' && e[1] > 0);
        // What was heard meanwhile is newer.
        places = { ...Object.fromEntries(good), ...places };
        subs.forEach((fn) => fn());
      } catch {
        // none kept, or not readable: all start from their beginning
      }
    })()),
  /** `now`: it stopped here, so it is written at once. */
  keep(id: string, at: number, length: number, now = false): void {
    const { [id]: was, ...others } = places;
    const back = length >= LONG && at > EDGE && at < length - EDGE;
    if (!back && was === undefined) return;
    // The one heard last is last, and the oldest go first.
    places = Object.fromEntries([...Object.entries(others).slice(back ? 1 - MOST : 0), ...(back ? [[id, Math.floor(at)] as const] : [])]);
    subs.forEach((fn) => fn());
    if (now || !back || Date.now() - wrote > EVERY) write();
  },
};
