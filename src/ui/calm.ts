/**
 * While something of the app's own fills the screen (the celebration), the motions that run on the app's own thread rest. Each of
 * them asks for that thread on every frame; on Mohamed's phone they left no turn for anything else, so the celebration stayed over
 * home after it had gone up, and the bar under it took no touch (his recording, 1 Jan: home's clock stood for five seconds).
 */
import { useEffect, useSyncExternalStore } from 'react';

let over = 0;
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
const resting = () => over > 0;

/** True while they must rest. */
export const useResting = (): boolean => useSyncExternalStore(subscribe, resting, resting);

/** From here until this part of the screen is gone, they rest. */
export function useRestOthers(): void {
  useEffect(() => {
    over += 1;
    tell();
    return () => {
      over -= 1;
      tell();
    };
  }, []);
}
