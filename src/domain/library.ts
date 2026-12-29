/**
 * «المكتبة الإسلامية» and «المتون» (Mohamed, 29 Dec; board 94CyxGoh3aQPT4Jok77LoG, أ «غلافان في الصف»): books of
 * IslamHouse.com in libraries (hadith, fiqh, women, children) and the students' mutun. The list and the books are
 * files on sabil-elmomneen.org, so a book is added there without an update of the app. A book comes to the phone
 * when it is pressed and stays there; it is its own words chapter by chapter (kind «text»), or its pages as they
 * were printed (kind «pages»). Nothing of a book's words is changed.
 */
import { searchable } from './hisn';

export const LIBRARY_IDS = ['hadith', 'fiqh', 'woman', 'child'] as const;
export type LibraryId = (typeof LIBRARY_IDS)[number];
/** The mutun are a shelf of their own, in «القراءة» beside the library. */
export type ShelfId = LibraryId | 'mutun';
const SHELVES: readonly ShelfId[] = [...LIBRARY_IDS, 'mutun'];

/** The sciences the mutun are set out by. */
export const MUTUN_TOPICS = ['aqidah', 'hadith', 'fiqh', 'usul', 'other'] as const;
export type MutunTopic = (typeof MUTUN_TOPICS)[number];

export interface TocEntry {
  readonly t: string;
  /** The page it begins on, in a book of pages. */
  readonly p?: number;
}

export interface LibraryBook {
  readonly id: number;
  readonly lib: ShelfId;
  /** Other shelves it stands on too. */
  readonly also: readonly ShelfId[];
  readonly title: string;
  readonly by: string;
  readonly kind: 'text' | 'pages';
  readonly ver: number;
  /** In the children's library: a book for their parents. */
  readonly parents: boolean;
  readonly topic: MutunTopic;
  readonly bytes: number;
  /** The number of pages and their height over their width, in a book of pages. */
  readonly pages: number;
  readonly shape: number;
  readonly toc: readonly TocEntry[];
}

/** h: a heading inside the chapter; p: a paragraph; v: a verse of two halves; n: a footnote and its number. */
export type BookBlock = readonly ['h' | 'p', string] | readonly ['v', string, string] | readonly ['n', number, string];
export interface BookChapter {
  readonly t: string;
  readonly b: readonly BookBlock[];
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null);

function cleanBook(raw: unknown): LibraryBook | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  const id = num(o.id, 1, 1e9);
  const lib = SHELVES.find((s) => s === o.lib);
  const title = str(o.title, 200);
  const kind = o.kind === 'pages' ? 'pages' : o.kind === 'text' ? 'text' : null;
  const pages = num(o.n, 1, 3000) ?? 0;
  const toc = (Array.isArray(o.toc) ? o.toc : []).flatMap((e): TocEntry[] => {
    const t = Array.isArray(e) ? str(e[0], 300) : '';
    if (!t) return [];
    if (kind !== 'pages') return [{ t }];
    const p = num((e as unknown[])[1], 1, pages);
    return p ? [{ t, p }] : [];
  });
  // The id goes into files' names and addresses.
  if (id === null || !Number.isInteger(id) || !lib || !title || !kind || !toc.length || (kind === 'pages' && !pages)) return null;
  const also = (Array.isArray(o.also) ? o.also : []).flatMap((x) => SHELVES.find((s) => s === x) ?? []);
  return { id, lib, also, title, by: str(o.by, 200), kind, ver: num(o.ver, 0, 1e13) ?? 0, parents: o.part === 'parents', topic: MUTUN_TOPICS.find((x) => x === o.topic) ?? 'other', bytes: num(o.bytes, 0, 1e10) ?? 0, pages, shape: num(o.shape, 0.5, 3) ?? 1.414, toc };
}

/** The list as the site gives it, each book checked; null when it is not a list at all (a page of the site, say). */
export function cleanIndex(raw: unknown): LibraryBook[] | null {
  const books = (raw as { books?: unknown } | null)?.books;
  if (!Array.isArray(books)) return null;
  const seen = new Set<number>();
  return books.flatMap((x) => {
    const b = cleanBook(x);
    if (!b || seen.has(b.id)) return [];
    seen.add(b.id);
    return [b];
  });
}

