/**
 * Which recording each prayer's adhan plays: the prayer's own (Settings.prayerAdhan), or the
 * unified sound (the chosen muezzin, or the user's file).
 */
import type { MuezzinId, PickedSound, PrayerId, Settings } from './types';

export type AdhanChoice = { readonly kind: 'muezzin'; readonly muezzin: MuezzinId } | { readonly kind: 'file'; readonly file: PickedSound };

type Sound = Pick<Settings, 'muezzin' | 'adhanSource' | 'adhanFile' | 'prayerAdhan'>;

/** The unified sound (every prayer without its own). */
export function unifiedAdhan(s: Sound): AdhanChoice {
  return s.adhanSource === 'file' && s.adhanFile ? { kind: 'file', file: s.adhanFile } : { kind: 'muezzin', muezzin: s.muezzin };
}

/** The adhan this prayer plays; sunrise and other moments (no prayer) take the unified sound. */
export function adhanOf(s: Sound, prayer: PrayerId | undefined): AdhanChoice {
  const own = prayer ? s.prayerAdhan?.[prayer] : null;
  if (own?.source === 'muezzin') return { kind: 'muezzin', muezzin: own.muezzin };
  if (own?.source === 'file') return { kind: 'file', file: own.file };
  return unifiedAdhan(s);
}

/**
 * The muezzin whose voice this prayer's short takbir and notification channel use: the prayer's own
 * muezzin, or the unified one when the prayer plays a file.
 */
export function muezzinOf(s: Sound, prayer: PrayerId | undefined): MuezzinId {
  const a = adhanOf(s, prayer);
  return a.kind === 'muezzin' ? a.muezzin : s.muezzin;
}
