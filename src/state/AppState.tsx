/**
 * App state: settings + progress, a ticking clock, and side effects
 * (persistence, notification re-planning, widget refresh).
 * Services are injectable so screens can be tested without native modules.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AppState as RNAppState } from 'react-native';
import { AZKAR } from '../data/azkar';
import { userAzkar } from '../domain/azkarCounts';
import { allAzkar } from '../domain/own';
import { EMPTY_PROGRESS, createProgressReducer, summarize, type SessionSummary } from '../domain/progress';
import { sessionEnd } from '../domain/notificationPlan';
import { testNudges } from '../services/notifications';
import { wirdDay } from '../domain/wird';
import { noQuran, type QuranText } from '../services/quranText';
import { computeDayTimes } from '../domain/prayerTimes';
import { bucketForTap, recentKeys } from '../domain/sessions';
import { DEFAULT_SETTINGS } from '../domain/settings';
import { buildSnapshot, type Snapshot } from '../domain/snapshot';
import { needsReplan } from '../domain/settingsImpact';
import type { Appearance, Lang, ProgressState, Settings, SessionKey, SessionKind } from '../domain/types';
import * as storage from '../services/storage';
import { recordsFromProgress, dayKey, type SessionRecord } from '../domain/stats';
import { memoryStatsStore, type StatsStore } from '../services/statsDb';

export interface AppServices {
  loadProgress: () => Promise<ProgressState>;
  saveProgress: (s: ProgressState) => Promise<void>;
  loadSettings: () => Promise<Settings>;
  saveSettings: (s: Settings) => Promise<void>;
  reschedule: (s: Settings, now: Date) => Promise<unknown>;
  /** The azkar were opened: stop the vibrating reminder for every session ending by `until` (epoch ms). */
  dismissNudges: (until: number) => void;
  updateWidgets: (snapshot: Snapshot) => Promise<void>;
  /** Statistics database (SQLite in the app, in-memory in tests). */
  stats: StatsStore;
  /** The bundled Quran text and التفسير الميسر (SQLite in the app, a few pages in tests). */
  quran: QuranText;
}

const noop = async () => undefined;