/** A text book's file; null when it is not whole. */
export function cleanChapters(raw: unknown): BookChapter[] | null {
  const ch = (raw as { ch?: unknown } | null)?.ch;
  if (!Array.isArray(ch) || !ch.length) return null;
  const out = ch.map((c) => {
    const o = c as { t?: unknown; b?: unknown };
    if (typeof o?.t !== 'string' || !Array.isArray(o.b)) return null;
    const b = (o.b as unknown[]).filter((x): x is BookBlock => Array.isArray(x) && (((x[0] === 'h' || x[0] === 'p') && typeof x[1] === 'string') || (x[0] === 'v' && typeof x[1] === 'string' && typeof x[2] === 'string') || (x[0] === 'n' && typeof x[1] === 'number' && typeof x[2] === 'string')));
    return b.length === o.b.length ? { t: o.t, b } : null;
  });
  return out.every((c) => c !== null) ? (out as BookChapter[]) : null;
}

export const onShelf = (books: readonly LibraryBook[], shelf: ShelfId): LibraryBook[] => books.filter((b) => b.lib === shelf || b.also.includes(shelf));

// ---------- the reader's own things, kept in the settings ----------

export interface LibrarySettings {
  readonly seen: boolean;
  readonly mutunSeen: boolean;
  /** Steps of the letters' size over the design. */
  readonly font: number;
  readonly last: { readonly id: number; readonly at: number } | null;
  /** Where he stopped in each book: a chapter's place, or a page. */
  readonly at: Readonly<Record<string, number>>;
  /** Chapters marked and notes, by «book:chapter». */
  readonly fav: readonly string[];
  readonly notes: Readonly<Record<string, string>>;
  /** The books on this phone, and each one's version. */
  readonly kept: Readonly<Record<string, number>>;
}
export const DEFAULT_LIBRARY: LibrarySettings = { seen: false, mutunSeen: false, font: 0, last: null, at: {}, fav: [], notes: {}, kept: {} };
export const LIBRARY_FONT_MIN = -2;
export const LIBRARY_FONT_MAX = 5;
const PLACE = /^\d{1,9}:\d{1,4}$/;
const NOTE_MAX = 4000;
export const placeKey = (id: number, at: number) => `${id}:${at}`;

export function cleanLibrary(raw: unknown): LibrarySettings {
  const o = (raw ?? {}) as Partial<Record<keyof LibrarySettings, unknown>>;
  const last = o.last as { id?: unknown; at?: unknown } | null | undefined;
  const numbers = (v: unknown, max: number) => Object.fromEntries(Object.entries((v ?? {}) as Record<string, unknown>).filter(([k, n]) => /^\d{1,9}$/.test(k) && num(n, 0, max) !== null)) as Record<string, number>;
  return {
    seen: o.seen === true,
    mutunSeen: o.mutunSeen === true,
    font: Math.round(num(o.font, LIBRARY_FONT_MIN, LIBRARY_FONT_MAX) ?? 0),
    last: last && num(last.id, 1, 1e9) !== null && num(last.at, 0, 5000) !== null ? { id: last.id as number, at: last.at as number } : null,
    at: numbers(o.at, 5000),
    fav: Array.isArray(o.fav) ? [...new Set(o.fav.filter((x): x is string => typeof x === 'string' && PLACE.test(x)))] : [],
    notes: Object.fromEntries(Object.entries((o.notes ?? {}) as Record<string, unknown>).filter((e): e is [string, string] => PLACE.test(e[0]) && typeof e[1] === 'string' && !!e[1].trim()).map(([k, v]) => [k, v.slice(0, NOTE_MAX)])),
    kept: numbers(o.kept, 1e13),
  };
}

export const toggleFav = (l: LibrarySettings, key: string): LibrarySettings => ({ ...l, fav: l.fav.includes(key) ? l.fav.filter((x) => x !== key) : [...l.fav, key] });
export function writeNote(l: LibrarySettings, key: string, text: string): LibrarySettings {
  const { [key]: _, ...rest } = l.notes;
  return { ...l, notes: text.trim() ? { ...rest, [key]: text.slice(0, NOTE_MAX) } : rest };
}
export const readAt = (l: LibrarySettings, id: number, at: number): LibrarySettings => (l.last?.id === id && l.last.at === at ? l : { ...l, last: { id, at }, at: { ...l.at, [id]: at } });

/** The chapter a page of a printed book is in. */
export function chapterOfPage(b: LibraryBook, page: number): number {
  let at = 0;
  b.toc.forEach((e, i) => {
    if ((e.p ?? 1) <= page) at = i;
  });
  return at;
}

// ---------- the words ----------

