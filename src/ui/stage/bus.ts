/** What the sheikh of «الإعلان المتحرك» does to the icons of the header: the bell rings at his hand, and the envelope opens. */
import { useSyncExternalStore } from 'react';

export interface Touched {
  /** How many times he rang the bell. */
  readonly rang: number;
  readonly open: boolean;
}
let now: Touched = { rang: 0, open: false };
const listeners = new Set<() => void>();
export const touch = (part: Partial<Touched>) => {
  now = { ...now, ...part };
  listeners.forEach((f) => f());
};
export const ringBell = () => touch({ rang: now.rang + 1 });
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
export const useTouched = (): Touched => useSyncExternalStore(subscribe, () => now);
