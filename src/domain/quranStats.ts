/**
 * «إحصاءات القرآن» (Mohamed, 20 Dec, design أ): the Quran tab of the statistics.
 *
 * A mushaf page counts as read only once it has been on the screen for PAGE_MIN_SECONDS in a day (the time
 * adds up over the day, so 15 s and then 20 s count); quick page turning does not count. The time is kept per
 * day and page on the phone only. A tasmee counts every page it recited, with the places it noted.
 *
 * Pages of the Hafs mushaf are kept by number ("12"); pages of another riwaya by riwaya and number
 * ("warsh:12"): they count as pages read and minutes, but not for the suras and the khatma, which follow the
 * Hafs pages (the other mushafs are laid out differently).
 */
import { JUZ_STARTS, PAGE_STARTS, SURAS } from '../data/quranMeta';
import { dayKey } from './stats';
import type { TasmeeRecord } from './tasmee';
import { TOTAL_AYAHS, ayahAt, describe, juzOf, pageOf, todayOf, type WirdPlan } from './wird';

/** Seconds a page must stay on the screen in a day to count as read. */
export const PAGE_MIN_SECONDS = 30;
/** Counting stops when nothing touched the screen (and nothing played) for this long. */
export const IDLE_MS = 5 * 60 * 1000;
/** At most this many seconds are kept for one page in one day (a phone left open all night). */
export const PAGE_MAX_SECONDS = 3 * 3600;
/** Days kept (a year and a little, for the month map and the streaks). */
export const KEEP_DAYS = 400;

/** A tasmee as the day keeps it: when, the ayahs [f, o] (0-based, inclusive) and the places noted. */
export interface DayTasmee {
  readonly a: number;
  readonly f: number;
  readonly o: number;
  readonly m: number;
}

export interface QuranDay {
  /** Seconds on each page: "12" (Hafs) or "warsh:12". */
  readonly s: Readonly<Record<string, number>>;
  /** Of those seconds, the ones a recitation played on the page («استماع»), kept apart (the board, design أ). */
  readonly l?: Readonly<Record<string, number>>;
  readonly t?: readonly DayTasmee[];
}

export interface QuranLog {
  readonly v: 1;
  readonly d: Readonly<Record<string, QuranDay>>;
}

export const EMPTY_LOG: QuranLog = { v: 1, d: {} };

const isDay = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(k);
const isPageKey = (k: string) => /^(?:[a-z]+:)?\d{1,3}$/.test(k);
const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : null);

/** The key a page is kept under. */
export const pageKey = (riwaya: string, page: number) => (riwaya === 'hafs' ? String(page) : `${riwaya}:${page}`);

/** Adds seconds on a page; whole seconds only, capped per page and day. */
export function addSeconds(log: QuranLog, day: string, key: string, secs: number): QuranLog {
  const add = Math.floor(secs);
  if (add <= 0 || !isDay(day) || !isPageKey(key)) return log;
  const d = log.d[day] ?? { s: {} };
  const s = { ...d.s, [key]: Math.min(PAGE_MAX_SECONDS, (d.s[key] ?? 0) + add) };
  return prune({ v: 1, d: { ...log.d, [day]: { ...d, s } } }, day);
}

/** Seconds a recitation played on a page: kept as listening, and counted on the page too (it is read). */
export function addListen(log: QuranLog, day: string, key: string, secs: number): QuranLog {
  const add = Math.floor(secs);
  if (add <= 0 || !isDay(day) || !isPageKey(key)) return log;
  const d = log.d[day] ?? { s: {} };
  const l = { ...(d.l ?? {}), [key]: Math.min(PAGE_MAX_SECONDS, (d.l?.[key] ?? 0) + add) };
  return prune({ v: 1, d: { ...log.d, [day]: { ...d, l } } }, day);
}

/** Keeps a finished tasmee in its day (once: the same `at` twice is one tasmee). */
export function addTasmee(log: QuranLog, rec: Pick<TasmeeRecord, 'at' | 'from' | 'to' | 'memo'>): QuranLog {
  const day = dayKey(new Date(rec.at));
  const d = log.d[day] ?? { s: {} };
  if ((d.t ?? []).some((x) => x.a === rec.at)) return log;
  const t = [...(d.t ?? []), { a: rec.at, f: rec.from, o: rec.to, m: rec.memo }];
  return prune({ v: 1, d: { ...log.d, [day]: { ...d, t } } }, day);
}

