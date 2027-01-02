/** The number of new clips, asked for at the opening and whenever the app is in front again. */
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { clipNews } from '../../services/clipNews';

/** After the first page is up: nothing waits for it. */
const AFTER_MS = 3000;

export function useClipNews(): number {
  useEffect(() => {
    const timer = setTimeout(() => void clipNews.refresh(), AFTER_MS);
    const sub = AppState.addEventListener('change', (x) => {
      if (x === 'active') void clipNews.refresh();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);
  return useSyncExternalStore(clipNews.subscribe, clipNews.get);
}
