/**
 * What the academies' pages share while they come and go: the server, who is signed in, the login
 * under way and the request being filled. One for the app (each page is its own route, so nothing
 * of this can live inside a page).
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ACADEMY_URL, EMPTY_FORM, type Academy, type AcademyRole, type JoinForm, type Me, type OwnStudent, type StaffPlace } from '../../domain/academy';
import type { ApplyForm, Invite } from '../../domain/academyManage';
import { AcademyError, httpAcademyApi, loadAcademyEntry, loadAcademySession, saveAcademyEntry, saveAcademySession, type AcademyApi, type AcademySession, type LoginStart } from '../../services/academyApi';
import { academyCups } from '../../services/academyAlerts';
import { demoAcademyApi } from '../../services/academyDemo';

export interface AcademyState {
  readonly api: AcademyApi;
  /** The kept session was read. */
  readonly ready: boolean;
  readonly session: AcademySession | null;
  readonly me: Me | null;
  readonly academy: Academy | null;
  readonly role: AcademyRole;
  /** He is in, and chooses again who he is, or in which academy, with no new code from WhatsApp. */
  readonly choosing: false | 'role' | 'academy';
  /** «إنشاء حساب», not «تسجيل الدخول»: after his number is proved the request form opens. */
  readonly signUp: boolean;
  readonly country: string;
  readonly phone: string;
  readonly login: LoginStart | null;
  /** When that code was made (ms): it lives CODE_SECS. */
  readonly loginAt: number;
  /** WhatsApp was opened with this code: we ask whether it arrived. */
  readonly sending: boolean;
  /** «تذكّرني»: the key and the number stay on this phone after the app is closed. */
  readonly remember: boolean;
  /** He ticked the terms on the way in; the server is told once he is in. */
  readonly agreed: boolean;
  /** Looking round the made-up academy (`tour`). */
  readonly touring: boolean;
  readonly form: JoinForm;
  /** The «+» request being filled, and its step. */
  readonly apply: ApplyForm | null;
  readonly applyStep: number;
  /** The invitation he came with, until his request is sent. */
  readonly invite: Invite | null;
  /** The teacher's tab left open, so back from a request returns to the requests. */
  readonly tab: string;
}

const fresh = (api: AcademyApi): AcademyState => ({ api, ready: false, session: null, me: null, academy: null, role: 'student', choosing: false, signUp: false, country: 'EG', phone: '', login: null, loginAt: 0, sending: false, remember: true, agreed: false, touring: false, form: EMPTY_FORM, apply: null, applyStep: 0, invite: null, tab: 'look' });
const home = () => (ACADEMY_URL ? httpAcademyApi(ACADEMY_URL) : demoAcademyApi());
let state = fresh(home());
const listeners = new Set<() => void>();
/** The code outlives the app being closed behind WhatsApp, until its own time ends. */
const keepEntry = async (login?: LoginStart) => {
  if (state.api.demo) return;
  const { role, country, phone, academy: chosen, signUp, apply, invite } = state;
  const code = login ? { login, until: state.loginAt + login.secs * 1000 } : {};
  await saveAcademyEntry(login || state.remember ? { role, country, phone, academy: chosen, ...(login && signUp ? { fresh: true } : {}), ...(login && apply ? { apply } : {}), ...(login && invite ? { invite } : {}), ...code } : null).catch(() => undefined);
};
const set = (change: Partial<AcademyState>) => {
  state = { ...state, ...change };
  listeners.forEach((f) => f());
};

