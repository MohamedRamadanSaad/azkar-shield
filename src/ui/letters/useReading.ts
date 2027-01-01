/** Counts an opening of an article, and how long it is before his eyes: not while the app is away or the screen is off. */
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { lettersStore } from '../../services/letters';

/** Shorter than this it was not read: opened by mistake, or passed by. */
const LEAST = 3;
/** One reading is not longer than this: the phone was left open. */
const MOST = 1800;

export function useReading(id: number, on: boolean): void {
  useEffect(() => {
    if (!on) return;
    void lettersStore.tell(id);
    let since: number | null = Date.now();
    /** What was not told yet, and what was. */
    let left = 0;
    let told = 0;
    const stop = () => {
      if (since === null) return;
      left += (Date.now() - since) / 1000;
      since = null;
      const secs = Math.min(Math.round(left), MOST - told);
      if (secs < (told ? 1 : LEAST)) return;
      void lettersStore.tell(id, secs, told === 0);
      told += secs;
      left = 0;
    };
    const sub = AppState.addEventListener('change', (s) => (s === 'active' ? (since ??= Date.now()) : stop()));
    return () => {
      sub.remove();
      stop();
    };
  }, [id, on]);
}
