/**
 * رياض الصالحين مع فوائد وهدايات (riyadh.islamenc.com, IslamHouse.com - IslamEnc.com).
 *
 * The book comes as the site's pages, in order: the commentary's introduction, the author's
 * biography, the book's standing, the author's introduction, then the 372 chapters. Each page
 * is a list of blocks, each block its kind then its words, exactly as the site has them:
 *   t  the chapter title         k  a book heading («كتاب الأدب»)   h  another heading
 *   s  a section heading (غريب الحديث، هداية الحديث …)          p  a paragraph
 *   q  a hadith (starts «chapter/book number»)
 * Inside a block, a run is a plain string or [kind, text] for the site's own marks:
 *   m  a verse in the text of the Madinah mushaf (the build matched the site's verse to it)
 *   v  a verse as the site has it (no match found)   b  other words the site puts in brackets
 *   n  the text the site sets off in its accent (the hadith's quoted words, not only the
 *      Prophet's ﷺ: a Companion's words too)          r  a reference    c  the joining words
 */
import { searchable } from './hisn';

export type RiyadhSpan = string | readonly [RiyadhMark, string];
export type RiyadhMark = 'v' | 'm' | 'b' | 'n' | 'r' | 'c';
export type RiyadhBlockKind = 't' | 'k' | 'h' | 's' | 'p' | 'q';
export type RiyadhBlock = readonly [RiyadhBlockKind, ...RiyadhSpan[]];

export interface RiyadhPage {
  /** The site's page number. */
  readonly p: number;
  readonly b: readonly RiyadhBlock[];
  /** The chapter read aloud (Arabic pages only). */
  readonly a?: string;
  /** The book number of each hadith (q block) on the page, in order. */
  readonly h?: readonly number[];
}

export interface RiyadhTocEntry {
  readonly p: number;
  readonly t: string;
  /** Chapter number (1–372); absent on the introduction pages. */
  readonly n?: number;
  /** The book (كتاب) the chapter belongs to. */
  readonly k?: string;
  /** First and last hadith number in the chapter. */
  readonly h?: readonly [number, number];
}

export interface RiyadhSource {
  readonly name: string;
  readonly publisher: string;
  readonly url: string;
  readonly retrieved: string;
  readonly pages: number;
  readonly hadiths: number;
}

export interface RiyadhPlace {
  readonly h: number | null;
  readonly y: number;
}

export interface RiyadhBookmark {
  readonly p: number;
  readonly h: number;
}

export interface RiyadhSettings {
  /** Favourite chapters, by page, newest last. */
  readonly favPages: readonly number[];
  /** Favourite hadiths, by book number, newest last. */
  readonly favHadiths: readonly number[];
  /** The reader's notes on a chapter, by page. */
  readonly notes: Readonly<Record<string, string>>;
  /** The page opened last («أكمل من حيث توقفت»). */
  readonly last: number | null;
  /** Where in that page: the hadith in view (null above the first one) and how far under its top. */
  readonly at: RiyadhPlace | null;
  /** The reader's own mark: one hadith of the book, by its page and number. */
  readonly mark: RiyadhBookmark | null;
  /** Reading size step: 0 is the default, −2 … 4. */
  readonly font: number;
  /** The section was opened once: its «جديد» badge and the dot on «المزيد» go. */
  readonly seen: boolean;
}

export const DEFAULT_RIYADH: RiyadhSettings = { favPages: [], favHadiths: [], notes: {}, last: null, at: null, mark: null, font: 0, seen: false };

export const RIYADH_FONT_MIN = -2;
export const RIYADH_FONT_MAX = 4;
export const NOTE_MAX = 4000;

const intList = (raw: unknown, max: number): number[] => {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (const v of raw) if (Number.isInteger(v) && v >= 1 && v <= max && !out.includes(v)) out.push(v);
  return out;
};

export function cleanRiyadhNotes(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const page = Number(k);
    if (!Number.isInteger(page) || page < 1 || page > 2000 || typeof v !== 'string') continue;
    const text = v.slice(0, NOTE_MAX);
    if (text.trim()) out[String(page)] = text;
  }
  return out;
}

const whole = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

