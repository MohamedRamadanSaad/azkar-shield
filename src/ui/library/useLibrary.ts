/**
 * The library for its pages: our books and the source's list in the language he looks at (as last kept, then asked for
 * anew), what is on its way to the phone, and bringing a book. One store for all of them, so a book that is coming
 * keeps coming from page to page.
 */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { joinLists, LIST_LANGS, listLang, readable, type LibraryBook, type ListLang } from '../../domain/library';
import { bringBook, newBooks, newCatalog, removeBook, sameBooks, savedBooks, savedCatalog } from '../../services/library';
import { useApp } from '../../state/AppState';

export interface LibraryState {
  /** The books we set out, and those their owners sent. */
  readonly books: readonly LibraryBook[];
  /** The source's own lists that have come. */
  readonly lists: Readonly<Partial<Record<ListLang, readonly LibraryBook[]>>>;
  /** idle: not asked yet; loading; fresh; offline: the site did not answer. */
  readonly state: 'idle' | 'loading' | 'fresh' | 'offline';
  /** The list on its way, and the one that could not come. */
  readonly listing: ListLang | null;
  readonly lost: ListLang | null;
  /** How much of each book on its way has come, 0 to 1. */
  readonly coming: Readonly<Record<number, number>>;
  /** The last one that could not come. */
  readonly failed: number | null;
}

const EMPTY: LibraryState = { books: [], lists: {}, state: 'idle', listing: null, lost: null, coming: {}, failed: null };
let now = EMPTY;
const hearers = new Set<() => void>();
const put = (patch: Partial<LibraryState>) => {
  now = { ...now, ...patch };
  hearers.forEach((h) => h());
};
const hear = (h: () => void) => {
  hearers.add(h);
  return () => void hearers.delete(h);
};
/** For tests and the gallery of screens. */
export const setLibrary = (s: Partial<LibraryState>) => put({ ...EMPTY, ...s });

/** The list again: the kept one first, then the site's. */
export async function refreshLibrary(): Promise<void> {
  if (now.state === 'loading') return;
  put({ state: 'loading' });
  if (!now.books.length) {
    const saved = await savedBooks();
    if (saved && !now.books.length) put({ books: saved });
  }
  try {
    put({ books: await newBooks(), state: 'fresh' });
  } catch {
    put({ state: 'offline' });
  }
}

/** The source's list in a language: the kept one, and the site's where there is none or it is old. */
export async function loadList(lang: ListLang): Promise<void> {
  if (now.listing === lang) return;
  put({ listing: lang, lost: null });
  const add = (books: readonly LibraryBook[]) => put({ lists: { ...now.lists, [lang]: books } });
  const saved = now.lists[lang] ? null : await savedCatalog(lang);
  if (saved) add(saved.books);
  try {
    if (!now.lists[lang] || saved?.old) add(await newCatalog(lang));
  } catch {
    if (!now.lists[lang]) put({ lost: lang });
  }
  if (now.listing === lang) put({ listing: null });
}

/** The kept lists of the other languages, for a book of theirs that is on the phone or saved. Nothing is asked of the site. */
let looking = false;
export async function findKept(ids: readonly number[]): Promise<void> {
  if (looking) return;
  looking = true;
  try {
    for (const lang of LIST_LANGS) {
      if (now.lists[lang]) continue;
      if (ids.every((id) => now.books.some((b) => b.id === id) || Object.values(now.lists).some((l) => l?.some((b) => b.id === id)))) return;
      const saved = await savedCatalog(lang);
      if (saved && !now.lists[lang]) put({ lists: { ...now.lists, [lang]: saved.books } });
    }
  } finally {
    looking = false;
  }
}