function prune(log: QuranLog, newest: string): QuranLog {
  const keys = Object.keys(log.d);
  if (keys.length <= KEEP_DAYS) return log;
  const [y, m, dd] = newest.split('-').map(Number);
  const oldest = dayKey(new Date(y, m - 1, dd - KEEP_DAYS + 1, 12));
  return { v: 1, d: Object.fromEntries(keys.filter((k) => k >= oldest).map((k) => [k, log.d[k]])) };
}

/** A stored log as read back: anything that does not hold is dropped. */
export function cleanLog(raw: unknown): QuranLog {
  const r = (raw ?? {}) as { d?: unknown };
  if (!r.d || typeof r.d !== 'object') return EMPTY_LOG;
  const d: Record<string, QuranDay> = {};
  for (const [day, v] of Object.entries(r.d as Record<string, unknown>)) {
    if (!isDay(day) || !v || typeof v !== 'object') continue;
    const o = v as { s?: unknown; l?: unknown; t?: unknown };
    const secsOf = (raw: unknown) => {
      const out: Record<string, number> = {};
      if (raw && typeof raw === 'object')
        for (const [k, secs] of Object.entries(raw as Record<string, unknown>)) {
          const n = num(secs, 0, PAGE_MAX_SECONDS);
          if (isPageKey(k) && n) out[k] = n;
        }
      return out;
    };
    const s = secsOf(o.s);
    const l = secsOf(o.l);
    const t: DayTasmee[] = [];
    if (Array.isArray(o.t))
      for (const x of o.t as Record<string, unknown>[]) {
        const a = num(x?.a, 0, Number.MAX_SAFE_INTEGER);
        const f = num(x?.f, 0, TOTAL_AYAHS - 1);
        const to = num(x?.o, 0, TOTAL_AYAHS - 1);
        const m = num(x?.m, 0, 10_000);
        if (a !== null && f !== null && to !== null && m !== null && to >= f) t.push({ a, f, o: to, m });
      }
    d[day] = { s, ...(Object.keys(l).length ? { l } : {}), ...(t.length ? { t } : {}) };
  }
  return { v: 1, d };
}

/** The tasmees of each day: the log's, and those of the history kept before the log (by their time). */
export function tasmeeDays(log: QuranLog, history: readonly TasmeeRecord[]): Map<string, DayTasmee[]> {
  const out = new Map<string, DayTasmee[]>();
  const seen = new Set<number>();
  for (const [day, d] of Object.entries(log.d))
    for (const x of d.t ?? []) {
      seen.add(x.a);
      out.set(day, [...(out.get(day) ?? []), x]);
    }
  for (const h of history) {
    if (seen.has(h.at)) continue;
    const day = dayKey(new Date(h.at));
    out.set(day, [...(out.get(day) ?? []), { a: h.at, f: h.from, o: h.to, m: h.memo }]);
  }
  return out;
}

const tasmeePages = (list: readonly DayTasmee[]) => {
  const out = new Set<string>();
  for (const x of list) for (let p = pageOf(x.f); p <= pageOf(x.o); p++) out.add(String(p));
  return out;
};

/** The pages that count as read on a day: those on the screen long enough, and those recited. */
export function pagesOfDay(d: QuranDay | undefined, tasmee: readonly DayTasmee[] = []): Set<string> {
  const out = tasmeePages(tasmee);
  for (const [k, secs] of Object.entries(d?.s ?? {})) if (secs >= PAGE_MIN_SECONDS) out.add(k);
  return out;
}

/** Minutes of reading on a day: the time on the pages that counted. */
export function minutesOfDay(d: QuranDay | undefined): number {
  let secs = 0;
  for (const v of Object.values(d?.s ?? {})) if (v >= PAGE_MIN_SECONDS) secs += v;
  return Math.round(secs / 60);
}

