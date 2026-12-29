/**
 * «مختارات صوتية» (Mohamed, 28 Dec): sounds he offers people for their alarms. He adds them in the
 * panel of sabil-elmomneen.org; the list is asked for when the page is opened, and a clip is brought to
 * the phone when it is heard or chosen. The one that came with the app (data/alertSounds) needs no internet.
 */
import { ALERT_SOUNDS, alertSound } from '../data/alertSounds';
import type { AlertSoundId, Lang, PrayerId, SessionKind, Settings } from './types';

export interface Clip {
  readonly id: AlertSoundId;
  readonly name: string;
  readonly about: string;
  readonly secs: number;
  readonly type: string;
}
/** One that is on this phone. */
export interface KeptClip extends Clip {
  readonly uri: string;
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function cleanClip(raw: unknown): Clip | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  const [id, name] = [text(o.id, 32), text(o.name, 80)];
  // The id goes into a file's name and an address.
  if (!/^[a-z0-9]+$/i.test(id) || !name) return null;
  return { id, name, about: text(o.about, 200), secs: typeof o.secs === 'number' && o.secs > 0 ? Math.round(o.secs) : 0, type: text(o.type, 20) };
}
export const cleanClips = (raw: unknown): Clip[] => (Array.isArray(raw) ? raw.flatMap((x) => cleanClip(x) ?? []) : []);

export const cleanKept = (raw: unknown): KeptClip[] =>
  (Array.isArray(raw) ? raw : []).flatMap((x) => {
    const c = cleanClip(x);
    const uri = (x as { uri?: unknown } | null)?.uri;
    return c && typeof uri === 'string' && uri.startsWith('file:') ? [{ ...c, uri }] : [];
  });

/** Where an alarm finds the sound: in the app, or among the clips on the phone; null when in neither. */
export function clipSound(id: AlertSoundId | null | undefined, kept: readonly KeptClip[]): { readonly kind: 'raw' | 'uri'; readonly source: string } | null {
  const own = alertSound(id);
  if (own) return { kind: 'raw', source: own.raw };
  const c = kept.find((k) => k.id === id);
  return c ? { kind: 'uri', source: c.uri } : null;
}

/** The alarms a clip is on now. */
export function usesOf(id: AlertSoundId, s: Settings): { readonly prayers: PrayerId[]; readonly azkar: SessionKind[] } {
  return {
    prayers: (Object.keys(s.preAlarms) as PrayerId[]).filter((p) => s.preAlarms[p].on && s.preAlarms[p].sound === 'suggested' && s.preAlarms[p].suggested === id),
    azkar: (['m', 'e'] as const).filter((k) => s.reminders[k].on && s.reminders[k].sound === id),
  };
}

const BUILT_IN: readonly Clip[] = ALERT_SOUNDS.map((a) => ({ id: a.id, name: a.title.ar, about: a.from.ar, secs: a.secs, type: 'audio/mpeg' }));

/**
 * What the page and the alarm's sheet show: the list as it last came, or the app's own before any came.
 * One taken off the list stays while an alarm uses it, so it can be seen and changed.
 */
export function offered(list: readonly Clip[] | null, s: Settings): Clip[] {
  const shown = list ?? BUILT_IN;
  const extra = [...BUILT_IN, ...s.clips].filter((c) => {
    const u = usesOf(c.id, s);
    return !shown.some((x) => x.id === c.id) && u.prayers.length + u.azkar.length > 0;
  });
  return [...shown, ...extra];
}

/** Its words: the app's own clip has them in every language, unless the owner has written others. */
export function clipWords(c: Clip, lang: Lang): { readonly name: string; readonly about: string } {
  const own = alertSound(c.id);
  return own && own.title.ar === c.name ? { name: own.title[lang], about: own.from[lang] } : { name: c.name, about: c.about };
}
