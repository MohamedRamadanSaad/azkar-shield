/**
 * Where «إحصاءات القرآن» keeps its time per page and day: one small JSON in AsyncStorage, on the phone only.
 * Writes go to memory at once and to storage a moment later, so the page timer can add often.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EMPTY_LOG, addListen, addSeconds, addTasmee, cleanLog, type QuranLog } from '../domain/quranStats';
import type { TasmeeRecord } from '../domain/tasmee';

export const QURAN_STATS_KEY = 'quran.stats.v1';
const SAVE_DELAY_MS = 2000;

let cache: QuranLog | null = null;
let loading: Promise<QuranLog> | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<(log: QuranLog) => void>();

export function loadQuranLog(): Promise<QuranLog> {
  if (cache) return Promise.resolve(cache);
  if (!loading)
    loading = AsyncStorage.getItem(QURAN_STATS_KEY)
      .then((raw) => (raw ? cleanLog(JSON.parse(raw)) : EMPTY_LOG))
      .catch(() => EMPTY_LOG)
      .then((log) => {
        // Something added while it loaded is kept on top of what was stored.
        cache = cache ? merge(log, cache) : log;
        return cache;
      });
  return loading;
}

function merge(stored: QuranLog, added: QuranLog): QuranLog {
  let out = stored;
  for (const [day, d] of Object.entries(added.d)) {
    for (const [k, s] of Object.entries(d.s)) out = addSeconds(out, day, k, s);
    for (const [k, s] of Object.entries(d.l ?? {})) out = addListen(out, day, k, s);
    for (const t of d.t ?? []) out = addTasmee(out, { at: t.a, from: t.f, to: t.o, memo: t.m });
  }
  return out;
}

function change(next: QuranLog) {
  cache = next;
  for (const l of listeners) l(next);
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void loadQuranLog().then((log) => AsyncStorage.setItem(QURAN_STATS_KEY, JSON.stringify(log)).catch(() => undefined));
  }, SAVE_DELAY_MS);
}

/** Adds seconds spent on a page today (or on `day`); `listening` when a recitation played through them. */
export function logPageSeconds(day: string, key: string, secs: number, listening = false): void {
  if (secs < 1) return;
  if (!cache) {
    void loadQuranLog().then(() => logPageSeconds(day, key, secs, listening));
    return;
  }
  const read = addSeconds(cache, day, key, secs);
  change(listening ? addListen(read, day, key, secs) : read);
}

/** Keeps a finished tasmee in its day. */
export function logTasmee(rec: Pick<TasmeeRecord, 'at' | 'from' | 'to' | 'memo'>): void {
  if (!cache) {
    void loadQuranLog().then(() => logTasmee(rec));
    return;
  }
  change(addTasmee(cache, rec));
}

export function subscribeQuranLog(fn: (log: QuranLog) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** For tests: forget what is in memory. */
export function resetQuranLogCache(): void {
  cache = null;
  loading = null;
  if (timer) clearTimeout(timer);
  timer = null;
}