/** Our books alone, for the places that need no more (the academies' amounts). */
export function useLibrary() {
  const { settings, updateSettings } = useApp();
  const s = useSyncExternalStore(hear, () => now, () => now);
  useEffect(() => {
    if (now.state === 'idle') void refreshLibrary();
  }, []);

  const kept = settings.library.kept;
  const isHere = useCallback((b: LibraryBook) => kept[b.id] === b.ver, [kept]);
  /** True once the book is whole on the phone. */
  const bring = useCallback(
    async (b: LibraryBook): Promise<boolean> => {
      put({ failed: null, coming: { ...now.coming, [b.id]: now.coming[b.id] ?? 0 } });
      let shown = 0;
      try {
        await bringBook(b, (part) => {
          // A step of a twentieth is enough for the eye.
          if (part < 1 && part - shown < 0.05) return;
          shown = part;
          if (now.coming[b.id] !== undefined) put({ coming: { ...now.coming, [b.id]: part } });
        });
        updateSettings((x) => ({ ...x, library: { ...x.library, kept: { ...x.library.kept, [b.id]: b.ver } } }));
        return true;
      } catch {
        put({ failed: b.id });
        return false;
      } finally {
        const { [b.id]: _, ...rest } = now.coming;
        put({ coming: rest });
      }
    },
    [updateSettings],
  );
  /** Off the phone, or found not to be there after all. */
  const drop = useCallback(
    (id: number) => {
      removeBook(id);
      updateSettings((x) => {
        const { [id]: _, ...rest } = x.library.kept;
        return { ...x, library: { ...x.library, kept: rest } };
      });
    },
    [updateSettings],
  );
  return { ...s, isHere, bring, drop };
}

/** Every book of the language he looks at (`own`: of the app's language): ours first in Arabic, then the source's list. */
export function useShelves(own = false) {
  const { settings, updateSettings } = useApp();
  const lib = useLibrary();
  const lang: ListLang = own ? settings.language : listLang(settings.library, settings.language);
  const list = lib.lists[lang];
  const { kept, saved } = settings.library;
  useEffect(() => {
    void loadList(lang).then(() => findKept([...Object.keys(kept).map(Number), ...saved]));
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = useMemo(() => joinLists(lang === 'ar' ? lib.books : [], list ?? []), [lang, lib.books, list]);
  const setLang = useCallback((l: ListLang) => updateSettings((s) => ({ ...s, library: { ...s.library, lang: l, langIn: s.language } })), [updateSettings]);
  return { ...lib, all, lang, setLang, waiting: !list && lib.listing === lang, lost: !list && lib.lost === lang };
}

/** One book, whichever list it is in; undefined while it has not come. */
export function useBook(id: number): LibraryBook | undefined {
  const { books, lists } = useLibrary();
  const { settings } = useApp();
  const lang: ListLang = listLang(settings.library, settings.language);
  const known = books.some((b) => b.id === id) || Object.values(lists).some((l) => l?.some((b) => b.id === id));
  useEffect(() => {
    if (!known) void loadList(lang).then(() => findKept([id]));
  }, [known, lang, id]);
  return useMemo(() => {
    const listed = Object.values(lists).flatMap((l) => l?.find((b) => b.id === id) ?? [])[0];
    const own = books.find((b) => b.id === id);
    return own ? joinLists([own], listed ? [listed] : [])[0] : listed;
  }, [books, lists, id]);
}

/** How long a press waits for the list of languages before the book comes without the question. */
const OTHERS_MS = 1500;
/** The book in the other languages of the library; none when that is not known in time. */
export async function othersOf(book: LibraryBook): Promise<readonly (readonly [ListLang, number])[]> {
  const late = new Promise<null>((ok) => { setTimeout(() => ok(null), OTHERS_MS); });
  const all = await Promise.race([sameBooks(), late]);
  return all?.get(book.id) ?? [];
}
/** Asked for with the page, so that a press finds it. */
export function useOthersSoon(wanted: boolean): void {
  useEffect(() => {
    if (wanted) void sameBooks();
  }, [wanted]);
}

/** A book of another language's list, once that list has come; undefined when it has not, or has no file to bring. */
export async function bookIn(lang: ListLang, id: number): Promise<LibraryBook | undefined> {
  if (!now.lists[lang]) await loadList(lang);
  const b = now.lists[lang]?.find((x) => x.id === id);
  return b && readable(b) ? b : undefined;
}