/** Listening on a day: its minutes, and the pages heard long enough to count. */
export function listenOfDay(d: QuranDay | undefined): { readonly minutes: number; readonly pages: number } {
  let secs = 0;
  let pages = 0;
  for (const v of Object.values(d?.l ?? {})) {
    secs += v;
    if (v >= PAGE_MIN_SECONDS) pages++;
  }
  return { minutes: Math.round(secs / 60), pages };
}

export interface QuranView {
  readonly today: {
    readonly pages: number;
    readonly minutes: number;
    readonly tasmee: number;
    readonly target: number | null;
    /** Listening today, apart from the reading (it is within the pages and minutes above). */
    readonly listen: { readonly minutes: number; readonly pages: number };
  };
  readonly streak: { readonly current: number; readonly best: number };
  /** Pages per day of this week, Saturday first; null for days still to come. */
  readonly week: readonly (number | null)[];
  readonly khatma: { readonly progress: number; readonly juz: number; readonly fills: readonly number[]; readonly fromPlan: boolean };
  /** The suras read or recited, the most complete first. */
  readonly suras: readonly { readonly sura: number; readonly share: number }[];
  /** The last tasmees' accuracy (0 … 100), oldest first. */
  readonly accuracy: readonly number[];
  /** The words the tasmee stopped at most: `g`, `w`, times. */
  readonly weak: readonly { readonly g: number; readonly w: number; readonly n: number }[];
  /** Each day of the month: 0 (nothing) … 4 (most). */
  readonly month: readonly number[];
}

const shiftDay = (day: string, delta: number) => {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + delta, 12));
};

/** A day's level in the month map, from the pages that counted. */
export const levelOf = (pages: number) => (pages <= 0 ? 0 : pages <= 2 ? 1 : pages <= 5 ? 2 : pages <= 10 ? 3 : 4);

/** The last tasmees counted for the accuracy line. */
export const ACCURACY_SESSIONS = 7;

/** Share of a tasmee's ayahs with nothing noted, 0 … 100. */
export function accuracyOf(r: Pick<TasmeeRecord, 'from' | 'to' | 'memo' | 'notes'>): number {
  const ayahs = Math.max(1, r.to - r.from + 1);
  const noted = r.notes ? new Set(r.notes.filter((n) => n.k !== 'pron').map((n) => n.g)).size : Math.min(r.memo, ayahs);
  return Math.round(((ayahs - Math.min(noted, ayahs)) / ayahs) * 100);
}

const ayahsOfPage = (p: number) => [PAGE_STARTS[p - 1], (PAGE_STARTS[p] ?? TOTAL_AYAHS) - 1] as const;

