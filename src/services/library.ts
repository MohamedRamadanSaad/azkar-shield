/**
 * The library's files: the list from sabil-elmomneen.org, kept for the next opening, and each book under the app's
 * documents: its words in one file, or its pages one file each. A book is said to be on the phone only when it is
 * whole.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { prayerVibration } from '../../modules/prayer-vibration';
import { cleanCatalog, cleanChapters, cleanIndex, cleanInfo, cleanSame, type SameBooks, type BookChapter, type BookInfo, type LibraryBook, type ListLang } from '../domain/library';

export const LIBRARY_URL = 'https://sabil-elmomneen.org/library';
const KEY = 'library.list.v1';
const TIMEOUT = 20_000;
/** Pages brought at the same time. */
const TOGETHER = 4;

/** null: it has no cover, and its name is written in its place. */
export const coverUrl = (b: LibraryBook): string | null => (!b.subjects ? `${LIBRARY_URL}/covers/${b.id}.webp?v=${b.ver}` : b.cover ? `${LIBRARY_URL}/small/${b.id}.webp` : null);
const dirOf = (id: number) => new Directory(Paths.document, 'library', String(id));
const textFile = (b: LibraryBook) => new File(dirOf(b.id), `${b.ver}.json`);
const sourceFile = (b: LibraryBook) => new File(dirOf(b.id), `${b.ver}.pdf`);
/** Of the source's list: its one file is brought, not its pages. */
const ofSource = (b: LibraryBook) => !!b.subjects;
const pageFile = (b: LibraryBook, page: number) => new File(dirOf(b.id), `${b.ver}-${page}.webp`);
export const pageUri = (b: LibraryBook, page: number): string => pageFile(b, page).uri;

/** The list as it last came; null before the first time. */
export async function savedBooks(): Promise<LibraryBook[] | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? cleanIndex(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

async function listOf(file: string, signal: AbortSignal): Promise<unknown> {
  const res = await fetch(`${LIBRARY_URL}/${file}`, { signal });
  if (!res.ok) throw new Error('library');
  return res.json();
}

/** Asks the site for the list, and for the books their owners sent. Throws when it does not answer with the first; the second may not be there. */
export async function newBooks(): Promise<LibraryBook[]> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  try {
    const [main, added] = await Promise.all([listOf('index.json', stop.signal), listOf('added.json', stop.signal).catch(() => null)]);
    const first = (main as { books?: unknown } | null)?.books;
    const more = (added as { books?: unknown } | null)?.books;
    const raw = Array.isArray(first) && Array.isArray(more) ? { books: [...first, ...more] } : main;
    const books = cleanIndex(raw);
    if (!books?.length) throw new Error('library');
    await AsyncStorage.setItem(KEY, JSON.stringify(raw));
    return books;
  } finally {
    clearTimeout(timer);
  }
}

/** Whether every file of this version of the book is here. */
export function isWhole(b: LibraryBook): boolean {
  try {
    if (ofSource(b)) return sourceFile(b).exists;
    if (b.kind === 'text') return textFile(b).exists;
    for (let p = 1; p <= b.pages; p += 1) if (!pageFile(b, p).exists) return false;
    return true;
  } catch {
    return false;
  }
}

async function bring(url: string, to: File, whole: (f: File) => boolean | Promise<boolean>, on?: (part: number) => void): Promise<void> {
  if (to.exists && to.size > 0) return;
  // Under another name until it is whole, so a cut download is never taken for the book.
  const part = new File(to.parentDirectory, `${to.name}.part`);
  if (part.exists) part.delete();
  await File.downloadFileAsync(url, part, on ? { onProgress: ({ bytesWritten, totalBytes }) => { if (totalBytes > 0) on(Math.min(0.99, bytesWritten / totalBytes)); } } : undefined);
  const good = await Promise.resolve(whole(part)).catch(() => false);
  if (!good) {
    if (part.exists) part.delete();
    throw new Error('library');
  }
  await part.move(to);
}

const busy = new Map<number, Promise<void>>();