const REF = /⟦(\d+)⟧/;
export type BookSpan = { readonly k: 'plain' | 'verse' | 'saying' | 'ref'; readonly s: string };
/** A paragraph's parts: the Quran between ﴿ ﴾, a saying between «» or (( )), a footnote's number, and the rest. */
export function bookSpans(text: string): BookSpan[] {
  return text
    .split(/(﴿[^﴿﴾]*﴾|«[^«»]*»|\(\([^()]*\)\)|⟦\d+⟧)/)
    .filter(Boolean)
    .flatMap((s): BookSpan[] => {
      if (REF.test(s) && s.startsWith('⟦')) return [{ k: 'ref', s: REF.exec(s)![1] }];
      const k = s.startsWith('﴿') ? 'verse' : (s.startsWith('«') && s.endsWith('»')) || (s.startsWith('((') && s.endsWith('))')) ? 'saying' : 'plain';
      // A footnote's number inside a quotation keeps its own mark.
      return s.split(/(⟦\d+⟧)/).filter(Boolean).map((x) => (x.startsWith('⟦') ? { k: 'ref' as const, s: REF.exec(x)![1] } : { k, s: x }));
    });
}
export const plainWords = (text: string) => text.replace(/⟦\d+⟧/g, '');
export const blockWords = (b: BookBlock) => (b[0] === 'v' ? `${plainWords(b[1])} … ${plainWords(b[2])}` : b[0] === 'n' ? b[2] : plainWords(b[1]));

// ---------- search ----------

export interface TitleHit {
  readonly book: LibraryBook;
  /** The chapter found; absent when the book itself is. */
  readonly at?: number;
}
/** Books by title or author, then chapters by title, whether the book is on the phone or not. */
export function searchTitles(books: readonly LibraryBook[], query: string, limit = 40): TitleHit[] {
  const q = searchable(query);
  if (!q) return [];
  const own = books.filter((b) => searchable(b.title).includes(q) || searchable(b.by).includes(q)).map((book): TitleHit => ({ book }));
  const chapters = books.flatMap((book) => book.toc.flatMap((e, at): TitleHit[] => (searchable(e.t).includes(q) ? [{ book, at }] : [])));
  return [...own, ...chapters].slice(0, limit);
}

export interface TextHit {
  readonly id: number;
  readonly at: number;
  readonly chapter: string;
  /** The paragraph's place in its chapter. */
  readonly block: number;
  readonly snippet: string;
}
const ready = new WeakMap<object, string>();
/** A paragraph's words as the search compares them, worked out once. */
const forSearch = (b: BookBlock) => {
  let w = ready.get(b);
  if (w === undefined) ready.set(b, (w = searchable(blockWords(b))));
  return w;
};
/** Inside a book on the phone: the paragraphs that hold the words, a few from each chapter, then the footnotes. A footnote opens at the paragraph it is on. */
export function searchBook(id: number, chapters: readonly BookChapter[], query: string, limit = 12): TextHit[] {
  const q = searchable(query);
  if (q.length < 2) return [];
  const find = (notes: boolean, room: number): TextHit[] => {
    const out: TextHit[] = [];
    for (const [at, c] of chapters.entries()) {
      let here = 0;
      for (const [i, b] of c.b.entries()) {
        if (out.length >= room) return out;
        if (here >= 2) break;
        if ((b[0] === 'n') !== notes || !forSearch(b).includes(q)) continue;
        here += 1;
        const on = b[0] === 'n' ? c.b.findIndex((x) => x[0] !== 'n' && `${x[1]}${x[0] === 'v' ? x[2] : ''}`.includes(`⟦${b[1]}⟧`)) : i;
        out.push({ id, at, chapter: c.t, block: Math.max(0, on), snippet: snippetOf(blockWords(b), q) });
      }
    }
    return out;
  };
  const words = find(false, limit);
  return [...words, ...find(true, limit - words.length)];
}
/** About twenty words around the first place the query is found. */
export function snippetOf(text: string, q: string): string {
  const words = text.split(/\s+/);
  const first = q.split(' ')[0];
  let i = words.findIndex((_, k) => searchable(words.slice(k, k + q.split(' ').length).join(' ')).includes(q));
  if (i < 0) i = Math.max(0, words.findIndex((w) => searchable(w).includes(first)));
  const from = Math.max(0, i - 6);
  const to = Math.min(words.length, from + 20);
  return `${from ? '… ' : ''}${words.slice(from, to).join(' ')}${to < words.length ? ' …' : ''}`;
}
