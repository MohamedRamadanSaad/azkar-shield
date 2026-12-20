/**
 * Runs `onActive` each time the app comes back to the foreground. Always calls
 * the latest callback, so callers need no dependency list. Some tests mock
 * AppState without a subscription; then nothing is subscribed.
 */
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

export function useOnForeground(onActive: () => void): void {
  const latest = useRef(onActive);
  latest.current = onActive;
  useEffect(() => {
    const sub = AppState.addEventListener?.('change', (state) => {
      if (state === 'active') latest.current();
    });
    return () => sub?.remove();
  }, []);
}
