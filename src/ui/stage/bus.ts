/**
 * Between the sheikh of «الإعلان المتحرك» and the icons of the header: the bell rings at his hand, and the envelope opens; and the
 * bell says what waits in it, for him to tell.
 */
import { useSyncExternalStore } from 'react';

export interface Touched {
  /** How many times he rang the bell. */
  readonly rang: number;
  readonly open: boolean;
  /** The reminders in the bell. */
  readonly waits: readonly { readonly key: string; readonly title: string }[];
  /** How many times his message asked for the bell's panel. */
  readonly asked: number;
}
let now: Touched = { rang: 0, open: false, waits: [], asked: 0 };
const listeners = new Set<() => void>();
export const touch = (part: Partial<Touched>) => {
  now = { ...now, ...part };
  listeners.forEach((f) => f());
};
export const openBell = () => touch({ asked: now.asked + 1 });
export const ringBell = () => touch({ rang: now.rang + 1 });
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
export const useTouched = (): Touched => useSyncExternalStore(subscribe, () => now);
