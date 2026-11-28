/** The app's languages, each named in its own language (as shown in pickers). */
import type { Lang } from '../domain/types';

export const LANGUAGES: readonly { id: Lang; name: string; short: string }[] = [
  { id: 'ar', name: 'العربية', short: 'ع' },
  { id: 'en', name: 'English', short: 'EN' },
  { id: 'fr', name: 'Français', short: 'FR' },
  { id: 'de', name: 'Deutsch', short: 'DE' },
  { id: 'pt', name: 'Português', short: 'PT' },
];

export const languageName = (lang: Lang) => LANGUAGES.find((l) => l.id === lang)?.name ?? lang;
