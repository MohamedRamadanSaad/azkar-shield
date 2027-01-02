/**
 * What the site says about the decoration and the moving words, kept on the phone for the next opening. Nothing of the
 * person's is sent. It never fails to its callers: with no answer, what was kept stands, and before that the default.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { cleanNotices, DEFAULT_NOTICES, type Notices } from '../domain/decor';

export const DECOR_URL = 'https://sabil-elmomneen.org/api/decor';
const KEY = 'decor.v1';
/** A picture of his own for the sheikh of «الإعلان المتحرك». */
export const picturesAt = (id: number) => `${DECOR_URL}/pictures/${id}`;
const DAY_KEY = 'decor.party';
const STAGED_KEY = 'decor.staged';
const TIMEOUT = 12_000;
/** Coming back to the app soon after does not ask again. */
const FRESH_MS = 10 * 60_000;

export interface DecorState {
  readonly notices: Notices;
  /** What was kept has been read: nothing is drawn before. */
  readonly ready: boolean;
  /** The day of the last celebration that came by itself. */
  readonly partyDay: string;
  /** The day and the thing the sheikh last came with. */
  readonly staged: string;
  /** «تجربة الزينة» of the test tools: shown now, whatever the days are. For as long as the app is open. */
  readonly trial: boolean;
  /** Each press on it is a celebration. */
  readonly asked: number;
}
let now: DecorState = { notices: DEFAULT_NOTICES, ready: false, partyDay: '', staged: '', trial: false, asked: 0 };
const listeners = new Set<() => void>();
const set = (part: Partial<DecorState>) => {
  now = { ...now, ...part };
  listeners.forEach((f) => f());
};
let begun: Promise<void> | null = null;
let askedAt = 0;

function begin(): Promise<void> {
  begun ??= (async () => {
    try {
      const [[, kept], [, day], [, staged]] = (await AsyncStorage.multiGet([KEY, DAY_KEY, STAGED_KEY])) as [string, string | null][] as [[string, string | null], [string, string | null], [string, string | null]];
      let notices: Notices | null = null;
      try {
        notices = cleanNotices(JSON.parse(kept ?? 'null'));
      } catch {
        // Nothing readable was kept.
      }
      set({ notices: notices ?? now.notices, partyDay: day ?? '', staged: staged ?? '', ready: true });
    } catch {
      set({ ready: true });
    }
  })();
  return begun;
}

export const decor = {
  get: (): DecorState => now,
  subscribe(f: () => void): () => void {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
  /** At the opening, and whenever the app is in front again. */
  async refresh(force = false): Promise<void> {
    await begin();
    if (!force && Date.now() - askedAt < FRESH_MS) return;
    askedAt = Date.now();
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), TIMEOUT);
    try {
      const res = await fetch(DECOR_URL, { signal: stop.signal });
      const said: unknown = res.ok ? await res.json() : null;
      const notices = cleanNotices(said);
      if (!notices) return;
      if (JSON.stringify(notices) !== JSON.stringify(now.notices)) set({ notices });
      // As the site said it: it is read again in the same way at the next opening.
      await AsyncStorage.setItem(KEY, JSON.stringify(said));
    } catch {
      // No internet: asked again at the next opening.
      askedAt = 0;
    } finally {
      clearTimeout(timer);
    }
  },
  partied(day: string): void {
    set({ partyDay: day });
    void AsyncStorage.setItem(DAY_KEY, day).catch(() => undefined);
  },
  staged(what: string): void {
    if (now.staged === what) return;
    set({ staged: what });
    void AsyncStorage.setItem(STAGED_KEY, what).catch(() => undefined);
  },
  trial(on: boolean): void {
    set({ trial: on, asked: on ? now.asked + 1 : now.asked });
  },
  /** For tests. */
  reset(): void {
    begun = null;
    askedAt = 0;
    now = { notices: DEFAULT_NOTICES, ready: false, partyDay: '', staged: '', trial: false, asked: 0 };
    listeners.clear();
  },
};