export function quranView(args: {
  readonly log: QuranLog;
  readonly now: Date;
  readonly plan: WirdPlan | null;
  readonly history: readonly TasmeeRecord[];
  readonly weak: Readonly<Record<string, number>>;
  /** Ayahs recited from memory, as ranges [from, to]. */
  readonly done: readonly (readonly [number, number])[];
  /** The month shown in the map. */
  readonly month?: { readonly y: number; readonly m: number };
}): QuranView {
  const { log, now, plan, history } = args;
  const today = dayKey(now);
  const tdays = tasmeeDays(log, history);
  const pagesOn = (day: string) => pagesOfDay(log.d[day], tdays.get(day)).size;
  const active = (day: string) => pagesOn(day) > 0 || (tdays.get(day)?.length ?? 0) > 0;

  // Today, and today's share of the wird in pages.
  let target: number | null = null;
  if (plan && plan.read < TOTAL_AYAHS) {
    const tday = todayOf(plan, today);
    target = Math.max(1, Math.ceil(describe(plan.startAyah, tday.portion).pages));
  }
  const todayInfo = { pages: pagesOn(today), minutes: minutesOfDay(log.d[today]), tasmee: tdays.get(today)?.length ?? 0, target, listen: listenOfDay(log.d[today]) };

  // Streaks: days in a row with Quran; today still open does not break the current one.
  let current = 0;
  for (let day = active(today) ? today : shiftDay(today, -1); active(day); day = shiftDay(day, -1)) current++;
  const all = [...new Set([...Object.keys(log.d), ...tdays.keys()])].filter(active).sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const day of all) {
    run = prev && shiftDay(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  best = Math.max(best, current);

  // This week from Saturday.
  const sinceSat = (now.getDay() + 1) % 7;
  const week = Array.from({ length: 7 }, (_, i) => (i > sinceSat ? null : pagesOn(shiftDay(today, i - sinceSat))));

  // The Hafs pages ever read or recited, and the ayahs recited from memory.
  const covered = new Uint8Array(TOTAL_AYAHS);
  for (const [day, d] of Object.entries(log.d))
    for (const k of pagesOfDay(d, tdays.get(day)))
      if (/^\d+$/.test(k)) {
        const [a, b] = ayahsOfPage(Number(k));
        covered.fill(1, a, b + 1);
      }
  for (const [day, list] of tdays) if (!log.d[day]) for (const k of tasmeePages(list)) { const [a, b] = ayahsOfPage(Number(k)); covered.fill(1, a, b + 1); }
  for (const [a, b] of args.done) covered.fill(1, Math.max(0, a), Math.min(TOTAL_AYAHS - 1, b) + 1);

  // The khatma: the wird's when there is one, otherwise the pages read.
  const fills: number[] = [];
  let progress: number;
  let juz: number;
  if (plan) {
    const read = new Uint8Array(TOTAL_AYAHS);
    for (let p = 0; p < Math.min(plan.read, TOTAL_AYAHS); p++) read[ayahAt(plan.startAyah, p)] = 1;
    for (let j = 0; j < 30; j++) {
      const a = JUZ_STARTS[j];
      const b = JUZ_STARTS[j + 1] ?? TOTAL_AYAHS;
      let n = 0;
      for (let g = a; g < b; g++) n += read[g];
      fills.push(n / (b - a));
    }
    progress = Math.min(1, plan.read / TOTAL_AYAHS);
    juz = juzOf(ayahAt(plan.startAyah, Math.min(plan.read, TOTAL_AYAHS - 1)));
  } else {
    let total = 0;
    for (let j = 0; j < 30; j++) {
      const a = JUZ_STARTS[j];
      const b = JUZ_STARTS[j + 1] ?? TOTAL_AYAHS;
      let n = 0;
      for (let g = a; g < b; g++) n += covered[g];
      total += n;
      fills.push(n / (b - a));
    }
    progress = total / TOTAL_AYAHS;
    // The juz of the furthest Hafs page on the latest day with one.
    let lastPage = 1;
    for (const day of Object.keys(log.d).sort().reverse()) {
      const nums = [...pagesOfDay(log.d[day], tdays.get(day))].filter((k) => /^\d+$/.test(k)).map(Number);
      if (nums.length) {
        lastPage = Math.max(...nums);
        break;
      }
    }
    juz = juzOf(PAGE_STARTS[lastPage - 1]);
  }

  // Each sura's share read or recited.
  const suras: { sura: number; share: number }[] = [];
  SURAS.forEach((s, i) => {
    let n = 0;
    for (let g = s.start; g < s.start + s.ayas; g++) n += covered[g];
    if (n > 0) suras.push({ sura: i + 1, share: n / s.ayas });
  });
  suras.sort((a, b) => b.share - a.share || a.sura - b.sura);

  const accuracy = [...history]
    .sort((a, b) => a.at - b.at)
    .slice(-ACCURACY_SESSIONS)
    .map(accuracyOf);

  const weak = Object.entries(args.weak)
    .map(([k, n]) => {
      const [g, w] = k.split(':').map(Number);
      return { g, w, n };
    })
    .filter((x) => Number.isInteger(x.g) && Number.isInteger(x.w) && x.n > 0)
    .sort((a, b) => b.n - a.n || a.g - b.g || a.w - b.w)
    .slice(0, 3);

  const mm = args.month ?? { y: now.getFullYear(), m: now.getMonth() };
  const daysIn = new Date(mm.y, mm.m + 1, 0).getDate();
  const month = Array.from({ length: daysIn }, (_, i) => levelOf(pagesOn(dayKey(new Date(mm.y, mm.m, i + 1)))));

  return { today: todayInfo, streak: { current, best }, week, khatma: { progress, juz, fills, fromPlan: !!plan }, suras, accuracy, weak, month };
}
