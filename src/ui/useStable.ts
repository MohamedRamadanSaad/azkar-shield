import { useRef } from 'react';

/** The same function for the component's whole life, calling its latest: what is memoized with it is not drawn again. */
export function useStable<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const latest = useRef(fn);
  latest.current = fn;
  return useRef((...args: A) => latest.current(...args)).current;
}