export const academy = {
  get: () => state,
  /** A code goes in by `code`, never here: without its time it is over the moment it is shown (Mohamed, 26 Dec). */
  set: set as (change: Partial<Omit<AcademyState, 'login'>>) => void,
  subscribe: (f: () => void) => {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
  /** Tests and the gallery start over with their own server. */
  use: (api: AcademyApi, more: Partial<AcademyState> = {}) => set({ ...fresh(api), ...more }),
  /** Reads the kept session, then who it is. The made-up academy starts signed out each time. */
  open: async () => {
    if (state.ready) return;
    const { api } = state;
    const [session, entry] = api.demo ? [null, null] : await Promise.all([loadAcademySession(), loadAcademyEntry()]);
    // Asked twice at once (the shell and the page): the first answer stands.
    if (state.ready || state.api !== api) return;
    api.setToken(session?.token ?? null);
    const login = !session && entry?.login && (entry.until ?? 0) > Date.now() ? entry.login : null;
    set({ ready: true, session, ...(entry ? { country: entry.country, phone: entry.phone, academy: entry.academy } : {}), role: session?.role ?? entry?.role ?? state.role, signUp: !!login && !!entry?.fresh, apply: (login && entry?.apply) || null, invite: (login && entry?.invite) || null, choosing: session && !session.academyId ? 'academy' : false, login, loginAt: login ? entry!.until! - login.secs * 1000 : 0, sending: !!login });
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
  /** A new code, and its three minutes begin. */
  code: (login: LoginStart) => set({ login, loginAt: Date.now(), sending: false }),
  /** WhatsApp opens with the code. */
  sending: async () => {
    if (!state.login) return;
    set({ sending: true });
    await keepEntry(state.login);
  },
  /** He left the code's page, or it is over: nothing brings it back. */
  stopSending: async () => {
    set({ sending: false });
    await keepEntry();
  },
  enter: async (token: string, me: Me) => {
    const session: AcademySession = { token, role: state.role, academyId: state.academy?.id ?? '' };
    state.api.setToken(token);
    set({ session, me, login: null, sending: false });
    if (!state.api.demo) await saveAcademySession(state.remember ? session : null).catch(() => undefined);
    // Failed, the terms' own page asks him again.
    if (me.terms === false && state.agreed && (await state.api.send('POST', 'me/terms').then(() => true, () => false))) set({ me: { ...state.me!, terms: true } });
  },
  /**
   * Google Play's reviewers have no WhatsApp of ours to send from: their made-up number opens the made-up academy, in
   * the role they chose, until they go out. Written in Play Console, «App access».
   */
  tour: async () => {
    const { role, academy: chosen } = state;
    const api = demoAcademyApi(undefined, 0, true);
    const { academies } = await api.get<{ academies: Academy[] }>('academies');
    set({ ...fresh(api), ready: true, role, academy: academies[0] ?? chosen, agreed: true, touring: true });
    await academy.enter('demo', await api.get<Me>('me'));
  },
  /** Another brother, or another way in (a teacher whose son is a student). */
  change: async (change: Partial<AcademySession>) => {
    if (!state.session) return;
    const session = { ...state.session, ...change };
    set({ session, role: session.role, choosing: false });
    if (!state.api.demo && state.remember) await saveAcademySession(session).catch(() => undefined);
  },
  /** Out on this phone; `forget` (the account is deleted) drops his number too. */
  leave: async (forget = false) => {
    state.api.setToken(null);
    // Out of the reviewers' academy, back to the real one.
    const real = state.touring ? { api: home(), touring: false, phone: '', academy: null } : {};
    set({ ...real, agreed: false, session: null, me: null, choosing: false, signUp: false, login: null, sending: false, form: EMPTY_FORM, apply: null, applyStep: 0, invite: null, tab: 'look', ...(forget ? { phone: '' } : {}) });
    await Promise.all([saveAcademySession(null), academyCups.clear(), forget ? saveAcademyEntry(null) : undefined]).catch(() => undefined);
  },
};

export const useAcademy = () => useSyncExternalStore(academy.subscribe, academy.get, academy.get);

/** The student whose page is open: the one chosen, else the first accepted, else the first. */
export function currentStudent(s: AcademyState): OwnStudent | null {
  const here = s.me?.students.filter((x) => x.academyId === s.session?.academyId) ?? [];
  return here.find((x) => x.id === s.session?.student) ?? here.find((x) => x.state === 'accepted') ?? here.at(-1) ?? null;
}
/** On a student's page, whose it is; on a staff page, the place it is opened from. */
export const useStudent = (): OwnStudent => currentStudent(useAcademy())!;
export const useStaff = (): StaffPlace => currentStaff(useAcademy())!;
export function currentStaff(s: AcademyState): StaffPlace | null {
  const role = s.session?.role;
  // A supervisor comes in by the manager's door.
  const here = s.me?.staff.filter((x) => x.academyId === s.session?.academyId) ?? [];
  return here.find((x) => x.role === role) ?? (role === 'admin' ? here.find((x) => x.role === 'super') : undefined) ?? null;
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
      // Stopped since he opened it: who he is is asked again, and its page says so.
      if (word === 'removing') void academy.refresh().catch(() => undefined);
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