function cleanPlace(raw: unknown): RiyadhPlace | null {
  const o = (raw ?? {}) as { h?: unknown; y?: unknown };
  if (!whole(o.y, 0, 1_000_000)) return null;
  return o.h === null ? { h: null, y: o.y } : whole(o.h, 1, 5000) ? { h: o.h, y: o.y } : null;
}

function cleanMark(raw: unknown): RiyadhBookmark | null {
  const o = (raw ?? {}) as { p?: unknown; h?: unknown };
  return whole(o.p, 1, 2000) && whole(o.h, 1, 5000) ? { p: o.p, h: o.h } : null;
}

/** The place `y` points down a page is at, by the tops of the hadiths drawn: the last one begun, and how far into it. */
export function placeAt(tops: ReadonlyMap<number, number>, y: number, slack = 24): RiyadhPlace {
  let h: number | null = null;
  let top = 0;
  for (const [n, at] of tops) if (at <= y + slack && (h === null || at > top)) [h, top] = [n, at];
  return { h, y: Math.max(0, Math.round(y - top)) };
}

export function cleanRiyadh(raw: unknown): RiyadhSettings {
  const o = (raw ?? {}) as Partial<Record<keyof RiyadhSettings, unknown>>;
  const font = Number.isInteger(o.font) ? Math.max(RIYADH_FONT_MIN, Math.min(RIYADH_FONT_MAX, o.font as number)) : 0;
  const last = Number.isInteger(o.last) && (o.last as number) >= 1 && (o.last as number) <= 2000 ? (o.last as number) : null;
  return {
    favPages: intList(o.favPages, 2000),
    favHadiths: intList(o.favHadiths, 5000),
    notes: cleanRiyadhNotes(o.notes),
    last,
    at: last === null ? null : cleanPlace(o.at),
    mark: cleanMark(o.mark),
    font,
    seen: o.seen === true,
  };
}

export const toggleIn = (list: readonly number[], id: number): number[] => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export function setNote(notes: Readonly<Record<string, string>>, page: number, text: string): Record<string, string> {
  const out = { ...notes };
  const t = text.slice(0, NOTE_MAX);
  if (t.trim()) out[String(page)] = t;
  else delete out[String(page)];
  return out;
}

/** The words of a block or span list, marks dropped. */
export const plain = (spans: readonly RiyadhSpan[]): string => spans.map((s) => (typeof s === 'string' ? s : s[1])).join('');

export const blockText = (b: RiyadhBlock): string => plain(b.slice(1) as RiyadhSpan[]);

/** «12/345 ــ وعن …»: the chapter's own number and the book's number of a hadith block. */
export function hadithNumber(b: RiyadhBlock): { inChapter: number; inBook: number } | null {
  if (b[0] !== 'q') return null;
  const m = /^\s*(\d+)\s*\/\s*(\d+)/.exec(blockText(b));
  return m ? { inChapter: Number(m[1]), inBook: Number(m[2]) } : null;
}

/** The hadith's words without its leading «1/1 ــ» (shown as a badge instead). */
export function withoutNumber(spans: readonly RiyadhSpan[]): RiyadhSpan[] {
  const out = [...spans];
  const first = out[0];
  if (typeof first === 'string') {
    const rest = first.replace(/^\s*(?:\d+\s*\/\s*)?\d+\s*[ـ\-–]+\s*/, '');
    if (rest) out[0] = rest;
    else out.shift();
  }
  return out;
}

/** The chapter title without its number («12 ــ باب …» → «باب …»). */
export const bareTitle = (t: string): string => t.replace(/^\s*\d+\s*[ـ\-–]+\s*/, '').trim();

/**
 * Books in order, each with its chapters, for the list. Introduction pages come first under
 * null; the first chapters, which the site gives no book heading, under ''.
 */
export function groupByBook(toc: readonly RiyadhTocEntry[]): { book: string | null; items: RiyadhTocEntry[] }[] {
  const out: { book: string | null; items: RiyadhTocEntry[] }[] = [];
  for (const e of toc) {
    const book = e.n === undefined ? null : (e.k ?? '');
    const last = out[out.length - 1];
    if (last && last.book === book) last.items.push(e);
    else out.push({ book, items: [e] });
  }
  return out;
}

/** One entry of the book's contents: the introduction, the opening chapters (1–83, which
 * the author put under no book), or one of its books, with its chapters and hadith range. */
