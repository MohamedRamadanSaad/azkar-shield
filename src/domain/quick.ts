/**
 * «وصول سريع» on the home page (Mohamed, 30 Dec, design أ): what he puts there himself, in the order he added it — a
 * chapter of Hisn al-Muslim, a sura, a book or a place he marked in one, or a section of the app.
 */
import { HISN } from '../data/hisn';
import { SURAS } from '../data/quranMeta';

/** «أذكار النوم» in the book. Read one at a time with a counter, like the morning and evening ones. */
export const SLEEP_CHAPTER = 29;
/** These two chapters are the app's own morning and evening azkar. */
export const OWN_CHAPTERS: readonly number[] = [27, 28];

export const QUICK_SECTIONS = ['morning', 'evening', 'misbaha', 'wird', 'riyadh', 'hadith', 'nawawi', 'library', 'talib', 'academy', 'calendar', 'qibla', 'stats', 'clips', 'kunuz'] as const;
export type QuickSectionId = (typeof QUICK_SECTIONS)[number];

export type QuickTarget =
  | { readonly at: 'sleep' }
  | { readonly at: 'hisn'; readonly id: number }
  | { readonly at: 'last' }
  | { readonly at: 'sura'; readonly n: number }
  | { readonly at: 'book'; readonly id: number }
  /** A mark he put in a book. */
  | { readonly at: 'place'; readonly id: number; readonly mark: number }
  | { readonly at: 'section'; readonly id: QuickSectionId };

/** k: what it opens; t: a book's name, as its list may not be on the phone when the home page is drawn. */
export interface Quick {
  readonly k: string;
  readonly t?: string;
}
export const MAX_QUICK = 24;

export function targetOf(k: string): QuickTarget | null {
  const [at, a, b] = k.split(':');
  const n = /^\d{1,15}$/.test(a ?? '') ? Number(a) : 0;
  if (k === 'sleep' || k === 'last') return { at: k };
  if (at === 'hisn' && n >= 1 && n <= HISN.length && n !== SLEEP_CHAPTER) return { at, id: n };
  if (at === 'sura' && n >= 1 && n <= SURAS.length) return { at, n };
  if (at === 'book' && n >= 1) return { at, id: n };
  if (at === 'place' && n >= 1 && /^\d{1,15}$/.test(b ?? '')) return { at, id: n, mark: Number(b) };
  const id = at === 'section' ? QUICK_SECTIONS.find((s) => s === a) : undefined;
  return id ? { at: 'section', id } : null;
}

export function cleanQuick(raw: unknown): readonly Quick[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw
    .flatMap((x: unknown): Quick[] => {
      const o = (x ?? {}) as { k?: unknown; t?: unknown };
      if (typeof o.k !== 'string' || seen.has(o.k) || !targetOf(o.k)) return [];
      seen.add(o.k);
      return [{ k: o.k, ...(typeof o.t === 'string' && o.t ? { t: o.t.slice(0, 300) } : {}) }];
    })
    .slice(0, MAX_QUICK);
}

/** Puts it last, or takes it away when it is already there. */
export const flipQuick = (list: readonly Quick[], q: Quick): readonly Quick[] => (list.some((x) => x.k === q.k) ? list.filter((x) => x.k !== q.k) : list.length >= MAX_QUICK ? list : [...list, q]);

/** A chapter's name without its vowel marks: small under an icon, they crowd it. */
export const plainName = (s: string) => s.replace(/[\u064b-\u0652\u0640]/g, '');
