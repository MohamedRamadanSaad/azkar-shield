/**
 * The articles of «بريد درع المسلم»: asked from sabil-elmomneen.org, the newest kept on the phone, with what he read, saved
 * and said. One store for the header's icon and the mail's pages.
 *
 * Nothing about the reader is sent. A word said to an article goes with a number this phone made up for it alone; that an
 * article was opened, and for how long, goes with no number at all.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { cleanLetter, cleanPage, freshen, KEPT, LETTER_ALERT, mergeLetters, recount, type ComingLetter, type Letter, type LetterPage } from '../domain/letters';

export const LETTERS_URL = 'https://sabil-elmomneen.org/api/letters';
export const LETTERS_CHANNEL = 'letters';
const KEY = 'letters.v1';
const TIMEOUT = 15_000;
/** Opening the app again soon after does not ask again; opening the mail does. */
const FRESH_MS = 30 * 60_000;

export interface LettersState {
  readonly letters: readonly Letter[];
  readonly more: boolean;
  /** `idle` before the first asking. */
  readonly state: 'idle' | 'loading' | 'fresh' | 'offline';
  readonly seen: readonly number[];
  readonly saved: readonly Letter[];
  /** His word to each article. */
  readonly said: Readonly<Record<number, number>>;
}
interface Kept {
  readonly letters: readonly Letter[];
  readonly more: boolean;
  readonly seen: readonly number[];
  readonly saved: readonly Letter[];
  readonly said: Readonly<Record<number, number>>;
  readonly reader: string;
}

const START: LettersState = { letters: [], more: false, state: 'idle', seen: [], saved: [], said: {} };
let now: LettersState = START;
let reader = '';
let askedAt = 0;
let asking: Promise<void> | null = null;
let begun: Promise<void> | null = null;
const listeners = new Set<() => void>();
const set = (part: Partial<LettersState>, keep = true) => {
  now = { ...now, ...part };
  // One listener that fails does not stop the others, nor the store.
  listeners.forEach((f) => {
    try {
      f();
    } catch {
      // Its own part of the screen is behind LettersGuard.
    }
  });
  if (!keep) return;
  const { letters, more, seen, saved, said } = now;
  const kept: Kept = { letters: letters.slice(0, KEPT), more: more || letters.length > KEPT, seen: seen.slice(-400), saved, said, reader };
  void AsyncStorage.setItem(KEY, JSON.stringify(kept)).catch(() => undefined);
};
const madeUp = () => Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10).padEnd(8, '0')).join('');

function begin(): Promise<void> {
  begun ??= (async () => {
    // Whatever was kept, of whatever shape: the mail begins, with what can be read of it or as the first time.
    try {
      let k: Partial<Kept> | null = null;
      try {
        k = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as Partial<Kept> | null;
      } catch {
        // Nothing readable was kept.
      }
      const list = (x: unknown) => (Array.isArray(x) ? x.map(cleanLetter).filter((l): l is Letter => l !== null) : []);
      const said: Record<number, number> = {};
      if (k?.said && typeof k.said === 'object' && !Array.isArray(k.said))
        for (const [id, word] of Object.entries(k.said)) if (Number.isInteger(Number(id)) && Number.isInteger(word) && word >= 0 && word <= 3) said[Number(id)] = word;
      reader = typeof k?.reader === 'string' && k.reader.length >= 16 ? k.reader : madeUp();
      set({ letters: list(k?.letters), more: k?.more === true, seen: Array.isArray(k?.seen) ? k.seen.filter((n) => typeof n === 'number') : [], saved: list(k?.saved), said }, false);
    } catch {
      reader ||= madeUp();
    }
  })();
  return begun;
}