export const defaultServices: AppServices = {
  loadProgress: storage.loadProgress,
  saveProgress: storage.saveProgress,
  loadSettings: storage.loadSettings,
  saveSettings: storage.saveSettings,
  reschedule: noop,
  dismissNudges: () => undefined,
  updateWidgets: noop,
  stats: memoryStatsStore(),
  quran: noQuran,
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
  /** Records a missed dhikr of a past session as made up, then refreshes the stats. */
  makeUp: (day: string, kind: SessionKind, index: number) => Promise<void>;
  undo: (kind: SessionKind, index: number) => void;
  reset: (kind: SessionKind) => void;
  /** One dhikr's count of this session back to zero. */
  resetOne: (kind: SessionKind, index: number) => void;
  /** Today's morning and evening azkar both start over (the stats keep what was done: they never go down). */
  resetDay: () => void;
  /** Call while a list of azkar is on screen: silences its vibrating reminder. */
  openedAzkar: (kind: SessionKind) => void;
  updateSettings: (change: (s: Settings) => Settings) => void;
  /** The wird day now: before Fajr, with the wird day starting at Fajr, it is still yesterday. */
  wirdDayNow: () => string;
  quran: QuranText;
  stats: StatsStore;
  /** Bumps whenever stats were written, so the stats screen can reload. */
  statsVersion: number;
  /** Extra tahlil said today after finishing. */
  extraToday: number;
  addExtra: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

/** The language and the colours, apart from the rest: what only draws with them (useUi) is not drawn again at every count, minute or page read. */
export interface Look {
  readonly language: Lang;
  readonly themeId: string;
  readonly appearance: Appearance;
}
const LookContext = createContext<Look | null>(null);
const useLookOf = ({ language, themeId, appearance }: Look): Look => useMemo(() => ({ language, themeId, appearance }), [language, themeId, appearance]);

const progressReducer = createProgressReducer(AZKAR);

export interface AppProviderProps {
  children: React.ReactNode;
  services?: Partial<AppServices>;
  /** Clock source; tests pass a fixed time. */
  clock?: () => Date;
  /** How often the clock re-renders the UI (ms). Aligned to the minute when it is a whole minute. */
  tickMs?: number;
  /**
   * How long after the last change the home-screen widgets are redrawn (ms). Drawing the eight
   * widgets (looks, arc, weather) takes the JS thread for a while; done on the tap that finishes a
   * dhikr it froze the slide to the next one (Mohamed, 21 Dec). Tests pass 0.
   */
  widgetDelayMs?: number;
  /** How long after the last count the day's session rows are written to the statistics (ms). */
  statsDelayMs?: number;
}

/** After the 350 ms pause and the slide to the next dhikr, with room for a few more taps. */
export const WIDGET_DELAY_MS = 2000;
export const STATS_DELAY_MS = 1500;

export function AppProvider({ children, services, clock = () => new Date(), tickMs = 60000, widgetDelayMs = WIDGET_DELAY_MS, statsDelayMs = STATS_DELAY_MS }: AppProviderProps) {
  const svc = useMemo(() => ({ ...defaultServices, ...services }), [services]);
  const clockRef = useRef(clock);
  clockRef.current = clock;
  // One stable function for the whole app: readers never restart on re-renders.
  const readClock = useCallback(() => clockRef.current(), []);

  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => clock());
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [progress, dispatch] = useReducer(progressReducer, EMPTY_PROGRESS);
  const [statsVersion, setStatsVersion] = useState(0);
  const [extraToday, setExtraToday] = useState(0);
  const records = useRef<SessionRecord[]>([]);
  const azkarRef = useRef(userAzkar(settings));
  azkarRef.current = userAzkar(settings);

  // Hydrate once.
  useEffect(() => {
    let alive = true;
    (async () => {
      const [s, p] = await Promise.all([svc.loadSettings(), svc.loadProgress()]);
      if (!alive) return;
      setSettings(s);
      dispatch({ type: 'hydrate', state: p });
      dispatch({ type: 'prune', keep: recentKeys(clockRef.current()) });
      const today = dayKey(clockRef.current());
      const saved = await svc.stats.load(today, today).catch(() => null);
      if (!alive) return;
      if (saved) setExtraToday(saved.extras[today] ?? 0);
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [svc]);

  // Clock tick: once a minute, on the minute, and only while the app is in the
  // foreground (no wake-ups in the background; the OS alarms handle the adhan).
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | null = null;
    let interval: ReturnType<typeof setInterval> | null = null;
    const stop = () => {
      if (timeout) clearTimeout(timeout);
      if (interval) clearInterval(interval);
      timeout = interval = null;
    };
    const start = () => {
      stop();
      const t = clockRef.current();
      setNow(t);
      const toBoundary = tickMs % 60000 === 0 ? 60000 - (t.getSeconds() * 1000 + t.getMilliseconds()) : tickMs;
      timeout = setTimeout(() => {
        setNow(clockRef.current());
        interval = setInterval(() => setNow(clockRef.current()), tickMs);
      }, toBoundary);
    };
    start();
    const sub = RNAppState.addEventListener?.('change', (state) => (state === 'active' ? start() : stop()));
    return () => {
      stop();
      sub?.remove();
    };
  }, [tickMs]);

  /** Moves only when a change touches the alerts or the widgets (domain/settingsImpact), not at each page he reads. */
  const plan = useRef({ settings, rev: 0 });
  if (plan.current.settings !== settings) plan.current = { settings, rev: plan.current.rev + (needsReplan(plan.current.settings, settings) ? 1 : 0) };
  const planRev = plan.current.rev;
  const today = dayKey(now);

  const snapshot = useMemo(() => buildSnapshot(now, settings, progress), [now, settings, progress]);

  // Persist progress + refresh widgets.
  useEffect(() => {
    if (!ready) return;
    svc.saveProgress(progress).catch(() => undefined);
  }, [ready, progress, svc]);

  // Statistics: derive session rows from progress and write them (batched).
  useEffect(() => {
    if (!ready) return undefined;
    const id = setTimeout(() => {
      const next = recordsFromProgress(progress, clockRef.current().getTime(), records.current, azkarRef.current);
      const changed = next.filter((r) => {
        const p = records.current.find((x) => x.day === r.day && x.kind === r.kind);
        return !p || p.done !== r.done || p.taps !== r.taps || p.completedAt !== r.completedAt;
      });
      records.current = next;
      if (changed.length) {
        svc.stats.saveSessions(changed).then(() => setStatsVersion((v) => v + 1)).catch(() => undefined);
      }
    }, statsDelayMs);
    return () => clearTimeout(id);
  }, [ready, progress, svc, statsDelayMs]);

  // The widgets: once things settle, never on the tap itself (a finished dhikr's slide stays smooth).
  const latestSnapshot = useRef(snapshot);
  latestSnapshot.current = snapshot;
  useEffect(() => {
    if (!ready) return undefined;
    const id = setTimeout(() => {
      svc.updateWidgets(latestSnapshot.current).catch(() => undefined);
    }, widgetDelayMs);
    return () => clearTimeout(id);
  }, [ready, snapshot.summary.doneCount, snapshot.session.key, snapshot.next.atMs, snapshot.dates.gregorian, planRev, svc, widgetDelayMs]); // eslint-disable-line react-hooks/exhaustive-deps

  // Persist settings, at every change.
  useEffect(() => {
    if (!ready) return;
    svc.saveSettings(settings).catch(() => undefined);
  }, [ready, settings, svc]);

  // Re-plan the notifications: when a change touches them, and each new day (the sunnah's reminders hold one day).
  useEffect(() => {
    if (!ready) return;
    Promise.resolve(svc.reschedule(plan.current.settings, clockRef.current())).catch(() => undefined);
  }, [ready, planRev, today, svc]);

  const bucketFor = useCallback(
    (kind: SessionKind) => {
      const t = clockRef.current();
      return bucketForTap(kind, t, computeDayTimes(t, settings.location, settings.offsets, settings.method, settings.asr));
    },
    [settings],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      now,
      clock: readClock,
      settings,
      snapshot,
      bucketFor,
      summaryFor: (kind) => summarize(progress, bucketFor(kind), allAzkar(settings, kind)),
      tap: (kind, index) => {
        dispatch({ type: 'tap', key: bucketFor(kind), index, max: allAzkar(settings, kind)[index]?.repeat });
        setNow(clockRef.current());
      },
      makeUp: (day, kind, index) =>
        svc.stats.saveMakeup({ day, kind, index }).then(() => setStatsVersion((v) => v + 1)).catch(() => undefined),
      undo: (kind, index) => dispatch({ type: 'undo', key: bucketFor(kind), index }),
      reset: (kind) => dispatch({ type: 'reset', key: bucketFor(kind) }),
      resetOne: (kind, index) => dispatch({ type: 'resetOne', key: bucketFor(kind), index }),
      resetDay: () => {
        dispatch({ type: 'reset', key: bucketFor('m') });
        dispatch({ type: 'reset', key: bucketFor('e') });
      },
      openedAzkar: (kind) => {
        svc.dismissNudges(sessionEnd(kind, clockRef.current(), settings).getTime());
        // A vibration started from «أدوات التجربة» ends with any azkar list opened.
        for (const n of testNudges.values()) svc.dismissNudges(n.until);
        testNudges.clear();
      },
      updateSettings: (change) => setSettings((s) => change(s)),
      wirdDayNow: () => {
        const t = clockRef.current();
        return wirdDay(t, settings.wird.dayStart, computeDayTimes(t, settings.location, settings.offsets, settings.method, settings.asr).fajr);
      },
      quran: svc.quran,
      stats: svc.stats,
      statsVersion,
      extraToday,
      addExtra: () => {
        setExtraToday((n) => n + 1);
        svc.stats.addExtra(dayKey(clockRef.current()), 1).then(() => setStatsVersion((v) => v + 1)).catch(() => undefined);
      },
    }),
    [ready, now, settings, snapshot, bucketFor, progress, svc, statsVersion, extraToday],
  );

  const look = useLookOf(settings);
  // Children mount only after hydration, so nobody taps into an empty, unsaved state.
  return (
    <AppContext.Provider value={value}>
      <LookContext.Provider value={look}>{ready ? children : null}</LookContext.Provider>
    </AppContext.Provider>
  );
}

