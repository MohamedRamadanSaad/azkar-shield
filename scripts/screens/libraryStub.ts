/**
 * The screens gallery's stand-in for services/library (metro.config.js points it here): the library's files are read
 * from a server on this machine (python3 -m http.server over the folder the site serves as /library, port 8099).
 * Without it the pages show what they show with no internet.
 */
import { cleanChapters, cleanIndex, type BookChapter, type LibraryBook } from '../../src/domain/library';

export const LIBRARY_URL = 'http://127.0.0.1:8099';
export const coverUrl = (b: LibraryBook) => `${LIBRARY_URL}/covers/${b.id}.webp?v=${b.ver}`;
export const pageUri = (b: LibraryBook, page: number) => `${LIBRARY_URL}/pages/${b.id}/${page}.webp`;
export const savedBooks = async () => null;
export async function newBooks(): Promise<LibraryBook[]> {
  const books = window.location.search.includes('library-offline') ? null : cleanIndex(await (await fetch(`${LIBRARY_URL}/index.json`)).json());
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
