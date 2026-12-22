/**
 * What the academies' pages share while they come and go: the server, who is signed in, the login
 * under way and the request being filled. One for the app (each page is its own route, so nothing
 * of this can live inside a page).
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ACADEMY_URL, EMPTY_FORM, type Academy, type AcademyRole, type JoinForm, type Me, type OwnStudent, type StaffPlace } from '../../domain/academy';
import { AcademyError, httpAcademyApi, loadAcademySession, saveAcademySession, type AcademyApi, type AcademySession, type LoginStart } from '../../services/academyApi';
import { demoAcademyApi } from '../../services/academyDemo';

export interface AcademyState {
  readonly api: AcademyApi;
  /** The kept session was read. */
  readonly ready: boolean;
  readonly session: AcademySession | null;
  readonly me: Me | null;
  readonly academy: Academy | null;
  readonly role: AcademyRole;
  readonly country: string;
  readonly phone: string;
  readonly login: LoginStart | null;
  readonly form: JoinForm;
  /** The teacher's tab left open, so back from a request returns to the requests. */
  readonly tab: string;
}

const fresh = (api: AcademyApi): AcademyState => ({ api, ready: false, session: null, me: null, academy: null, role: 'student', country: 'EG', phone: '', login: null, form: EMPTY_FORM, tab: 'look' });
let state = fresh(ACADEMY_URL ? httpAcademyApi(ACADEMY_URL) : demoAcademyApi());
const listeners = new Set<() => void>();
const set = (change: Partial<AcademyState>) => {
  state = { ...state, ...change };
  listeners.forEach((f) => f());
};

export const academy = {
  get: () => state,
  set,
  subscribe: (f: () => void) => {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
  /** Tests and the gallery start over with their own server. */
  use: (api: AcademyApi, more: Partial<AcademyState> = {}) => set({ ...fresh(api), ...more }),
  /** Reads the kept session, then who it is. The made-up academy starts signed out each time. */
  open: async () => {
    if (state.ready) return;
    const session = state.api.demo ? null : await loadAcademySession();
    state.api.setToken(session?.token ?? null);
    set({ ready: true, session, role: session?.role ?? state.role });
    if (session) await academy.refresh();
  },
  refresh: async () => {
    try {
      set({ me: await state.api.get<Me>('me') });
    } catch (e) {
      if (e instanceof AcademyError && e.word === 'sign_in') await academy.leave();
      else throw e;
    }
  },
  enter: async (token: string, me: Me) => {
    const session: AcademySession = { token, role: state.role, academyId: state.academy?.id ?? '' };
    state.api.setToken(token);
    set({ session, me, login: null });
    if (!state.api.demo) await saveAcademySession(session).catch(() => undefined);
  },
  /** Another brother, or another way in (a teacher whose son is a student). */
  change: async (change: Partial<AcademySession>) => {
    if (!state.session) return;
    const session = { ...state.session, ...change };
    set({ session, role: session.role });
    if (!state.api.demo) await saveAcademySession(session).catch(() => undefined);
  },
  leave: async () => {
    state.api.setToken(null);
    set({ session: null, me: null, login: null, form: EMPTY_FORM, tab: 'look' });
    await saveAcademySession(null).catch(() => undefined);
  },
};

export const useAcademy = () => useSyncExternalStore(academy.subscribe, academy.get, academy.get);

/** The student whose page is open: the one chosen, else the first accepted, else the first. */
export function currentStudent(s: AcademyState): OwnStudent | null {
  const here = s.me?.students.filter((x) => x.academyId === s.session?.academyId) ?? [];
  return here.find((x) => x.id === s.session?.student) ?? here.find((x) => x.state === 'accepted') ?? here.at(-1) ?? null;
}
export function currentStaff(s: AcademyState): StaffPlace | null {
  const role = s.session?.role;
  return s.me?.staff.find((x) => x.role === role && x.academyId === s.session?.academyId) ?? null;
}

export const wordOf = (e: unknown) => (e instanceof AcademyError ? e.word : 'server');

/** The last answer to each question, so a page opened again shows at once and then freshens. */
const kept = new WeakMap<AcademyApi, Map<string, unknown>>();
const shelf = (api: AcademyApi) => {
  if (!kept.has(api)) kept.set(api, new Map());
  return kept.get(api)!;
};

export function useAsk<T>(path: string | null, query: Record<string, string> = {}): { data: T | null; error: string | null; reload: () => Promise<void> } {
  const { api, session } = useAcademy();
  const key = path === null ? '' : `${session?.token ?? ''} ${path}?${new URLSearchParams(query).toString()}`;
  const [, tick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef({ key, query });
  latest.current = { key, query };
  const reload = useCallback(async () => {
    if (path === null) return;
    const at = latest.current;
    try {
      const data = await api.get<T>(path, at.query);
      shelf(api).set(at.key, data);
      if (latest.current.key === at.key) setError(null);
    } catch (e) {
      const word = wordOf(e);
      if (word === 'sign_in') void academy.leave();
      if (latest.current.key === at.key) setError(word);
    }
    tick((n) => n + 1);
  }, [api, path]);
  useEffect(() => {
    setError(null);
    void reload();
  }, [reload, key]);
  return { data: (path === null ? null : ((shelf(api).get(key) as T | undefined) ?? null)), error, reload };
}

/** A button's work: one at a time, its error kept to show under it. */
export function useWork(): { busy: boolean; error: string | null; run: (work: () => Promise<void>) => Promise<void>; clear: () => void } {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const going = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const run = useCallback(async (work: () => Promise<void>) => {
    if (going.current) return;
    going.current = true;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      const word = wordOf(e);
      if (word === 'sign_in') void academy.leave();
      if (alive.current) setError(word);
    } finally {
      going.current = false;
      if (alive.current) setBusy(false);
    }
  }, []);
  return { busy, error, run, clear: () => setError(null) };
}
