/**
 * «تصدير التشخيص» (test builds only; Mohamed, 20 Dec: lines under words not reached yet, no stop on a
 * wrong word). During a tasmee the engine's events are kept with their time in ms from the start, beside
 * what the app decided from them: words marked read, the page held (and why: a word not heard or a
 * different word), notes shown, kept back while ahead of the reader, or taken away, and each switch of the
 * passage the engine is told. Kept beside the recording; exported with it as one zip.
 *
 * Nothing is kept in a store build: `begin` is called only when the build is a test build.
 */
import * as Application from 'expo-application';
import { Platform } from 'react-native';
import type { LiveState, Note, WordAt } from '../domain/tasmee';

type Entry = [ms: number, kind: string, data: unknown];

let log: { start: number; meta: Record<string, unknown>; entries: Entry[] } | null = null;

/** Enough for about an hour of events; beyond that only the count goes on. */
const MAX_ENTRIES = 40000;
let dropped = 0;

const phone = () => {
  const k = (Platform.constants ?? {}) as Record<string, unknown>;
  return { os: Platform.OS, version: Platform.Version, brand: k.Brand ?? null, manufacturer: k.Manufacturer ?? null, model: k.Model ?? null };
};

export function beginDiag(meta: Record<string, unknown>): void {
  dropped = 0;
  log = {
    start: Date.now(),
    meta: { ...meta, app: Application.nativeApplicationVersion ?? null, build: Application.nativeBuildVersion ?? null, phone: phone(), startedAt: new Date().toISOString() },
    entries: [],
  };
}

export const diagOn = () => log !== null;

export function logDiag(kind: string, data: unknown): void {
  if (!log) return;
  if (log.entries.length >= MAX_ENTRIES) {
    dropped += 1;
    return;
  }
  log.entries.push([Date.now() - log.start, kind, data]);
}

/** The log as JSON, with what is added at the end; the log is then closed. Null when none was kept. */
export function endDiag(extra: Record<string, unknown>): string | null {
  if (!log) return null;
  const out = JSON.stringify({ ...log.meta, ...extra, dropped, entries: log.entries });
  log = null;
  return out;
}

const key = (at: WordAt) => `${at.g}:${at.w}`;
const noteOf = (n: Note) => ({ id: n.id, at: key(n.at), kind: n.kind, ...(n.pron ? { pron: n.pron } : {}) });

/** What changed on the page between two states (null when nothing did). */
export function liveDiff(a: LiveState, b: LiveState): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  if (a.read !== b.read) {
    const added = [...b.read].filter((k) => !a.read.has(k));
    const gone = [...a.read].filter((k) => !b.read.has(k));
    if (added.length) out.read = added;
    if (gone.length) out.unread = gone;
  }
  if ((a.hold?.id ?? null) !== (b.hold?.id ?? null)) out.hold = b.hold ? { id: b.hold.id, at: key(b.hold.at), kind: b.hold.kind ?? null } : null;
  const notes = (x: ReadonlyMap<string, Note>, y: ReadonlyMap<string, Note>) => [...y.values()].filter((n) => !x.has(n.id)).map(noteOf);
  const gone = (x: ReadonlyMap<string, Note>, y: ReadonlyMap<string, Note>) => [...x.keys()].filter((id) => !y.has(id));
  if (a.notes !== b.notes) {
    const add = notes(a.notes, b.notes);
    const del = gone(a.notes, b.notes);
    if (add.length) out.noted = add;
    if (del.length) out.unnoted = del;
  }
  const da = a.deferred ?? new Map<string, Note>();
  const db = b.deferred ?? new Map<string, Note>();
  if (da !== db) {
    const add = notes(da, db);
    const del = gone(da, db);
    if (add.length) out.keptBack = add;
    if (del.length) out.released = del;
  }
  const fa = a.furthest ? key(a.furthest) : null;
  const fb = b.furthest ? key(b.furthest) : null;
  if (fa !== fb) out.furthest = fb;
  if (a.tracking !== b.tracking) out.tracking = b.tracking;
  return Object.keys(out).length ? out : null;
}