/** Brings a book to the phone; `on` hears how much of it has come, 0 to 1. Throws when it cannot come whole. What came of its pages stays for the next try. */
export function bringBook(b: LibraryBook, on: (part: number) => void = () => undefined): Promise<void> {
  const running = busy.get(b.id);
  if (running) return running;
  const job = (async () => {
    const dir = dirOf(b.id);
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    // An older version of the book gives way.
    for (const f of dir.list()) if (!f.name.startsWith(`${b.ver}.`) && !f.name.startsWith(`${b.ver}-`)) f.delete();
    if (ofSource(b)) {
      const url = b.files?.[0];
      if (!url) throw new Error('library');
      await bring(url, sourceFile(b), async (f) => (await prayerVibration.pdfCount(pathOf(f))) > 0, on);
    } else if (b.kind === 'text') {
      await bring(`${LIBRARY_URL}/books/${b.id}.json?v=${b.ver}`, textFile(b), async (f) => cleanChapters(JSON.parse(await f.text())) !== null);
    } else {
      let next = 1;
      let done = 0;
      const worker = async () => {
        while (next <= b.pages) {
          const p = next;
          next += 1;
          // A page of the site itself (an address that is not there) is not a picture.
          await bring(`${LIBRARY_URL}/pages/${b.id}/${p}.webp?v=${b.ver}`, pageFile(b, p), (f) => f.size > 600);
          done += 1;
          on(done / b.pages);
        }
      };
      await Promise.all(Array.from({ length: Math.min(TOGETHER, b.pages) }, worker));
    }
    on(1);
  })().finally(() => busy.delete(b.id));
  busy.set(b.id, job);
  return job;
}

const pathOf = (f: File) => decodeURIComponent(f.uri.replace(/^file:\/\//, ''));
/** What was drawn stands in the phone's cache, which the phone empties when it needs the room. */
const drawing = new Map<string, Promise<string | null>>();
/** A page of a book of the source, drawn as wide as asked; null when it cannot be drawn. */
export function drawnPage(b: LibraryBook, page: number, width: number): Promise<string | null> {
  const out = new File(new Directory(Paths.cache, 'library', String(b.id)), `${page}-${width}.jpg`);
  const running = drawing.get(out.uri);
  if (running) return running;
  const job = (async () => {
    if (out.exists && out.size > 0) return out.uri;
    return (await prayerVibration.pdfPage(pathOf(sourceFile(b)), page, width, pathOf(out))) ? out.uri : null;
  })().catch(() => null).finally(() => drawing.delete(out.uri));
  drawing.set(out.uri, job);
  return job;
}
/** The drawn pages of every book but the one he reads leave the phone: they are drawn again in a moment. */
export function keepDrawn(id: number | null): void {
  try {
    const all = new Directory(Paths.cache, 'library');
    if (all.exists) for (const d of all.list()) if (d instanceof Directory && d.name !== String(id)) d.delete();
  } catch {
    // Only room is lost.
  }
}

const listFile = (lang: ListLang) => new File(new Directory(Paths.document, 'library-lists'), `${lang}.json`);
const LIST_KEY = 'library.lists.v1';
/** A list is asked for again after three days: it is some hundred kilobytes, and changes little. */
const LIST_MS = 3 * 86_400_000;
/** The source's list as it last came; null before the first time. */
export async function savedCatalog(lang: ListLang): Promise<{ books: LibraryBook[]; old: boolean } | null> {
  try {
    const f = listFile(lang);
    const books = f.exists ? cleanCatalog(JSON.parse(await f.text()), lang) : null;
    if (!books?.length) return null;
    const at = (JSON.parse((await AsyncStorage.getItem(LIST_KEY)) ?? '{}') as Record<string, number>)[lang] ?? 0;
    return { books, old: Math.abs(Date.now() - at) > LIST_MS };
  } catch {
    return null;
  }
}
export async function newCatalog(lang: ListLang): Promise<LibraryBook[]> {
  const f = listFile(lang);
  if (!f.parentDirectory.exists) f.parentDirectory.create({ intermediates: true, idempotent: true });
  const part = new File(f.parentDirectory, `${lang}.part`);
  if (part.exists) part.delete();
  await File.downloadFileAsync(`${LIBRARY_URL}/catalog/${lang}.json`, part);
  const books = cleanCatalog(JSON.parse(await part.text()), lang);
  if (!books?.length) throw new Error('library');
  if (f.exists) f.delete();
  await part.move(f);
  const was = JSON.parse((await AsyncStorage.getItem(LIST_KEY)) ?? '{}') as Record<string, number>;
  await AsyncStorage.setItem(LIST_KEY, JSON.stringify({ ...was, [lang]: Date.now() }));
  return books;
}

let same: SameBooks | null = null;
/** Which books are one book in several languages. Kept like the lists; empty when it never came. */
export async function sameBooks(): Promise<SameBooks> {
  if (same) return same;
  const f = new File(new Directory(Paths.document, 'library-lists'), 'same.json');
  const kept = async () => (f.exists ? cleanSame(JSON.parse(await f.text())) : null);
  try {
    const at = (JSON.parse((await AsyncStorage.getItem(LIST_KEY)) ?? '{}') as Record<string, number>).same ?? 0;
    const had = Math.abs(Date.now() - at) < LIST_MS ? await kept() : null;
    if (had?.size) return (same = had);
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), TIMEOUT);
    const raw = await listOf('catalog/same.json', stop.signal).finally(() => clearTimeout(timer));
    const got = cleanSame(raw);
    if (!got.size) throw new Error('library');
    if (!f.parentDirectory.exists) f.parentDirectory.create({ intermediates: true, idempotent: true });
    f.write(JSON.stringify(raw));
    const was = JSON.parse((await AsyncStorage.getItem(LIST_KEY)) ?? '{}') as Record<string, number>;
    await AsyncStorage.setItem(LIST_KEY, JSON.stringify({ ...was, same: Date.now() }));
    return (same = got);
  } catch {
    return (await kept().catch(() => null)) ?? new Map();
  }
}

