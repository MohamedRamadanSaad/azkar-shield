/** Whether the app is in the foreground; motion that only decorates stops when it is not. */
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

export function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  useEffect(() => {
    const sub = AppState.addEventListener?.('change', (state) => setActive(state === 'active'));
    return () => sub?.remove();
  }, []);
  return active;
}
