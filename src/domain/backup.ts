/**
 * Moving a user's data between two installs on the same phone (the earlier
 * test build had another package name, so Android treats it as another app).
 * The data travels in a deep link: the new app asks the old one with
 * `azkarshieldlegacy://export`, and the old one answers with
 * `muslimshield://import?d=<json>`. Nothing leaves the phone.
 */
import { AZKAR } from '../data/azkar';
import { sanitizeProgress } from './progress';
import { mergeSettings } from './settings';
import type { SessionRecord, StatsData } from './stats';
import type { ProgressState, Settings } from './types';

export const APP_SCHEME = 'muslimshield';
export const LEGACY_SCHEME = 'azkarshieldlegacy';
/** Asks the old install to send its data back. */
export const EXPORT_REQUEST_URL = `${LEGACY_SCHEME}://export`;

export interface Backup {
  readonly app: 'muslim-shield';
  readonly v: 1;
  /** When it was made (epoch ms). */
  readonly at: number;
  readonly settings: Settings;
  readonly progress: ProgressState;
  readonly stats: StatsData;
}

export function makeBackup(settings: Settings, progress: ProgressState, stats: StatsData, at: number): Backup {
  return { app: 'muslim-shield', v: 1, at, settings, progress, stats };
}

export function importUrl(backup: Backup): string {
  return `${APP_SCHEME}://import?d=${encodeURIComponent(JSON.stringify(backup))}`;
}

export const isExportRequest = (url: string | null | undefined): boolean => !!url && url.toLowerCase().startsWith(EXPORT_REQUEST_URL);

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const int = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : null);

function cleanSession(raw: unknown): SessionRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const done = int(r.done);
  const total = int(r.total);
  const essentialDone = int(r.essentialDone);
  const taps = int(r.taps);
  if (typeof r.day !== 'string' || !DAY.test(r.day) || (r.kind !== 'm' && r.kind !== 'e') || done === null || total === null || essentialDone === null || taps === null) return null;
  const completedAt = r.completedAt === null || r.completedAt === undefined ? null : int(r.completedAt);
  const doneMask = typeof r.doneMask === 'string' && /^[01]*$/.test(r.doneMask) ? r.doneMask : undefined;
  return { day: r.day, kind: r.kind, done, total, essentialDone, taps, completedAt, ...(doneMask ? { doneMask } : {}) };
}

/** Reads an import link; anything malformed gives null, and every part is cleaned. */
export function readImportUrl(url: string | null | undefined): Backup | null {
  if (!url || !url.toLowerCase().startsWith(`${APP_SCHEME}://import`)) return null;
  const q = url.indexOf('?');
  if (q < 0) return null;
  // Parsed by hand: React Native's URLSearchParams lacks get() on some versions.
  const pair = url
    .slice(q + 1)
    .split('&')
    .find((p) => p.startsWith('d='));
  if (!pair) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(decodeURIComponent(pair.slice(2)));
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  if (b.app !== 'muslim-shield' || b.v !== 1) return null;
  const stats = (b.stats ?? {}) as Record<string, unknown>;
  const sessions = Array.isArray(stats.sessions) ? stats.sessions.map(cleanSession).filter((s): s is SessionRecord => s !== null) : [];
  const extras: Record<string, number> = {};
  if (stats.extras && typeof stats.extras === 'object') {
    for (const [day, n] of Object.entries(stats.extras as Record<string, unknown>)) {
      const v = int(n);
      if (DAY.test(day) && v !== null && v > 0) extras[day] = v;
    }
  }
  return {
    app: 'muslim-shield',
    v: 1,
    at: int(b.at) ?? 0,
    settings: mergeSettings(b.settings),
    progress: sanitizeProgress(b.progress, AZKAR),
    stats: { sessions, extras },
  };
}

/** Days with any recorded session, for the confirmation message. */
export function backupDays(b: Backup): number {
  return new Set(b.stats.sessions.map((s) => s.day)).size;
}
