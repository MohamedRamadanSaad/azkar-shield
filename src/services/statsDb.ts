/**
 * Small on-device database for statistics (expo-sqlite). Three tables:
 *   sessions(day, kind, done, total, essential_done, taps, completed_at, done_mask, started_at, counts)
 *   extras(day, count)
 *   makeups(day, kind, zikr): missed azkar made up later
 * Writes are batched by the caller; nothing leaves the device.
 */
import type { MadeUp, SessionRecord, StatsData } from '../domain/stats';

export interface StatsStore {
  load(fromDay: string, toDay: string): Promise<StatsData>;
  saveSessions(records: readonly SessionRecord[]): Promise<void>;
  addExtra(day: string, n: number): Promise<void>;
  /** Marks a missed dhikr of a past session as made up. */
  saveMakeup(m: MadeUp): Promise<void>;
}

const SCHEMA = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS sessions (
  day TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('m','e')),
  done INTEGER NOT NULL,
  total INTEGER NOT NULL,
  essential_done INTEGER NOT NULL,
  taps INTEGER NOT NULL,
  completed_at INTEGER,
  done_mask TEXT,
  started_at INTEGER,
  PRIMARY KEY (day, kind)
);
CREATE TABLE IF NOT EXISTS extras (
  day TEXT PRIMARY KEY NOT NULL,
  count INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS makeups (
  day TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('m','e')),
  zikr INTEGER NOT NULL,
  PRIMARY KEY (day, kind, zikr)
);`;

type Row = { day: string; kind: 'm' | 'e'; done: number; total: number; essential_done: number; taps: number; completed_at: number | null; done_mask: string | null; started_at: number | null; counts: string | null };

/** Columns added after the first release, applied to older databases. */
const MIGRATIONS: { column: string; sql: string }[] = [
  { column: 'done_mask', sql: 'ALTER TABLE sessions ADD COLUMN done_mask TEXT' },
  { column: 'started_at', sql: 'ALTER TABLE sessions ADD COLUMN started_at INTEGER' },
  { column: 'counts', sql: 'ALTER TABLE sessions ADD COLUMN counts TEXT' },
];

/** SQLite-backed store. The database opens lazily on first use. */
export function sqliteStatsStore(name = 'muslim-shield.db'): StatsStore {
  let dbPromise: Promise<import('expo-sqlite').SQLiteDatabase> | null = null;
  const db = () => {
    if (!dbPromise) {
      dbPromise = (async () => {
        // Loaded lazily so tests (and the widget task) never touch the native module.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const SQLite = require('expo-sqlite') as typeof import('expo-sqlite');
        const d = await SQLite.openDatabaseAsync(name);
        await d.execAsync(SCHEMA);
        const cols = await d.getAllAsync<{ name: string }>('PRAGMA table_info(sessions)');
        for (const m of MIGRATIONS) if (!cols.some((c) => c.name === m.column)) await d.execAsync(m.sql);
        return d;
      })();
    }
    return dbPromise;
  };
  return {
    async load(fromDay, toDay) {
      const d = await db();
      const rows = await d.getAllAsync<Row>('SELECT * FROM sessions WHERE day BETWEEN ? AND ? ORDER BY day, kind', [fromDay, toDay]);
      const extraRows = await d.getAllAsync<{ day: string; count: number }>('SELECT day, count FROM extras WHERE day BETWEEN ? AND ?', [fromDay, toDay]);
      const madeRows = await d.getAllAsync<{ day: string; kind: 'm' | 'e'; zikr: number }>('SELECT day, kind, zikr FROM makeups WHERE day BETWEEN ? AND ?', [fromDay, toDay]);
      return {
        sessions: rows.map((r) => ({ day: r.day, kind: r.kind, done: r.done, total: r.total, essentialDone: r.essential_done, taps: r.taps, completedAt: r.completed_at, doneMask: r.done_mask ?? undefined, startedAt: r.started_at ?? null, counts: r.counts ?? undefined })),
        extras: Object.fromEntries(extraRows.map((r) => [r.day, r.count])),
        makeups: madeRows.map((r) => ({ day: r.day, kind: r.kind, index: r.zikr })),
      };
    },
    async saveSessions(records) {
      if (records.length === 0) return;
      const d = await db();
      await d.withTransactionAsync(async () => {
        for (const r of records) {
          // A stored day never goes down: keep the most done, the most taps and
          // the first completion time (a reset, a raised count or an import of
          // older data must not erase what was already achieved).
          await d.runAsync(
            `INSERT INTO sessions (day, kind, done, total, essential_done, taps, completed_at, done_mask, started_at, counts)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(day, kind) DO UPDATE SET
               done_mask = CASE WHEN excluded.done >= sessions.done THEN COALESCE(excluded.done_mask, sessions.done_mask) ELSE sessions.done_mask END,
               done = MAX(sessions.done, excluded.done), total = excluded.total,
               essential_done = MAX(sessions.essential_done, excluded.essential_done),
               taps = MAX(sessions.taps, excluded.taps),
               completed_at = COALESCE(sessions.completed_at, excluded.completed_at),
               started_at = COALESCE(sessions.started_at, excluded.started_at),
               counts = CASE WHEN excluded.taps >= sessions.taps THEN COALESCE(excluded.counts, sessions.counts) ELSE sessions.counts END`,
            [r.day, r.kind, r.done, r.total, r.essentialDone, r.taps, r.completedAt, r.doneMask ?? null, r.startedAt ?? null, r.counts ?? null],
          );
        }
      });
    },
    async addExtra(day, n) {
      const d = await db();
      await d.runAsync('INSERT INTO extras (day, count) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET count = extras.count + excluded.count', [day, n]);
    },
    async saveMakeup(m) {
      const d = await db();
      await d.runAsync('INSERT OR IGNORE INTO makeups (day, kind, zikr) VALUES (?, ?, ?)', [m.day, m.kind, m.index]);
    },
  };
}

/** In-memory store with the same rules (tests, and a fallback if SQLite fails). */
export function memoryStatsStore(seed: Partial<StatsData> = {}): StatsStore & { snapshot: () => StatsData } {
  const sessions = new Map<string, SessionRecord>((seed.sessions ?? []).map((s) => [`${s.day}:${s.kind}`, s]));
  const extras: Record<string, number> = { ...(seed.extras ?? {}) };
  const makeups: MadeUp[] = [...(seed.makeups ?? [])];
  const snapshot = (): StatsData => ({ sessions: [...sessions.values()].sort((a, b) => (a.day + a.kind).localeCompare(b.day + b.kind)), extras: { ...extras }, makeups: [...makeups] });
  return {
    snapshot,
    async load(fromDay, toDay) {
      const s = snapshot();
      return {
        sessions: s.sessions.filter((r) => r.day >= fromDay && r.day <= toDay),
        extras: Object.fromEntries(Object.entries(s.extras).filter(([d]) => d >= fromDay && d <= toDay)),
        makeups: (s.makeups ?? []).filter((m) => m.day >= fromDay && m.day <= toDay),
      };
    },
    async saveSessions(records) {
      for (const r of records) {
        const key = `${r.day}:${r.kind}`;
        const prev = sessions.get(key);
        const keepPrev = !!prev && prev.done > r.done;
        sessions.set(key, {
          ...r,
          done: Math.max(prev?.done ?? 0, r.done),
          essentialDone: Math.max(prev?.essentialDone ?? 0, r.essentialDone),
          doneMask: keepPrev ? prev!.doneMask : (r.doneMask ?? prev?.doneMask),
          taps: Math.max(prev?.taps ?? 0, r.taps),
          completedAt: prev?.completedAt ?? r.completedAt,
          startedAt: prev?.startedAt ?? r.startedAt ?? null,
          counts: !prev || r.taps >= prev.taps ? (r.counts ?? prev?.counts) : prev.counts,
        });
      }
    },
    async addExtra(day, n) {
      extras[day] = (extras[day] ?? 0) + n;
    },
    async saveMakeup(m) {
      if (!makeups.some((x) => x.day === m.day && x.kind === m.kind && x.index === m.index)) makeups.push(m);
    },
  };
}
