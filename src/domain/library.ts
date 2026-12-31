/**
 * «المكتبة الإسلامية» (Mohamed, 29 Dec): the books we set out, in chapters or in printed pages with their index, and
 * the whole list of IslamHouse.com in six languages, each read from the source's own file. The lists and our books are
 * files on sabil-elmomneen.org, so a book is added there without an update of the app. A book comes to the phone when
 * he opens it and stays there. Nothing of a book's words is changed.
 */
import { searchable } from './hisn';

const LIBRARY_IDS = ['hadith', 'fiqh', 'woman', 'child'] as const;
type LibraryId = (typeof LIBRARY_IDS)[number];
/** The mutun are a shelf of their own in the library. */
export type ShelfId = LibraryId | 'mutun';
/** Where a book's owner asks for it to be published: his number is confirmed there, and the file is checked. */
export const ASK_BOOK_URL = 'https://sabil-elmomneen.org/books/add';
const SHELVES: readonly ShelfId[] = [...LIBRARY_IDS, 'mutun'];

/** The subjects of the shelves, by their letter in the site's lists, in the order they stand (29 Dec 2026, design أ «الرفوف»). */
export const SUBJECTS = ['t', 'a', 'f', 'h', 'q', 's', 'm', 'w', 'c', 'd', 'r', 'l', 'o'] as const;
export type Subject = (typeof SUBJECTS)[number];
const OF_SHELF: Readonly<Record<ShelfId, Subject>> = { mutun: 't', hadith: 'h', fiqh: 'f', woman: 'w', child: 'c' };
/** The languages of the source's lists: the app's own six. */
export const LIST_LANGS = ['ar', 'en', 'ur', 'fr', 'de', 'pt'] as const;
export type ListLang = (typeof LIST_LANGS)[number];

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
  /** Who published it, when the source says; and its own page there. */
  readonly pub: string;
  readonly url: string;
  /** Sent by its owner and published with his leave («طلب نشر كتاب»), not from IslamHouse. */
  readonly owner: boolean;
  readonly kind: 'text' | 'pages';
  readonly ver: number;
  /** The number of pages and their height over their width, in a book of pages. */
  readonly pages: number;
  readonly shape: number;
  readonly toc: readonly TocEntry[];
  /** Of the source's own list: its shelves, its language, and whether it has a cover. Absent in the books we set out. */
  readonly subjects?: readonly Subject[];
  readonly lang?: ListLang;
  readonly cover?: boolean;
  /** The source's own files, a volume each. A book of its list is read from the first, page by page. */
  readonly files?: readonly string[];
  /** Its publisher keeps its rights: only its page at the source, until he allows it. */
  readonly reserved?: boolean;
}

/** h: a heading inside the chapter; p: a paragraph; v: a verse of two halves; n: a footnote and its number. */
export type BookBlock = readonly ['h' | 'p', string] | readonly ['v', string, string] | readonly ['n', number, string];
export interface BookChapter {
  readonly t: string;
  readonly b: readonly BookBlock[];
}

/** Without the unseen marks of direction some of the source's names begin with: they turn a line to the wrong side. */
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, max) : '');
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
  return { id, lib, also, title, by: str(o.by, 200), pub: str(o.pub, 200), url: typeof o.url === 'string' && /^https:\/\/islamhouse\.com\/[\w/-]*$/.test(o.url) ? o.url : '', owner: o.from === 'owner', kind, ver: num(o.ver, 0, 1e13) ?? 0, pages, shape: num(o.shape, 0.5, 3) ?? 1.414, toc };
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

const BASE = 'https://d1.islamhouse.com/data/';
/**
 * The source's list in one language, as the site keeps it (/library/catalog): each book is
 * [id, title, author, subjects, pages, shape, has a cover, rights reserved, ...files]. Its books are read from the
 * source's own file, brought to the phone when he opens them; nothing in them is changed.
 */