/** How long the state must be quiet before a hidden page takes it in, and the time between one hidden page and the next: a change of language draws each of them whole. */
export const HOLD_MS = 800;
export const HOLD_STEP_MS = 300;

/**
 * The state for a page kept but not shown (shell/KeptTabs): live while `active`; hidden, the last one
 * it saw, brought up to date once nothing has changed for a moment. A shown page never waits.
 */
export function HeldApp({ active, turn = 0, children }: { active: boolean; turn?: number; children: React.ReactNode }) {
  const live = useContext(AppContext);
  const [held, setHeld] = useState(live);
  useEffect(() => {
    if (active) {
      setHeld(live);
      return undefined;
    }
    const id = setTimeout(() => setHeld(live), HOLD_MS + turn * HOLD_STEP_MS);
    return () => clearTimeout(id);
  }, [active, live, turn]);
  const value = active ? live : held;
  const look = useLookOf(value?.settings ?? DEFAULT_SETTINGS);
  return (
    <AppContext.Provider value={value}>
      <LookContext.Provider value={look}>{children}</LookContext.Provider>
    </AppContext.Provider>
  );
}

export function useLook(): Look {
  const look = useContext(LookContext);
  if (!look) throw new Error('useLook must be used inside <AppProvider>');
  return look;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}
