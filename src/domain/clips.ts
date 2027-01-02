/**
 * «مختارات صوتية» (Mohamed, 28 Dec): sounds he offers people for their alarms. He adds them in the
 * panel of sabil-elmomneen.org; the list is asked for when the page is opened, and a clip is brought to
 * the phone when it is heard or chosen. The one that came with the app (data/alertSounds) needs no internet.
 */
import { ALERT_SOUNDS, alertSound } from '../data/alertSounds';
import { LIBS, isTheirs, type LibId } from './audioLib';
import type { AlertSoundId, Lang, PrayerId, SessionKind, Settings } from './types';

export interface Clip {
  readonly id: AlertSoundId;
  readonly name: string;
  readonly about: string;
  readonly secs: number;
  readonly type: string;
  /** The part it is under (منشاويات، ابتهالات…), when the owner gave it one. */
  readonly group?: string;
  /** How loud each sixty-fourth of it is, 0 to f, as the panel measured it. */
  readonly wave?: string;
  /** Where its sound is, when the site keeps it in the store (Mohamed, 1 Jan 2027); otherwise the site itself gives it. */
  readonly url?: string;
  /** How many phones have put a heart on it. */
  readonly likes?: number;
}
/** A part of the list, named in the panel. */
export interface ClipGroup {
  readonly id: string;
  readonly name: string;
  /** The library of the side menu it is under (domain/audioLib). */
  readonly lib: LibId;
}
/** The list as the site gives it: its parts in the owner's order, and its clips. */
export interface ClipShelf {
  readonly groups: readonly ClipGroup[];
  readonly clips: readonly Clip[];
  /** How many hearts each item of دار الإسلام has. */
  readonly hearts: Readonly<Record<string, number>>;
}
/** One that is on this phone. */
export interface KeptClip extends Clip {
  readonly uri: string;
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function cleanClip(raw: unknown): Clip | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  const [id, name] = [text(o.id, 32), text(o.name, 200)];
  // The id goes into a file's name and an address.
  if (!/^[a-z0-9]+$/i.test(id) || !name) return null;
  const group = text(o.group, 32);
  const wave = text(o.wave, 64);
  const url = text(o.url, 300);
  const likes = Number.isInteger(o.likes) && (o.likes as number) > 0 ? (o.likes as number) : 0;
  return { id, name, about: text(o.about, 200), secs: typeof o.secs === 'number' && o.secs > 0 ? Math.round(o.secs) : 0, type: text(o.type, 20), ...(group ? { group } : {}), ...(/^[0-9a-f]{64}$/.test(wave) ? { wave } : {}), ...(/^https:\/\/[^\s]+$/.test(url) ? { url } : {}), ...(likes ? { likes } : {}) };
}
export const cleanClips = (raw: unknown): Clip[] => (Array.isArray(raw) ? raw.flatMap((x) => cleanClip(x) ?? []) : []);

/** What the site answered, or what was kept of it: before there were parts it was the clips alone. */
export function cleanShelf(raw: unknown): ClipShelf {
  const o = (Array.isArray(raw) ? { clips: raw } : (raw ?? {})) as { groups?: unknown; clips?: unknown; hearts?: unknown };
  const clips = cleanClips(o.clips);
  const groups = (Array.isArray(o.groups) ? o.groups : []).flatMap((g) => {
    const [id, name] = [text((g as { id?: unknown } | null)?.id, 32), text((g as { name?: unknown } | null)?.name, 60)];
    // A part with nothing in it has no tab.
    const lib = LIBS.find((l) => l.id === (g as { lib?: unknown } | null)?.lib)?.id ?? 'q';
    return id && name && clips.some((c) => c.group === id) ? [{ id, name, lib }] : [];
  });
  const hearts = Object.fromEntries(Object.entries(o.hearts ?? {}).filter((e): e is [string, number] => isTheirs(e[0]) && typeof e[1] === 'number'));
  return { groups, clips, hearts };
}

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

const BUILT_IN: readonly Clip[] = ALERT_SOUNDS.map((a) => ({ id: a.id, name: a.title.ar, about: a.from.ar, secs: a.secs, type: 'audio/mpeg', wave: a.wave }));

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

/** Letters as they are typed: no marks, and the forms of alif, ya and ta marbuta as one. */
const plain = (v: string) => v.toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();

/** The clips of a part (null: all of them) whose words hold every word looked for. */
export function shownClips(clips: readonly Clip[], group: string | null, query: string, lang: Lang): Clip[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return clips.filter((c) => {
    if (group && c.group !== group) return false;
    const w = clipWords(c, lang);
    const all = plain(`${w.name} ${w.about}`);
    return words.every((x) => all.includes(x));
  });
}

/** A part's colour on its cards: those Mohamed named keep the board's; any other has one of its own by its id. */
const COLORS = ['#0F5A43', '#1C3763', '#6A42AE', '#85590F', '#8A2F4B', '#1B5E73'];
const NAMED: Readonly<Record<string, string>> = { minshawi: COLORS[0], quran: COLORS[1], ibtihal: COLORS[2] };
export const groupColor = (id: string | undefined): string => (id ? (NAMED[id] ?? COLORS[[...id].reduce((n, x) => (n * 31 + x.charCodeAt(0)) % 9973, 7) % COLORS.length]) : COLORS[1]);