export function cleanCatalog(raw: unknown, lang: ListLang): LibraryBook[] | null {
  const list = (raw as { base?: unknown; books?: unknown } | null) ?? null;
  if (!list || list.base !== BASE || !Array.isArray(list.books)) return null;
  return list.books.flatMap((r: unknown): LibraryBook[] => {
    if (!Array.isArray(r) || r.length < 8) return [];
    const id = num(r[0], 1, 1e9);
    const title = str(r[1], 300);
    if (id === null || !Number.isInteger(id) || !title) return [];
    const files = r.slice(8).flatMap((x) => (typeof x === 'string' && /^[\w\-./%() ]+\.pdf$/i.test(x) && !x.includes('..') ? [BASE + x] : []));
    const subjects = SUBJECTS.filter((s) => typeof r[3] === 'string' && r[3].includes(s));
    const pages = num(r[4], 0, 5000) ?? 0;
    return [{
      id, lib: 'fiqh', also: [], title, by: str(r[2], 200), pub: '', url: `https://islamhouse.com/${lang}/books/${id}/`, owner: false, kind: 'pages', ver: 0,
      pages, shape: num(r[5], 0.5, 3) ?? 1.414, toc: [{ t: title, p: 1 }], subjects: subjects.length ? subjects : ['o'], lang, cover: r[6] === 1, files, reserved: r[7] === 1,
    }];
  });
}
export const subjectsOf = (b: LibraryBook): readonly Subject[] => b.subjects ?? [...new Set([b.lib, ...b.also].map((s) => OF_SHELF[s]))];
/** Whether it can be read here: ours always, one of the source's list when its file is known and its rights allow it. */
export const readable = (b: LibraryBook): boolean => !b.files || !b.subjects || (!b.reserved && b.files.length > 0 && b.pages > 0);
/** Ours first, each with what the list adds to it (its other shelves and its file at the source); then the rest. */
export function joinLists(own: readonly LibraryBook[], list: readonly LibraryBook[]): LibraryBook[] {
  const listed = new Map(list.map((b) => [b.id, b]));
  const ids = new Set(own.map((b) => b.id));
  return [
    ...own.map((b) => {
      const same = listed.get(b.id);
      return same && !same.reserved ? { ...b, files: same.files } : b;
    }),
    ...list.filter((b) => !ids.has(b.id)),
  ];
}
/** A year as a book gives it, in either calendar or both. */
export interface BookYear {
  readonly hijri?: number;
  readonly gregorian?: number;
}
export interface BookPrint {
  readonly page: number;
  readonly uri: string;
}
/** What is known of a book before it is brought; what is not known is left out, never guessed. */
export interface BookInfo {
  readonly about: string;
  readonly authorBio: string;
  readonly translator: string;
  readonly reviewer: string;
  readonly publisher: string;
  readonly edition: { readonly number: number; readonly year: BookYear } | null;
  /** The year the source began to offer it. */
  readonly listed: number | null;
  readonly introDate: BookYear | null;
  readonly intro: { readonly text: string; readonly more: boolean; readonly pages: readonly BookPrint[] } | null;
  readonly index: readonly { readonly level: number; readonly title: string; readonly page?: number }[];
  readonly indexPages: readonly BookPrint[];
  readonly firstPages: readonly BookPrint[];
}
/** The site's answer of /api/library/books/{id}, each part checked. */
export function cleanInfo(raw: unknown, site: string): BookInfo {
  const o = (raw ?? {}) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const year = (y: unknown): BookYear | null => {
    const { hijri, gregorian } = (y ?? {}) as Record<string, unknown>;
    const h = num(hijri, 1, 1600);
    const g = num(gregorian, 600, 2100);
    return h || g ? { ...(h ? { hijri: h } : {}), ...(g ? { gregorian: g } : {}) } : null;
  };
  const prints = (list: unknown): BookPrint[] =>
    (Array.isArray(list) ? list : []).flatMap((x) => {
      const m = typeof x === 'string' ? /^\/api\/library\/books\/\d+\/pages\/(\d+)\.webp$/.exec(x) : null;
      return m ? [{ page: Number(m[1]), uri: site + x }] : [];
    });
  const text = str(o.introduction?.text, 12_000);
  const pages = prints(o.introduction?.pages);
  const edition = year(o.edition?.year);
  const number = num(o.edition?.number, 1, 10);
  return {
    about: str(o.about, 4000), authorBio: str(o.authorBio, 1500), translator: str(o.translator, 300), reviewer: str(o.reviewer, 300), publisher: str(o.publisher, 300),
    edition: edition && number ? { number, year: edition } : null,
    listed: num(Number(str(o.listed, 10).slice(0, 4)), 1990, 2100),
    introDate: year(o.introduction?.date),
    intro: text || pages.length ? { text, more: o.introduction?.more === true, pages } : null,
    index: (Array.isArray(o.index) ? o.index : []).flatMap((h: Record<string, unknown>) => {
      const title = str(h?.title, 300);
      const page = num(h?.page, 1, 5000);
      return title ? [{ level: num(h.level, 0, 2) ?? 0, title, ...(page ? { page } : {}) }] : [];
    }),
    indexPages: prints(o.indexPages),
    firstPages: prints(o.firstPages),
  };
}