/** What the source says of a book, from the site's small files. '' when there is nothing, or no network. */
export async function aboutBook(b: LibraryBook): Promise<string> {
  try {
    const lang = b.lang ?? 'ar';
    const res = await fetch(`${LIBRARY_URL}/about/${lang}/${b.id % 40}.json`);
    const text = res.ok ? ((await res.json()) as Record<string, unknown>)[b.id] : '';
    return typeof text === 'string' ? text.slice(0, 2000) : '';
  } catch {
    return '';
  }
}

const SITE = 'https://sabil-elmomneen.org';
const known = new Map<number, BookInfo>();
/** What the site knows of a book before it is brought. With no network, or for one it does not know, all of it is empty. */
export async function bookInfo(b: LibraryBook): Promise<BookInfo> {
  const had = known.get(b.id);
  if (had) return had;
  try {
    const res = await fetch(`${SITE}/api/library/books/${b.id}`);
    if (!res.ok) return cleanInfo(null, SITE);
    const info = cleanInfo(await res.json(), SITE);
    known.set(b.id, info);
    return info;
  } catch {
    return cleanInfo(null, SITE);
  }
}

/** The book's own page on the site: what he shares, and what a comment names. */
export const pageOf = (b: LibraryBook) => `https://sabil-elmomneen.org/books/${b.id}${b.lang && b.lang !== 'ar' ? `?l=${b.lang}` : ''}`;

/** «تعليق على كتاب»: to the site's messages, with the book's name and its page. The word of what went wrong, or null. */
export async function sendComment(b: LibraryBook, words: string, email: string, lang: 'ar' | 'en'): Promise<'tooMany' | 'failed' | null> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  try {
    const res = await fetch('https://sabil-elmomneen.org/api/submissions', {
      method: 'POST', signal: stop.signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'BOOK_COMMENT', lang, subject: `تعليق على كتاب: ${b.title}`.slice(0, 150), message: `${words.trim()}\n\n${pageOf(b)}`, ...(email.trim() ? { email: email.trim() } : {}), website: '' }),
    });
    return res.ok ? null : res.status === 429 ? 'tooMany' : 'failed';
  } catch {
    return 'failed';
  } finally {
    clearTimeout(timer);
  }
}

let open: { key: string; chapters: BookChapter[] }[] = [];
/** A text book's chapters, from the phone; null when it is not here. The last three stay read. */
export async function readBook(b: LibraryBook): Promise<BookChapter[] | null> {
  const key = `${b.id}-${b.ver}`;
  const hit = open.find((o) => o.key === key);
  if (hit) return hit.chapters;
  try {
    const f = textFile(b);
    if (!f.exists) return null;
    const chapters = cleanChapters(JSON.parse(await f.text()));
    if (!chapters) return null;
    open = [{ key, chapters }, ...open].slice(0, 3);
    return chapters;
  } catch {
    return null;
  }
}
/** What is read already, without waiting. */
export const bookNow = (b: LibraryBook): BookChapter[] | null => open.find((o) => o.key === `${b.id}-${b.ver}`)?.chapters ?? null;

/** Takes a book off the phone. */
export function removeBook(id: number): void {
  open = open.filter((o) => !o.key.startsWith(`${id}-`));
  try {
    const d = dirOf(id);
    if (d.exists) d.delete();
  } catch {
    // Nothing to take off.
  }
}
