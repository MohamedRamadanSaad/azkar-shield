/**
 * Saved recitations («تلاوات»): a recitation kept with its settings (reciter,
 * ayahs, repeats, silence) to play again. Either the same ayahs every time, or
 * continuing in the same rhythm: a fixed number of ayahs each time, starting
 * after the last ayah of the last recitation played to its end, and stopping
 * early at the end of a sura, hizb quarter, hizb or juz when asked.
 */
import { QUARTER_STARTS, SURAS } from '../data/quranMeta';
import { RECITERS, PAUSE_STEPS, type ReciterId } from './quranSettings';

const TOTAL = SURAS[SURAS.length - 1].start + SURAS[SURAS.length - 1].ayas;

export type StopAt = 'none' | 'sura' | 'rub' | 'hizb' | 'juz';
export const STOP_AT: readonly StopAt[] = ['none', 'sura', 'rub', 'hizb', 'juz'];

export interface Recitation {
  readonly id: string;
  readonly name: string;
  readonly reciter: ReciterId;
  readonly repeatAyah: number;
  readonly repeatRange: number;
  readonly pause: number;
  /** The ayahs it was saved with (the same ones every time when it does not continue). */
  readonly from: number;
  readonly to: number;
  /** Continue from where the last full recitation stopped. */
  readonly continues: boolean;
  /** Ayahs each time, when it continues. */
  readonly count: number;
  readonly stopAt: StopAt;
  /** Where the next recitation starts, when it continues. */
  readonly next: number;
  /** The last recitation played to its end. */
  readonly last?: { readonly from: number; readonly to: number; readonly day: string };
}

export const MAX_COUNT = 300;

/** Starts of the units, as ayah indexes. */
const starts: Record<Exclude<StopAt, 'none'>, readonly number[]> = {
  sura: SURAS.map((s) => s.start),
  rub: QUARTER_STARTS,
  hizb: QUARTER_STARTS.filter((_, i) => i % 4 === 0),
  juz: QUARTER_STARTS.filter((_, i) => i % 8 === 0),
};

/** The last ayah of the sura, quarter, hizb or juz that holds ayah g. */
export function unitEnd(g: number, unit: Exclude<StopAt, 'none'>): number {
  const s = starts[unit];
  for (let i = 0; i < s.length; i++) if (s[i] > g) return s[i] - 1;
  return TOTAL - 1;
}

/** The ayahs to recite this time. */
export function sessionOf(r: Recitation): { from: number; to: number } {
  if (!r.continues) return { from: r.from, to: r.to };
  const from = r.next;
  let to = Math.min(TOTAL - 1, from + r.count - 1);
  if (r.stopAt !== 'none') to = Math.min(to, unitEnd(from, r.stopAt));
  return { from, to };
}

/** After a recitation played to its end: where the next one starts (the Quran's end wraps to al-Fatiha). */
export function afterDone(r: Recitation, done: { from: number; to: number }, day: string): Recitation {
  return { ...r, next: r.continues ? (done.to + 1 >= TOTAL ? 0 : done.to + 1) : r.next, last: { from: done.from, to: done.to, day } };
}

/** «من البداية»: the next recitation starts again from the ayah it was saved with. */
export const restart = (r: Recitation): Recitation => ({ ...r, next: r.from, last: undefined });

const int = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : d);

export function cleanRecitations(raw: unknown): Recitation[] {
  if (!Array.isArray(raw)) return [];
  const out: Recitation[] = [];
  for (const x of raw.slice(0, 100)) {
    const r = (x ?? {}) as Partial<Record<keyof Recitation, unknown>>;
    if (typeof r.id !== 'string' || typeof r.name !== 'string') continue;
    const from = int(r.from, 0, TOTAL - 1, 0);
    const last = r.last as Recitation['last'] | undefined;
    out.push({
      id: r.id,
      name: r.name.slice(0, 80),
      reciter: RECITERS.some((c) => c.id === r.reciter) ? (r.reciter as ReciterId) : RECITERS[0].id,
      repeatAyah: int(r.repeatAyah, 1, 10, 1),
      repeatRange: int(r.repeatRange, 0, 10, 1),
      pause: PAUSE_STEPS.includes(r.pause as number) ? (r.pause as number) : 0,
      from,
      to: int(r.to, from, TOTAL - 1, from),
      continues: r.continues === true,
      count: int(r.count, 1, MAX_COUNT, 10),
      stopAt: STOP_AT.includes(r.stopAt as StopAt) ? (r.stopAt as StopAt) : 'none',
      next: int(r.next, 0, TOTAL - 1, from),
      ...(last && typeof last.day === 'string' ? { last: { from: int(last.from, 0, TOTAL - 1, 0), to: int(last.to, 0, TOTAL - 1, 0), day: last.day } } : {}),
    });
  }
  return out;
}
