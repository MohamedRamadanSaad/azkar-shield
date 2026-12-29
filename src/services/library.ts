/**
 * The library's files: the list from sabil-elmomneen.org, kept for the next opening, and each book under the app's
 * documents: its words in one file, or its pages one file each. A book is said to be on the phone only when it is
 * whole.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { cleanChapters, cleanIndex, type BookChapter, type LibraryBook } from '../domain/library';

export const LIBRARY_URL = 'https://sabil-elmomneen.org/library';
const KEY = 'library.list.v1';
const TIMEOUT = 20_000;
/** Pages brought at the same time. */
const TOGETHER = 4;

export const coverUrl = (b: LibraryBook) => `${LIBRARY_URL}/covers/${b.id}.webp?v=${b.ver}`;
const dirOf = (id: number) => new Directory(Paths.document, 'library', String(id));
const textFile = (b: LibraryBook) => new File(dirOf(b.id), `${b.ver}.json`);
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
    if (b.kind === 'text') return textFile(b).exists;
    for (let p = 1; p <= b.pages; p += 1) if (!pageFile(b, p).exists) return false;
    return true;
  } catch {
    return false;
  }
}

async function bring(url: string, to: File, whole: (f: File) => boolean | Promise<boolean>): Promise<void> {
  if (to.exists && to.size > 0) return;
  // Under another name until it is whole, so a cut download is never taken for the book.
  const part = new File(to.parentDirectory, `${to.name}.part`);
  if (part.exists) part.delete();
  await File.downloadFileAsync(url, part);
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
    if (b.kind === 'text') {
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
