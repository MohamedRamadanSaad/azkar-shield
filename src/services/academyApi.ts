/**
 * The academies' server (academies/ in the sabil-elmomneen repository), as the screens see it. `AcademyApi` has two
 * makers: this one over the network, and academyDemo on made-up data for test builds and the tests.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Academy, AcademyRole, Me } from '../domain/academy';
import type { ApplyForm, Invite } from '../domain/academyManage';

export class AcademyError extends Error {
  /** `word`: the server's short reason («bad_phone», «sign_in», …), or «offline». */
  constructor(readonly word: string) {
    super(word);
  }
}

export interface LoginStart {
  readonly id: string;
  readonly secret: string;
  readonly code: string;
  /** Our WhatsApp number, digits only. */
  readonly to: string;
  readonly secs: number;
}
/** His message is taken for three minutes (the server's LOGIN_SECS); `secs` leaves him two more to come back. */
export const CODE_SECS = 180;
export type LoginState = { readonly state: 'waiting' | 'other' | 'hidden' } | ({ readonly state: 'ok'; readonly token: string } & Me);

export interface AcademyApi {
  /** Made-up data: nothing leaves the phone, and WhatsApp is not opened. */
  readonly demo: boolean;
  get<T>(path: string, query?: Record<string, string>): Promise<T>;
  send<T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T>;
  /** A recording of the phone's, put on a submission (`audio`) or its answer (`reply-audio`). */
  putAudio(path: string, file: string, secs: number): Promise<void>;
  /** What the player needs to hear a kept recording; null when there is nothing to hear. */
  audio(path: string): { readonly uri: string; readonly headers?: Record<string, string> } | null;
  /** Where an academy's mark is (AcademyLook.logo); null when there is no server. */
  logo(logo: string): string | null;
  /** His picture, under its name so a new one is never taken for the old; null when there is no server. */
  photo(id: string, name: string): { readonly uri: string; readonly headers?: Record<string, string> } | null;
  setToken(token: string | null): void;
}

const TIMEOUT = 20_000;
const UPLOAD_TIMEOUT = 120_000;

export function httpAcademyApi(base: string): AcademyApi {
  let token: string | null = null;
  /** What this app can show: 2, a contest's branches and amounts out of a book. The server keeps from an older one what it could not draw. */
  const headers = (): Record<string, string> => ({ 'X-Academy': '2', ...(token ? { Authorization: `Bearer ${token}` } : {}) });
  const ask = async <T>(path: string, init: { method: string; body?: string | Uint8Array; headers?: Record<string, string> }, timeout = TIMEOUT, fetcher: typeof fetch = fetch): Promise<T> => {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), timeout);
    let res: Response;
    let data: unknown;
    try {
      res = await fetcher(`${base}/v1/${path}`, { ...init, body: init.body as BodyInit | undefined, headers: { ...headers(), ...init.headers }, signal: stop.signal });
      data = await res.json();
    } catch {
      throw new AcademyError('offline');
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) throw new AcademyError((data as { error?: string } | null)?.error ?? 'server');
    return data as T;
  };
  return {
    demo: false,
    logo: (logo) => `${base}/v1/logos/${logo}`,
    get: (path, query) => ask(query ? `${path}?${new URLSearchParams(query).toString()}` : path, { method: 'GET' }),
    send: (method, path, body) => ask(path, { method, body: JSON.stringify(body ?? {}), headers: { 'Content-Type': 'application/json' } }),
    putAudio: async (path, file, secs) => {
      // Loaded here: the native module is not in the tests.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { File } = require('expo-file-system') as typeof import('expo-file-system');
      // Expo's fetch sends bytes as they are; React Native's own turns them into text on the way.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { fetch: raw } = require('expo/fetch') as { fetch: typeof fetch };
      const bytes = await new File(file).bytes();
      await ask(`${path}?secs=${Math.max(1, Math.round(secs))}`, { method: 'PUT', body: bytes, headers: { 'Content-Type': 'audio/mp4' } }, UPLOAD_TIMEOUT, raw);
    },
    audio: (path) => ({ uri: `${base}/v1/${path}`, headers: headers() }),
    photo: (id, name) => ({ uri: `${base}/v1/photos/${id}?v=${name}`, headers: headers() }),
    setToken: (t) => {
      token = t;
    },
  };
}

/** What this phone keeps between openings. */
export interface AcademySession {
  readonly token: string;
  readonly role: AcademyRole;
  readonly academyId: string;
  /** The brother whose page is open. */
  readonly student?: string;
}
const KEY = 'academy.session.v1';

export async function loadAcademySession(): Promise<AcademySession | null> {
  try {
    const raw: unknown = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null');
    const s = raw as AcademySession | null;
    return s && typeof s.token === 'string' && ['student', 'teacher', 'admin'].includes(s.role) && typeof s.academyId === 'string' ? s : null;
  } catch {
    return null;
  }
}
export async function saveAcademySession(s: AcademySession | null): Promise<void> {
  if (s) await AsyncStorage.setItem(KEY, JSON.stringify(s));
  else await AsyncStorage.removeItem(KEY);
}

/** What he chose on the way in, so he does not write it again, and the code he is sending now. */
export interface AcademyEntry {
  readonly role: AcademyRole;
  readonly country: string;
  readonly phone: string;
  readonly academy: Academy | null;
  /** The phone may close the app while he is in WhatsApp: the code waits here until `until` (ms). */
  readonly login?: LoginStart;
  readonly until?: number;
  /** He asked for a new account, not to sign in. */
  readonly fresh?: boolean;
  /** Asking with «+» for his academy to join: sent once his number is proved. */
  readonly apply?: ApplyForm;
  /** The circle an invitation brought him to. */
  readonly invite?: Invite;
}
const ENTRY = 'academy.entry.v1';

export async function loadAcademyEntry(): Promise<AcademyEntry | null> {
  try {
    const e = JSON.parse((await AsyncStorage.getItem(ENTRY)) ?? 'null') as AcademyEntry | null;
    return e && ['student', 'teacher', 'admin'].includes(e.role) && typeof e.country === 'string' && typeof e.phone === 'string' ? e : null;
  } catch {
    return null;
  }
}
export async function saveAcademyEntry(e: AcademyEntry | null): Promise<void> {
  if (e) await AsyncStorage.setItem(ENTRY, JSON.stringify(e));
  else await AsyncStorage.removeItem(ENTRY);
}
