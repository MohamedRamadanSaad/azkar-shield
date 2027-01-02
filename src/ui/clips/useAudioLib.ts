/** What دار الإسلام has where he is in «المكتبة الصوتية»: its libraries and tags, the items of the open one, and the parts of the open item. */
import { useCallback, useEffect, useState } from 'react';
import { cleanIndex, cleanItems, cleanParts, indexPath, type ClipsAt, type LibIndex, type LibItem, type LibParts } from '../../domain/audioLib';
import type { Lang } from '../../domain/types';
import { audioIndex } from '../../services/audioLib';

/** Undefined while it is on its way, null when it did not come. */
function useIndex<T>(path: string | null, clean: (v: unknown) => T | null): readonly [T | null | undefined, () => void] {
  const [got, setGot] = useState<{ readonly path: string; readonly v: T | null } | null>(null);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!path) return undefined;
    let here = true;
    audioIndex(path, clean).then(
      (v) => void (here && setGot({ path, v })),
      () => void (here && setGot({ path, v: null })),
    );
    return () => {
      here = false;
    };
  }, [path, clean, turn]);
  return [got?.path === path ? got?.v : undefined, useCallback(() => setTurn((n) => n + 1), [])];
}

export interface AudioLib {
  readonly libs: readonly LibIndex[];
  readonly items: readonly LibItem[];
  readonly parts: LibParts | null;
  readonly loading: boolean;
  readonly failed: boolean;
  /** Asks again for what did not come. */
  readonly again: () => void;
}

export function useAudioLib(lang: Lang, at: ClipsAt): AudioLib {
  const [libs, libsAgain] = useIndex(indexPath(lang), cleanIndex);
  const inIt = at.lib !== 'marks' && !!libs?.some((l) => l.id === at.lib);
  const [items, itemsAgain] = useIndex(inIt ? indexPath(lang, { lib: at.lib }) : null, cleanItems);
  const [parts, partsAgain] = useIndex(inIt && at.item ? indexPath(lang, at) : null, cleanParts);
  const all = at.lib === 'marks' ? [] : [libs, ...(inIt ? [items] : []), ...(inIt && at.item ? [parts] : [])];
  return {
    libs: libs ?? [],
    items: items ?? [],
    parts: parts ?? null,
    loading: all.some((x) => x === undefined),
    failed: all.some((x) => x === null),
    again: () => {
      if (libs === null) libsAgain();
      if (items === null) itemsAgain();
      if (parts === null) partsAgain();
    },
  };
}