export interface RiyadhBook {
  /** Position in the contents, used in the route. */
  readonly i: number;
  /** null for the introduction, '' for the opening chapters, else the book's own heading. */
  readonly book: string | null;
  readonly items: readonly RiyadhTocEntry[];
  /** Number of numbered chapters. */
  readonly chapters: number;
  readonly first?: number;
  readonly last?: number;
}

export function riyadhBooks(toc: readonly RiyadhTocEntry[]): RiyadhBook[] {
  return groupByBook(toc).map((g, i) => {
    const ranges = g.items.filter((e) => e.h).map((e) => e.h!);
    return {
      i,
      book: g.book,
      items: g.items,
      chapters: g.items.filter((e) => e.n !== undefined).length,
      ...(ranges.length ? { first: ranges[0][0], last: ranges[ranges.length - 1][1] } : {}),
    };
  });
}

/** The contents entry a page belongs to (0 when the page is unknown). */
export function bookIndexOf(books: readonly RiyadhBook[], page: number): number {
  return books.find((b) => b.items.some((e) => e.p === page))?.i ?? 0;
}

export interface RiyadhHit {
  readonly page: number;
  /** The hadith's number in the book when the hit is a hadith. */
  readonly hadith?: number;
  readonly snippet: string;
}

/** Titles first (by words or chapter number), then hadiths by book number or words. */
export function searchTitles(toc: readonly RiyadhTocEntry[], query: string, titleOf: (e: RiyadhTocEntry) => string = (e) => e.t): RiyadhTocEntry[] {
  const q = searchable(query);
  if (!q) return [...toc];
  return toc.filter((e) => searchable(titleOf(e)).includes(q) || String(e.n) === q || searchable(e.t).includes(q));
}

/** The page's hadiths with their book numbers, in order. */
export function pageHadiths(pg: RiyadhPage): { b: RiyadhBlock; n: number }[] {
  const out: { b: RiyadhBlock; n: number }[] = [];
  let i = 0;
  for (const b of pg.b) {
    if (b[0] !== 'q') continue;
    const n = pg.h?.[i] ?? hadithNumber(b)?.inBook;
    i += 1;
    if (n !== undefined) out.push({ b, n });
  }
  return out;
}

/** A hadith's words for a list or a share, its leading number dropped. */
export const hadithSnippet = (b: RiyadhBlock, max = 160): string => plain(withoutNumber(b.slice(1) as RiyadhSpan[])).slice(0, max);

export function searchHadiths(pages: readonly RiyadhPage[], query: string, limit = 60): RiyadhHit[] {
  const q = searchable(query);
  if (q.length < 2) return [];
  const out: RiyadhHit[] = [];
  const asNumber = /^\d+$/.test(q) ? Number(q) : null;
  for (const pg of pages) {
    for (const { b, n } of pageHadiths(pg)) {
      if (asNumber !== null ? n === asNumber : searchable(blockText(b)).includes(q)) {
        out.push({ page: pg.p, hadith: n, snippet: hadithSnippet(b) });
        if (out.length >= limit) return out;
      }
    }
  }
  return out;
}

/** Notes as a file to keep, and back (the competitor's «تصدير واستيراد»). */
export function exportNotes(s: RiyadhSettings): string {
  return JSON.stringify({ app: 'muslim-shield', kind: 'riyadh-notes', v: 1, notes: s.notes, favPages: s.favPages, favHadiths: s.favHadiths }, null, 2);
}

export function importNotes(s: RiyadhSettings, text: string): RiyadhSettings | null {
  let o: { kind?: unknown; notes?: unknown; favPages?: unknown; favHadiths?: unknown };
  try {
    o = JSON.parse(text);
  } catch {
    return null;
  }
  if (!o || o.kind !== 'riyadh-notes') return null;
  const notes = { ...s.notes, ...cleanRiyadhNotes(o.notes) };
  const favPages = [...s.favPages, ...intList(o.favPages, 2000).filter((x) => !s.favPages.includes(x))];
  const favHadiths = [...s.favHadiths, ...intList(o.favHadiths, 5000).filter((x) => !s.favHadiths.includes(x))];
  return { ...s, notes, favPages, favHadiths };
}