export const onSubject = (books: readonly LibraryBook[], s: Subject): LibraryBook[] => books.filter((b) => subjectsOf(b).includes(s));

// ---------- the reader's own things, kept in the settings ----------

/** A mark, with or without a note. In a printed page: where it was put, as parts of the page; in words: the paragraph. */
export interface BookMark {
  readonly id: number;
  /** The page, or the chapter's place. */
  readonly at: number;
  readonly x?: number;
  readonly y?: number;
  readonly b?: number;
  readonly note: string;
  /** The first words of the paragraph, to know it in the list. */
  readonly w?: string;
}
export const MAX_MARKS = 500;

export interface LibrarySettings {
  readonly seen: boolean;
  /** Steps of the letters' size over the design. */
  readonly font: number;
  readonly last: { readonly id: number; readonly at: number } | null;
  /** Where he stopped in each book: a chapter's place, or a page. */
  readonly at: Readonly<Record<string, number>>;
  /** The paragraph he stopped at in a chapter of words (a page is its own place). */
  readonly pos: Readonly<Record<string, number>>;
  /** His marks and notes in each book, put by a press anywhere in a page. */
  readonly marks: Readonly<Record<string, readonly BookMark[]>>;
  /** He has pressed a page once: the line that says it can be pressed is not shown again. */
  readonly tapped: boolean;
  /** The books on this phone, and each one's version. */
  readonly kept: Readonly<Record<string, number>>;
  /** The language of the source's list he looks at; the app's own until he chooses. */
  readonly lang: ListLang | null;
  /** The app's language when he chose it: in another language of the app, the books follow the app again (31 Dec). */
  readonly langIn: ListLang | null;
  /** What he saved for later, the last first. */
  readonly saved: readonly number[];
}
export const DEFAULT_LIBRARY: LibrarySettings = { seen: false, font: 0, last: null, at: {}, pos: {}, marks: {}, tapped: false, kept: {}, lang: null, langIn: null, saved: [] };
export const LIBRARY_FONT_MIN = -2;
export const LIBRARY_FONT_MAX = 5;
const NOTE_MAX = 4000;

function cleanMark(raw: unknown): BookMark | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  const id = num(o.id, 0, 1e15);
  const at = num(o.at, 0, 5000);
  if (id === null || at === null) return null;
  const x = num(o.x, 0, 1);
  const y = num(o.y, 0, 1);
  const b = num(o.b, 0, 1e5);
  const w = str(o.w, 200);
  return { id, at, ...(x !== null && y !== null ? { x, y } : {}), ...(b !== null ? { b } : {}), note: typeof o.note === 'string' ? o.note.slice(0, NOTE_MAX) : '', ...(w ? { w } : {}) };
}

export function cleanLibrary(raw: unknown): LibrarySettings {
  const o = (raw ?? {}) as Partial<Record<keyof LibrarySettings, unknown>>;
  const last = o.last as { id?: unknown; at?: unknown } | null | undefined;
  const numbers = (v: unknown, max: number) => Object.fromEntries(Object.entries((v ?? {}) as Record<string, unknown>).filter(([k, n]) => /^\d{1,9}$/.test(k) && num(n, 0, max) !== null)) as Record<string, number>;
  return {
    seen: o.seen === true,
    font: Math.round(num(o.font, LIBRARY_FONT_MIN, LIBRARY_FONT_MAX) ?? 0),
    last: last && num(last.id, 1, 1e9) !== null && num(last.at, 0, 5000) !== null ? { id: last.id as number, at: last.at as number } : null,
    at: numbers(o.at, 5000),
    pos: numbers(o.pos, 1e5),
    marks: Object.fromEntries(Object.entries((o.marks ?? {}) as Record<string, unknown>).flatMap(([k, v]) => {
      const list = /^\d{1,9}$/.test(k) && Array.isArray(v) ? v.flatMap((m) => cleanMark(m) ?? []).slice(0, MAX_MARKS) : [];
      return list.length ? [[k, list]] : [];
    })),
    tapped: o.tapped === true,
    kept: numbers(o.kept, 1e13),
    lang: LIST_LANGS.find((x) => x === o.lang) ?? null,
    langIn: LIST_LANGS.find((x) => x === o.langIn) ?? null,
    saved: [...new Set((Array.isArray(o.saved) ? o.saved : []).filter((n): n is number => num(n, 1, 1e9) !== null))].slice(0, 500),
  };
}

