/**
 * «إحصاءات القرآن»: the time a mushaf page stays on the screen, added to the day's log. It counts only while
 * the app is in front, and stops IDLE_MS after the last touch (a recitation playing counts as reading).
 */
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { IDLE_MS } from '../../domain/quranStats';
import { dayKey } from '../../domain/stats';
import { logPageSeconds } from '../../services/quranStats';

/** Milliseconds read between `since` and `now`, when the last touch was at `last`. */
export const countedMs = (since: number, now: number, last: number) => Math.max(0, Math.min(now, last + IDLE_MS) - since);

const FLUSH_MS = 20_000;

export function usePageTime(key: string | null, playing: boolean, log: typeof logPageSeconds = logPageSeconds, clock: () => number = Date.now): () => void {
  const since = useRef<number | null>(null);
  const last = useRef(clock());
  const keyRef = useRef<string | null>(null);
  const front = useRef(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const playingRef = useRef(playing);
  playingRef.current = playing;
  /** Whether a recitation played since the last flush (that stretch is listening as well as reading). */
  const heard = useRef(playing);

  const flush = useCallback(() => {
    const s = since.current;
    const k = keyRef.current;
    if (s === null || !k) return;
    const now = clock();
    if (playingRef.current) last.current = now;
    const ms = countedMs(s, now, last.current);
    const whole = Math.floor(ms / 1000);
    if (whole > 0) log(dayKey(new Date(s)), k, whole, heard.current);
    heard.current = playingRef.current;
    // Idle past the limit: nothing more counts until a touch.
    since.current = now - last.current > IDLE_MS ? null : now - (ms - whole * 1000);
  }, [clock, log]);

  // The recitation starts or stops: the time so far is kept as it was (listening or not).
  useEffect(() => {
    if (playing === heard.current) return;
    if (!playing) last.current = clock();
    flush();
    heard.current = playing;
  }, [playing, flush, clock]);

  // A new page: the last one's time is kept, and the new one starts.
  useEffect(() => {
    flush();
    keyRef.current = key;
    const now = clock();
    last.current = now;
    since.current = key && front.current ? now : null;
  }, [key, flush, clock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        front.current = true;
        const now = clock();
        last.current = now;
        if (keyRef.current) since.current = now;
      } else {
        flush();
        front.current = false;
        since.current = null;
      }
    });
    const id = setInterval(flush, FLUSH_MS);
    return () => {
      sub.remove();
      clearInterval(id);
      flush();
    };
  }, [flush, clock]);

  // A touch: the reader is there.
  return useCallback(() => {
    const now = clock();
    last.current = now;
    if (since.current === null && keyRef.current && front.current) since.current = now;
  }, [clock]);
}
