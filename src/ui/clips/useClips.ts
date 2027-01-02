/** The chosen clips for a page: the list, asking for a new one, and bringing a clip to the phone. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { alertSound } from '../../data/alertSounds';
import { clipSound, offered, usesOf, type Clip, type ClipShelf } from '../../domain/clips';
import { clipLikes } from '../../services/clipLikes';
import { clipFile, dropClip, newClips, savedClips } from '../../services/clips';
import { isTheirs } from '../../domain/audioLib';
import type { Settings } from '../../domain/types';
import { useApp } from '../../state/AppState';

const inUse = (c: Clip, s: Settings) => {
  const u = usesOf(c.id, s);
  return u.prayers.length + u.azkar.length > 0;
};

export type ClipsState = 'idle' | 'loading' | 'fresh' | 'offline';

/** `ask`: ask the site for the list at once (the page); without it only what is on the phone is shown (an alarm's sheet). */
export function useClips(ask: boolean) {
  const { settings, updateSettings } = useApp();
  const [shelf, setShelf] = useState<ClipShelf | null>(null);
  const [state, setState] = useState<ClipsState>(ask ? 'loading' : 'idle');
  /** The clip on its way to the phone, how much of it has come, and the last one that could not come. */
  const [getting, setGetting] = useState<string | null>(null);
  const [got, setGot] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);
  const here = useRef(true);
  const now = useRef(settings);
  useEffect(() => {
    now.current = settings;
  }, [settings]);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    setState('loading');
    try {
      const fresh = await newClips();
      if (!here.current) return;
      setShelf(fresh);
      clipLikes.listed();
      setState('fresh');
      // One the owner took away leaves the phone too, unless an alarm uses it.
      const gone = (s: Settings) => (fresh.clips.length ? s.clips.filter((k) => !isTheirs(k.id) && !fresh.clips.some((c) => c.id === k.id) && !inUse(k, s)) : []);
      gone(now.current).forEach(dropClip);
      updateSettings((s) => (gone(s).length ? { ...s, clips: s.clips.filter((k) => !gone(s).includes(k)) } : s));
    } catch {
      if (here.current) setState('offline');
    }
  }, [updateSettings]);
  useEffect(() => {
    void savedClips().then((saved) => {
      if (!here.current) return;
      setShelf(saved);
      if (ask) void refresh();
    });
  }, [ask, refresh]);

  /** Its sound, on the phone; null when it could not come, or the page was left meanwhile. */
  const get = useCallback(
    async (c: Clip) => {
      if (alertSound(c.id)) return clipSound(c.id, []);
      setFailed(null);
      setGetting(c.id);
      setGot(0);
      try {
        const kept = { id: c.id, name: c.name, about: c.about, secs: c.secs, type: c.type, uri: await clipFile(c, (part) => void (here.current && setGot(Math.floor(part * 100)))) };
        // Kept even when the page was left meanwhile: it is on the phone.
        updateSettings((s) => (s.clips.some((k) => k.id === kept.id && k.uri === kept.uri) ? s : { ...s, clips: [...s.clips.filter((k) => k.id !== kept.id), kept] }));
        return here.current ? { kind: 'uri' as const, source: kept.uri } : null;
      } catch {
        if (here.current) setFailed(c.id);
        return null;
      } finally {
        if (here.current) setGetting((g) => (g === c.id ? null : g));
      }
    },
    [updateSettings],
  );
  /** Takes a clip off the phone; it stays in the list. */
  const drop = useCallback(
    (c: Clip) => {
      dropClip(c);
      updateSettings((s) => ({ ...s, clips: s.clips.filter((k) => k.id !== c.id) }));
    },
    [updateSettings],
  );
  return { clips: offered(shelf?.clips ?? null, settings), groups: shelf?.groups ?? [], hearts: shelf?.hearts ?? {}, state, refresh, get, drop, getting, got, failed };
}