/** The language of the books on view: his choice while the app stays in the language he chose it in, or the app's. */
export const listLang = (l: LibrarySettings, app: ListLang): ListLang => (l.lang && l.langIn === app ? l.lang : app);
/** The books of one language; ours are Arabic. */
export const inLang = (books: readonly LibraryBook[], lang: ListLang): LibraryBook[] => books.filter((b) => (b.lang ?? 'ar') === lang);

/** One book in several languages, as the source links them: each book's own, by its number. */
export type SameBooks = ReadonlyMap<number, readonly (readonly [ListLang, number])[]>;
export function cleanSame(raw: unknown): SameBooks {
  const out = new Map<number, readonly (readonly [ListLang, number])[]>();
  const rows = (raw as { same?: unknown } | null)?.same;
  for (const row of Array.isArray(rows) ? rows : []) {
    const all = (Array.isArray(row) ? row : []).flatMap((x): (readonly [ListLang, number])[] => {
      const lang = Array.isArray(x) ? LIST_LANGS.find((l) => l === x[0]) : undefined;
      const id = lang ? num((x as unknown[])[1], 1, 1e9) : null;
      return lang && id !== null ? [[lang, id]] : [];
    });
    if (all.length > 1) for (const [, id] of all) out.set(id, all);
  }
  return out;
}

const inPlace = (a: BookMark, b: BookMark) => a.at - b.at || (a.b ?? a.y ?? 0) - (b.b ?? b.y ?? 0) || a.id - b.id;
/** A book's marks in the order of its pages. */
export const marksOf = (l: LibrarySettings, id: number): readonly BookMark[] => l.marks[id] ?? [];
/** Puts a mark, or writes over the one with its id. */
export function putMark(l: LibrarySettings, id: number, m: BookMark): LibrarySettings {
  const list = [...marksOf(l, id).filter((x) => x.id !== m.id), { ...m, note: m.note.trim().slice(0, NOTE_MAX) }].sort(inPlace).slice(0, MAX_MARKS);
  return { ...l, tapped: true, marks: { ...l.marks, [id]: list } };
}
export function dropMark(l: LibrarySettings, id: number, mark: number): LibrarySettings {
  const { [id]: list = [], ...rest } = l.marks;
  const left = list.filter((m) => m.id !== mark);
  return { ...l, marks: left.length ? { ...rest, [id]: left } : rest };
}
/** The mark already where he pressed: the paragraph's own, or the one on the same line of a page. */
export const markAt = (list: readonly BookMark[], at: number, p: { x?: number; y?: number; b?: number }): BookMark | undefined =>
  list.find((m) => m.at === at && (p.b !== undefined ? m.b === p.b : m.y !== undefined && Math.abs(m.y - p.y!) < 0.025));

/** Where he is now: the page, or the chapter and the paragraph at the top of the screen. */
export const readAt = (l: LibrarySettings, id: number, at: number, pos = 0): LibrarySettings =>
  l.last?.id === id && l.last.at === at && (l.pos[id] ?? 0) === pos ? l : { ...l, last: { id, at }, at: { ...l.at, [id]: at }, pos: { ...l.pos, [id]: pos } };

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
const names = new WeakMap<LibraryBook, string>();
/** Its title and author as the search compares them, worked out once: the lists hold thousands. */
const nameOf = (b: LibraryBook) => {
  let n = names.get(b);
  if (n === undefined) names.set(b, (n = `${searchable(b.title)}\n${searchable(b.by)}`));
  return n;
};
export function searchTitles(books: readonly LibraryBook[], query: string, limit = 40): TitleHit[] {
  const q = searchable(query);
  if (!q) return [];
  const own = books.filter((b) => nameOf(b).includes(q)).map((book): TitleHit => ({ book }));
  const chapters = books.filter((b) => !b.subjects).flatMap((book) => book.toc.flatMap((e, at): TitleHit[] => (searchable(e.t).includes(q) ? [{ book, at }] : [])));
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