async function ask(url: string, init: RequestInit = {}): Promise<unknown> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  try {
    // What the phone kept of an earlier answer is not news.
    const res = await fetch(url, { cache: 'no-store', ...init, signal: stop.signal });
    if (!res.ok) throw new Error('letters');
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
async function page(before?: number): Promise<LetterPage> {
  const p = cleanPage(await ask(before === undefined ? LETTERS_URL : `${LETTERS_URL}?before=${before}`));
  if (!p) throw new Error('letters');
  return p;
}

export const lettersStore = {
  get: () => now,
  subscribe: (f: () => void) => {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
  /** What is kept, then the newest from the site. `title`: the notification's title in the app's language. */
  async refresh(force: boolean, title: string): Promise<void> {
    // It never fails to whoever called it: the worst is «لا يوجد اتصال».
    await begin();
    if (asking) return asking;
    if (!force && Date.now() - askedAt < FRESH_MS) return undefined;
    asking = (async () => {
      set({ state: 'loading' }, false);
      try {
        const p = await page();
        const first = now.letters.length === 0 && now.seen.length === 0;
        askedAt = Date.now();
        set({
          letters: freshen(now.letters, p),
          more: p.more,
          state: 'fresh',
          // The first time, only the newest is new to him.
          ...(first ? { seen: p.letters.slice(1).map((l) => l.id) } : {}),
          saved: now.saved.map((s) => p.letters.find((l) => l.id === s.id) ?? s),
        });
        await announce(p.coming, title).catch(() => undefined);
      } catch {
        set({ state: 'offline' }, false);
      } finally {
        asking = null;
      }
    })();
    return asking;
  },
  /** The ten before the last one here. Throws when they cannot come. */
  async older(): Promise<void> {
    const last = now.letters[now.letters.length - 1];
    if (!last || !now.more) return;
    const p = await page(last.id);
    // The ones of long ago are not new to him.
    set({ letters: mergeLetters(now.letters, p.letters), more: p.more && p.letters.length > 0, seen: [...new Set([...now.seen, ...p.letters.map((l) => l.id)])] });
  },
  read(id: number) {
    if (!now.seen.includes(id)) set({ seen: [...now.seen, id] });
  },
  /** It was opened (no `secs`), or read this long: `first` the first time for one opening. Nothing is said when it did not arrive. */
  async tell(id: number, secs?: number, first = false): Promise<void> {
    try {
      const got = await ask(`${LETTERS_URL}/${id}/${secs === undefined ? 'open' : 'time'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(secs === undefined ? {} : { secs, first }) });
      const { opens, avg, letter } = got as { opens?: unknown; avg?: unknown; letter?: unknown };
      if (typeof opens !== 'number' || typeof avg !== 'number') return;
      // The opening brings the article as it is now: what was changed in it at the site takes the place of what was kept (Mohamed, 2 Jan).
      const came = cleanLetter(letter);
      const change = (l: Letter) => (l.id === id ? (came?.id === id ? came : (cleanLetter({ ...l, opens, avg }) ?? l)) : l);
      set({ letters: now.letters.map(change), saved: now.saved.map(change) });
    } catch {
      // Without internet it is read all the same, and not counted.
    }
  },
  save(l: Letter) {
    set({ saved: now.saved.some((s) => s.id === l.id) ? now.saved.filter((s) => s.id !== l.id) : [l, ...now.saved] });
  },
  /** His word, or none when he takes it back. It shows at once, and goes back as it was if the site did not get it. */
  async say(id: number, word: number | null): Promise<boolean> {
    const was = now.said[id] ?? null;
    if (was === word) return true;
    const put = (from: number | null, to: number | null) => {
      const { [id]: _, ...rest } = now.said;
      const change = (l: Letter) => (l.id === id ? recount(l, from, to) : l);
      set({ said: to === null ? rest : { ...rest, [id]: to }, letters: now.letters.map(change), saved: now.saved.map(change) });
    };
    put(was, word);
    try {
      const got = (await ask(`${LETTERS_URL}/${id}/word`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reader, word }) })) as { words?: unknown };
      const words = got.words;
      if (Array.isArray(words)) {
        const change = (l: Letter) => (l.id === id ? (cleanLetter({ ...l, words }) ?? l) : l);
        set({ letters: now.letters.map(change), saved: now.saved.map(change) });
      }
      return true;
    } catch {
      if ((now.said[id] ?? null) === word) put(word, was);
      return false;
    }
  },
  /** What was kept of the site's articles is let go and asked again: what he saved, read and said stays. */
  forget() {
    askedAt = 0;
    set({ letters: [], more: false, state: 'idle' });
  },
  /** Tests only. */
  reset() {
    now = START;
    reader = '';
    askedAt = 0;
    asking = null;
    begun = null;
  },
};

/** How many he has not opened. */
export const unread = (s: LettersState): number => s.letters.filter((l) => !s.seen.includes(l.id)).length;

/** Those to come within the week, each at its time: a quiet notification, with no sound. */
export async function announce(coming: readonly ComingLetter[], title: string, api: typeof Notifications = Notifications): Promise<void> {
  const wanted = coming.filter((c) => Date.parse(c.at) > Date.now());
  const old = (await api.getAllScheduledNotificationsAsync()).filter((n) => n.identifier.startsWith(LETTER_ALERT));
  for (const n of old) if (!wanted.some((c) => `${LETTER_ALERT}${c.id}` === n.identifier)) await api.cancelScheduledNotificationAsync(n.identifier);
  if (!wanted.length || !(await api.getPermissionsAsync()).granted) return;
  await api.setNotificationChannelAsync(LETTERS_CHANNEL, { name: title, importance: Notifications.AndroidImportance.DEFAULT, sound: null, enableVibrate: false });
  for (const c of wanted)
    await api.scheduleNotificationAsync({
      identifier: `${LETTER_ALERT}${c.id}`,
      content: { title, body: c.title, data: { kind: 'letter', letter: c.id }, sound: false },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(c.at), channelId: LETTERS_CHANNEL },
    });
}
