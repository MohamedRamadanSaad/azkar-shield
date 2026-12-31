/** Progress reducer and selectors. Pure and serialisable, so it is easy to persist and test. */
import { MAX_REPEAT } from './azkarCounts';
import { OWN_MAX } from './ownIds';
import type { Counts, ProgressState, SessionKey, Zikr } from './types';

export const EMPTY_PROGRESS: ProgressState = { buckets: {} };

export type ProgressAction =
  /** `max`: the zikr's current count when the user changed it. */
  | { type: 'tap'; key: SessionKey; index: number; max?: number }
  | { type: 'undo'; key: SessionKey; index: number }
  | { type: 'reset'; key: SessionKey }
  /** One dhikr's count back to zero (the reset menu's «إعادة هذا الذكر»). */
  | { type: 'resetOne'; key: SessionKey; index: number }
  | { type: 'prune'; keep: ReadonlySet<SessionKey> }
  | { type: 'hydrate'; state: ProgressState };

export function createProgressReducer(azkar: readonly Zikr[]) {
  // After the book's azkar come the user's own, each in its slot: a list of counts is as long as what was counted in it.
  const size = azkar.length + OWN_MAX;

  const countsOf = (state: ProgressState, key: SessionKey, index: number): number[] => {
    const existing = state.buckets[key];
    const counts = new Array<number>(Math.max(azkar.length, existing?.length ?? 0, index + 1)).fill(0);
    if (existing) for (let i = 0; i < counts.length; i++) counts[i] = existing[i] ?? 0;
    return counts;
  };

  return function progressReducer(state: ProgressState, action: ProgressAction): ProgressState {
    switch (action.type) {
      case 'tap': {
        if (action.index < 0 || action.index >= size) return state;
        const counts = countsOf(state, action.key, action.index);
        if (counts[action.index] >= (action.max ?? azkar[action.index]?.repeat ?? 0)) return state;
        counts[action.index] += 1;
        return { buckets: { ...state.buckets, [action.key]: counts } };
      }
      case 'undo': {
        if (action.index < 0 || action.index >= size) return state;
        const counts = countsOf(state, action.key, action.index);
        if (counts[action.index] === 0) return state;
        counts[action.index] -= 1;
        return { buckets: { ...state.buckets, [action.key]: counts } };
      }
      case 'resetOne': {
        if (action.index < 0 || action.index >= size || !(action.key in state.buckets)) return state;
        const counts = countsOf(state, action.key, action.index);
        if (counts[action.index] === 0) return state;
        counts[action.index] = 0;
        return { buckets: { ...state.buckets, [action.key]: counts } };
      }
      case 'reset': {
        if (!(action.key in state.buckets)) return state;
        const buckets = { ...state.buckets };
        delete buckets[action.key];
        return { buckets };
      }
      case 'prune': {
        const buckets: Record<SessionKey, Counts> = {};
        for (const [k, v] of Object.entries(state.buckets) as [SessionKey, Counts][]) {
          if (action.keep.has(k)) buckets[k] = v;
        }
        return { buckets };
      }
      case 'hydrate':
        return sanitizeProgress(action.state, azkar);
      default:
        return state;
    }
  };
}

/** Defensive parse of stored data: drops malformed buckets and clamps counts. */
export function sanitizeProgress(raw: unknown, azkar: readonly Zikr[]): ProgressState {
  const buckets: Record<SessionKey, Counts> = {};
  const source = (raw as ProgressState | null)?.buckets;
  if (!source || typeof source !== 'object') return EMPTY_PROGRESS;
  for (const [key, value] of Object.entries(source)) {
    if (!/^[me]:\d{4}-\d{2}-\d{2}$/.test(key) || !Array.isArray(value)) continue;
    buckets[key as SessionKey] = Array.from({ length: Math.max(azkar.length, Math.min(value.length, azkar.length + OWN_MAX)) }, (_, i) => {
      const n = Number(value[i]);
      // Capped at the largest allowed count, not this zikr's: the user can raise it.
      return Number.isFinite(n) ? Math.max(0, Math.min(Math.max(azkar[i]?.repeat ?? 0, MAX_REPEAT), Math.floor(n))) : 0;
    });
  }
  return { buckets };
}

export interface SessionSummary {
  /** Times said, per zikr. */
  readonly counts: readonly number[];
  /** Whether each zikr is fully done (its icon is lit). */
  readonly lit: readonly boolean[];
  readonly doneCount: number;
  readonly total: number;
  /** 0–100, rounded. */
  readonly percent: number;
  readonly complete: boolean;
}

export function summarize(state: ProgressState, key: SessionKey, azkar: readonly Zikr[]): SessionSummary {
  const stored = state.buckets[key];
  // A count above the target (the target was lowered) reads as done.
  // The opening line is never counted: nothing to count, read as done, left out of the totals.
  const counts = azkar.map((z, i) => (z.kind === 'opening' ? 0 : Math.min(z.repeat, stored?.[i] ?? 0)));
  // A switched-off zikr reads as done (nothing to count) and is left out of the totals.
  const lit = azkar.map((z, i) => z.kind === 'opening' || counts[i] >= z.repeat);
  let total = 0;
  let doneCount = 0;
  azkar.forEach((z, i) => {
    if (z.hidden || z.kind === 'opening') return;
    total++;
    if (lit[i]) doneCount++;
  });
  return {
    counts,
    lit,
    doneCount,
    total,
    percent: total === 0 ? 0 : Math.round((doneCount / total) * 100),
    complete: doneCount === total,
  };
}

/** First not-yet-done zikr at or after `from`, wrapping around; -1 when all are done. */
export function nextIncomplete(summary: SessionSummary, from = 0): number {
  const n = summary.total;
  for (let step = 0; step < n; step++) {
    const i = (from + step) % n;
    if (!summary.lit[i]) return i;
  }
  return -1;
}

export interface SubsetProgress {
  readonly done: number;
  readonly total: number;
  readonly complete: boolean;
  readonly percent: number;
}

/** Progress over a subset of azkar (e.g. the essentials). */
export function subsetProgress(summary: SessionSummary, indices: readonly number[]): SubsetProgress {
  const done = indices.filter((i) => summary.lit[i]).length;
  const total = indices.length;
  return { done, total, complete: total > 0 && done === total, percent: total ? Math.round((done / total) * 100) : 0 };
}

/**
 * Next not-done zikr within `indices`, starting at the position of `from`
 * (or the first position after it) and wrapping around; -1 when all are done.
 */
export function nextIncompleteIn(summary: SessionSummary, indices: readonly number[], from = indices[0] ?? 0): number {
  if (indices.length === 0) return -1;
  let start = indices.findIndex((i) => i >= from);
  if (start === -1) start = 0;
  for (let step = 0; step < indices.length; step++) {
    const i = indices[(start + step) % indices.length];
    if (!summary.lit[i]) return i;
  }
  return -1;
}
