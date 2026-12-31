/**
 * The screens gallery's stand-in for services/library (metro.config.js points it here): the library's files are read
 * from a server on this machine (python3 -m http.server over the folder the site serves as /library, port 8099).
 * Without it the pages show what they show with no internet.
 */
import { cleanCatalog, cleanChapters, cleanIndex, cleanInfo, cleanSame, type BookInfo, type BookChapter, type LibraryBook, type ListLang } from '../../src/domain/library';

export const LIBRARY_URL = 'http://127.0.0.1:8099';
export const coverUrl = (b: LibraryBook) => (!b.subjects ? `${LIBRARY_URL}/covers/${b.id}.webp?v=${b.ver}` : b.cover ? `${LIBRARY_URL}/small/${b.id}.webp` : null);
export const pageUri = (b: LibraryBook, page: number) => `${LIBRARY_URL}/pages/${b.id}/${page}.webp`;
export const sameBooks = async () => cleanSame(await (await fetch(`${LIBRARY_URL}/catalog/same.json`)).json());
export const savedBooks = async () => null;
export async function newBooks(): Promise<LibraryBook[]> {
  const books = window.location.href.includes('library-offline') ? null : cleanIndex(await (await fetch(`${LIBRARY_URL}/index.json`)).json());
  if (!books) throw new Error('library');
  return books.map((b) => ({ ...b, ver: 1 }));
}
export const isWhole = () => true;
/** A book pressed here stays on its way. */
export function bringBook(_b: LibraryBook, on: (part: number) => void): Promise<void> {
  on(0.4);
  return new Promise(() => undefined);
}
export const readBook = async (b: LibraryBook): Promise<BookChapter[] | null> => cleanChapters(await (await fetch(`${LIBRARY_URL}/books/${b.id}.json`)).json());
export const bookNow = () => null;
export const removeBook = () => undefined;
/** The Arabic list is on the phone, whatever the app's language: the books of these pages are its. */
export const savedCatalog = async (lang: ListLang) => (lang === 'ar' && !window.location.href.includes('library-offline') ? { books: await newCatalog('ar'), old: false } : null);
export async function newCatalog(lang: ListLang): Promise<LibraryBook[]> {
  const books = window.location.href.includes('library-offline') ? null : cleanCatalog(await (await fetch(`${LIBRARY_URL}/catalog/${lang}.json`)).json(), lang);
  if (!books) throw new Error('library');
  return books;
}
export const drawnPage = async (b: LibraryBook, page: number) => ([10, 11, 12, 13, 14].includes(page) ? `${LIBRARY_URL}/drawn/${b.id}/${page}.jpg` : null);
export const keepDrawn = () => undefined;
export const pageOf = (b: LibraryBook) => `https://sabil-elmomneen.org/books/${b.id}`;
export const aboutBook = async (b: LibraryBook) => (((await (await fetch(`${LIBRARY_URL}/about/${b.lang ?? 'ar'}/${b.id % 40}.json`)).json()) as Record<string, string>)[b.id] ?? '');
/** From the site's API running on this machine (port 8090); without it, nothing is known of a book. */
export const bookInfo = async (b: LibraryBook): Promise<BookInfo> => cleanInfo(await fetch(`http://127.0.0.1:8090/api/library/books/${b.id}`).then((r) => (r.ok ? r.json() : null)).catch(() => null), 'http://127.0.0.1:8090');
export const sendComment = async () => null;
