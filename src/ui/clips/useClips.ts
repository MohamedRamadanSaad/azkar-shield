/** The chosen clips for a page: the list, asking for a new one, and bringing a clip to the phone. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { alertSound } from '../../data/alertSounds';
import { clipSound, offered, type Clip } from '../../domain/clips';
import { clipFile, newClips, savedClips } from '../../services/clips';
import { useApp } from '../../state/AppState';

export type ClipsState = 'idle' | 'loading' | 'fresh' | 'offline';

/** `ask`: ask the site for the list at once (the page); without it only what is on the phone is shown (an alarm's sheet). */
export function useClips(ask: boolean) {
  const { settings, updateSettings } = useApp();
  const [list, setList] = useState<readonly Clip[] | null>(null);
  const [state, setState] = useState<ClipsState>(ask ? 'loading' : 'idle');
  /** The clip on its way to the phone, and the last one that could not come. */
  const [getting, setGetting] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const here = useRef(true);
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
      setList(fresh);
      setState('fresh');
    } catch {
      if (here.current) setState('offline');
    }
  }, []);
  useEffect(() => {
    void savedClips().then((saved) => {
      if (!here.current) return;
      setList(saved);
      if (ask) void refresh();
    });
  }, [ask, refresh]);

  /** Its sound, on the phone; null when it could not come, or the page was left meanwhile. */
  const get = useCallback(
    async (c: Clip) => {
      if (alertSound(c.id)) return clipSound(c.id, []);
      setFailed(null);
      setGetting(c.id);
      try {
        const kept = { id: c.id, name: c.name, about: c.about, secs: c.secs, type: c.type, uri: await clipFile(c) };
        if (!here.current) return null;
        updateSettings((s) => (s.clips.some((k) => k.id === kept.id && k.uri === kept.uri) ? s : { ...s, clips: [...s.clips.filter((k) => k.id !== kept.id), kept] }));
        return { kind: 'uri' as const, source: kept.uri };
      } catch {
        if (here.current) setFailed(c.id);
        return null;
      } finally {
        if (here.current) setGetting(null);
      }
    },
    [updateSettings],
  );
  return { clips: offered(list, settings), state, refresh, get, getting, failed };
}
