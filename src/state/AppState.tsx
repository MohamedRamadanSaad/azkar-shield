/**
 * App state: settings + progress, a ticking clock, and side effects
 * (persistence, notification re-planning, widget refresh).
 * Services are injectable so screens can be tested without native modules.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AZKAR } from '../data/azkar';
import { EMPTY_PROGRESS, createProgressReducer, summarize, type SessionSummary } from '../domain/progress';
import { computeDayTimes } from '../domain/prayerTimes';
import { bucketForTap, recentKeys } from '../domain/sessions';
import { DEFAULT_SETTINGS } from '../domain/settings';
import { buildSnapshot, type Snapshot } from '../domain/snapshot';
import type { ProgressState, Settings, SessionKey, SessionKind } from '../domain/types';
import * as storage from '../services/storage';

export interface AppServices {
  loadProgress: () => Promise<ProgressState>;
  saveProgress: (s: ProgressState) => Promise<void>;
  loadSettings: () => Promise<Settings>;
  saveSettings: (s: Settings) => Promise<void>;
  reschedule: (s: Settings, now: Date) => Promise<unknown>;
  updateWidgets: (snapshot: Snapshot) => Promise<void>;
}

const noop = async () => undefined;

export const defaultServices: AppServices = {
  loadProgress: storage.loadProgress,
  saveProgress: storage.saveProgress,
  loadSettings: storage.loadSettings,
  saveSettings: storage.saveSettings,
  reschedule: noop,
  updateWidgets: noop,
};

interface AppContextValue {
  ready: boolean;
  now: Date;
  /** Reads the clock directly (for the 1 s countdown, without re-rendering the whole app). */
  clock: () => Date;
  settings: Settings;
  snapshot: Snapshot;
  /** Bucket that taps on `kind` go to right now. */
  bucketFor: (kind: SessionKind) => SessionKey;
  summaryFor: (kind: SessionKind) => SessionSummary;
  tap: (kind: SessionKind, index: number) => void;
  undo: (kind: SessionKind, index: number) => void;
  reset: (kind: SessionKind) => void;
  updateSettings: (change: (s: Settings) => Settings) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const progressReducer = createProgressReducer(AZKAR);

export interface AppProviderProps {
  children: React.ReactNode;
  services?: Partial<AppServices>;
  /** Clock source; tests pass a fixed time. */
  clock?: () => Date;
  /** How often the clock re-renders the UI (ms). */
  tickMs?: number;
}

export function AppProvider({ children, services, clock = () => new Date(), tickMs = 30000 }: AppProviderProps) {
  const svc = useMemo(() => ({ ...defaultServices, ...services }), [services]);
  const clockRef = useRef(clock);
  clockRef.current = clock;

  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => clock());
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [progress, dispatch] = useReducer(progressReducer, EMPTY_PROGRESS);

  // Hydrate once.
  useEffect(() => {
    let alive = true;
    (async () => {
      const [s, p] = await Promise.all([svc.loadSettings(), svc.loadProgress()]);
      if (!alive) return;
      setSettings(s);
      dispatch({ type: 'hydrate', state: p });
      dispatch({ type: 'prune', keep: recentKeys(clockRef.current()) });
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [svc]);

  // Clock tick.
  useEffect(() => {
    const id = setInterval(() => setNow(clockRef.current()), tickMs);
    return () => clearInterval(id);
  }, [tickMs]);

  const snapshot = useMemo(() => buildSnapshot(now, settings, progress), [now, settings, progress]);

  // Persist progress + refresh widgets.
  useEffect(() => {
    if (!ready) return;
    svc.saveProgress(progress).catch(() => undefined);
  }, [ready, progress, svc]);

  useEffect(() => {
    if (!ready) return;
    svc.updateWidgets(snapshot).catch(() => undefined);
  }, [ready, snapshot.summary.doneCount, snapshot.session.key, snapshot.next.atMs, snapshot.dates.gregorian, settings, svc]); // eslint-disable-line react-hooks/exhaustive-deps

  // Persist settings + re-plan notifications.
  useEffect(() => {
    if (!ready) return;
    svc.saveSettings(settings).catch(() => undefined);
    Promise.resolve(svc.reschedule(settings, clockRef.current())).catch(() => undefined);
  }, [ready, settings, svc]);

  const bucketFor = useCallback(
    (kind: SessionKind) => {
      const t = clockRef.current();
      return bucketForTap(kind, t, computeDayTimes(t, settings.location, settings.offsets, settings.method));
    },
    [settings],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      now,
      clock: () => clockRef.current(),
      settings,
      snapshot,
      bucketFor,
      summaryFor: (kind) => summarize(progress, bucketFor(kind), AZKAR),
      tap: (kind, index) => {
        dispatch({ type: 'tap', key: bucketFor(kind), index });
        setNow(clockRef.current());
      },
      undo: (kind, index) => dispatch({ type: 'undo', key: bucketFor(kind), index }),
      reset: (kind) => dispatch({ type: 'reset', key: bucketFor(kind) }),
      updateSettings: (change) => setSettings((s) => change(s)),
    }),
    [ready, now, settings, snapshot, bucketFor, progress],
  );

  // Children mount only after hydration, so nobody taps into an empty, unsaved state.
  return <AppContext.Provider value={value}>{ready ? children : null}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}
