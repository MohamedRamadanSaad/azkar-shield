/**
 * An iPhone moves the app's folder at every update: a file kept by its whole address in the settings (the reader's own
 * adhan, a clip) would be looked for where it was. What comes before «Documents» is put right when they are read.
 */
import { Paths } from 'expo-file-system';
import { IPHONE } from '../phone';

export function movedHome(raw: string, home: string): string {
  return raw.replace(/file:\/\/[^"]*?\/Documents\//g, home.replace(/\/?$/, '/'));
}

export const asItIsNow = (raw: string): string => (IPHONE && raw.includes('/Documents/') ? movedHome(raw, Paths.document.uri) : raw);
