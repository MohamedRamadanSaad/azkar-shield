/**
 * The app's languages, each named in its own language (as shown in pickers),
 * with the flag shown above the name in settings. Arabic uses the Saudi flag
 * and English the British one (Mohamed's choice to confirm).
 */
import type { Lang } from '../domain/types';

export const LANGUAGES: readonly { id: Lang; name: string; short: string; flag: string }[] = [
  { id: 'ar', name: 'العربية', short: 'ع', flag: '\u{1F1F8}\u{1F1E6}' },
  { id: 'en', name: 'English', short: 'EN', flag: '\u{1F1EC}\u{1F1E7}' },
  { id: 'fr', name: 'Français', short: 'FR', flag: '\u{1F1EB}\u{1F1F7}' },
  { id: 'de', name: 'Deutsch', short: 'DE', flag: '\u{1F1E9}\u{1F1EA}' },
  { id: 'pt', name: 'Português', short: 'PT', flag: '\u{1F1F5}\u{1F1F9}' },
];

export const languageName = (lang: Lang) => LANGUAGES.find((l) => l.id === lang)?.name ?? lang;
