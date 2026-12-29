/**
 * The forced update (Mohamed, 12 Dec). A small public file on our site, whose copy here is update.json
 * at the top of the repository, names the oldest build that may still run; an older install shows only the update
 * screen until it is updated. Raising minBuild there forces everyone below it, without a new release.
 * Only builds that carry this check (1.1.2 and later) can be forced.
 */
import type { Lang } from './types';

/** On the site since the repository is private (29 Dec 2026): `frontend/public/apps/muslim-shield/update.json` there. */
export const UPDATE_URL = 'https://sabil-elmomneen.org/apps/muslim-shield/update.json';

export interface UpdateConfig {
  /** Installs with a lower versionCode must update. */
  readonly minBuild: number;
  /** An optional message per language, in place of the standard one. */
  readonly message: Partial<Record<Lang, string>>;
  /**
   * The build now in production (or sent to its review). Builds above it are test builds and
   * show «أدوات التجربة» (Mohamed, 16 Dec); 0 when the file does not say, and then no build does.
   * The same file goes from internal testing to production, so a build-time switch could not
   * tell them apart: raising this number when a build is promoted hides its tools everywhere.
   */
  readonly productionBuild: number;
}

const LANGS: readonly Lang[] = ['ar', 'en', 'fr', 'de', 'pt', 'ur'];

/** Reads the file; anything malformed forces nobody. */
export function cleanUpdateConfig(raw: unknown): UpdateConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const minBuild = typeof o.minBuild === 'number' && Number.isInteger(o.minBuild) && o.minBuild > 0 ? o.minBuild : null;
  if (minBuild === null) return null;
  const message: Partial<Record<Lang, string>> = {};
  const m = o.message;
  if (m && typeof m === 'object') {
    for (const l of LANGS) {
      const v = (m as Record<string, unknown>)[l];
      if (typeof v === 'string' && v.trim()) message[l] = v.trim();
    }
  }
  const pb = o.productionBuild;
  const productionBuild = typeof pb === 'number' && Number.isInteger(pb) && pb > 0 ? pb : 0;
  return { minBuild, message, productionBuild };
}

/**
 * «تحديث متاح» (Mohamed, 16 Dec): a dismissible notice when Play offers this install a newer
 * build, until the user closes it for that build. A forced update shows its own screen instead.
 */
export function offerUpdate(build: number | null, available: number, dismissed: number, forced: boolean): boolean {
  if (forced || build === null || !Number.isFinite(build)) return false;
  return available > build && available !== dismissed;
}

/** «أدوات التجربة»: only on a build newer than the one in production. */
export function isTestBuild(build: number | null, config: UpdateConfig | null): boolean {
  if (!config || !config.productionBuild || build === null || !Number.isFinite(build)) return false;
  return build > config.productionBuild;
}

/** True when this install (its versionCode) is older than the oldest allowed build. */
export function mustUpdate(build: number | null, config: UpdateConfig | null): boolean {
  if (!config || build === null || !Number.isFinite(build) || build < 1) return false;
  return build < config.minBuild;
}
