/**
 * The library for its pages: the list (as last kept, then asked for anew), what is on its way to the phone, and
 * bringing a book. One store for all of them, so a book that is coming keeps coming from page to page.
 */
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { type LibraryBook } from '../../domain/library';
import { bringBook, newBooks, removeBook, savedBooks } from '../../services/library';
import { useApp } from '../../state/AppState';

export interface LibraryState {
  readonly books: readonly LibraryBook[];
  /** idle: not asked yet; loading; fresh; offline: the site did not answer. */
  readonly state: 'idle' | 'loading' | 'fresh' | 'offline';
  /** How much of each book on its way has come, 0 to 1. */
  readonly coming: Readonly<Record<number, number>>;
  /** The last one that could not come. */
  readonly failed: number | null;
}

const EMPTY: LibraryState = { books: [], state: 'idle', coming: {}, failed: null };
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
