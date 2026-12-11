/**
 * «ورد الختمة اليومي»: a plan to read the whole Quran, split into daily
 * portions on the pages of the Madinah mushaf.
 *
 * Positions: a khatma starts at any ayah and goes round once. A position `p`
 * (0 … TOTAL) counts ayahs read from the start ayah; ayah index g = (start + p)
 * mod TOTAL. So a khatma started at Surat al-Kahf runs to an-Nas, then from
 * al-Fatiha up to al-Kahf. Every portion is [from, to) in positions, so it
 * always ends at the end of an ayah.
 *
 * Splitting:
 * - By duration (N days): when a day's share is at least a hizb quarter, each
 *   day ends at the hizb quarter nearest its share, counted in quarters; so 30
 *   days from al-Fatiha give one juz a day exactly, 60 days one hizb. Shorter
 *   shares end at the nearest page end, and less than a page at the nearest
 *   ayah end (measured by the ayahs' share of their page).
 * - By daily amount (juz, hizb, quarter or pages): each day ends at that
 *   division's boundary; the number of days follows.
 *
 * Days are calendar days in the device's time zone (counted by date, so a
 * daylight-saving change never adds or loses a day), and a day can start at
 * midnight or at Fajr, like the azkar sessions.
 *
 * Missed days, the user's choice: spread the rest over the days left (the end
 * date stays), or extend (the daily amount stays and the end moves later).
 */
import { AYAH_WEIGHTS, JUZ_STARTS, PAGE_STARTS, QUARTER_STARTS, SURAS } from '../data/quranMeta';

export const TOTAL_AYAHS = AYAH_WEIGHTS.length;
export const TOTAL_PAGES = PAGE_STARTS.length;
const HIZB_STARTS = QUARTER_STARTS.filter((_, i) => i % 4 === 0);

export type WirdUnit = 'juz' | 'hizb' | 'quarter' | 'page';
export type WirdMode = { readonly kind: 'days'; readonly days: number } | { readonly kind: 'amount'; readonly unit: WirdUnit; readonly amount: number };
export type MissedPolicy = 'spread' | 'extend';
export type WirdDayStart = 'midnight' | 'fajr';

/** A part of the khatma: positions [from, to). */
export interface Portion {
  readonly from: number;
  readonly to: number;
}

export interface WirdPlan {
  readonly id: string;
  /** The first day of the plan, YYYY-MM-DD. */
  readonly startDate: string;
  /** The ayah (0-based over the whole Quran) the khatma starts at. */
  readonly startAyah: number;
  readonly mode: WirdMode;
  readonly missed: MissedPolicy;
  /** Positions read so far, in order from the start: 0 … TOTAL. */
  readonly read: number;
  /** The day the last portion was marked read, and that portion. */
  readonly lastDoneDay: string | null;
  readonly lastDone: Portion | null;
  /** The last ayah the reader reached (0-based over the whole Quran). */
  readonly bookmark: number | null;
  /** Missed days already answered in the «فاتك» banner; it shows again only when more are missed. */
  readonly missedSeen: number;
}

/** A finished khatma. */
export interface WirdDone {
  readonly started: string;
  readonly finished: string;
  readonly days: number;
}

export interface WirdSettings {
  readonly plan: WirdPlan | null;
  readonly history: readonly WirdDone[];
  readonly dayStart: WirdDayStart;
  /** Daily reminder at a minute of the day (0 … 1439). */
  readonly reminder: { readonly on: boolean; readonly minute: number };
  /** The fixed large-text option of the reader. */
  readonly large: boolean;
  /** «ورد الختمة» was opened once: its «جديد» badge goes (Mohamed, 11 Dec: it stayed for ever). */
  readonly seen: boolean;
}

export const DEFAULT_WIRD: WirdSettings = {
  plan: null,
  history: [],
  dayStart: 'fajr',
  reminder: { on: true, minute: 21 * 60 },
  large: false,
  seen: false,
};

export const PRESET_DAYS = [7, 15, 30, 60] as const;
export const MAX_DAYS = 730;

// --- Positions and measures -------------------------------------------------

const PREFIX: number[] = (() => {
  const out = [0];
  for (const w of AYAH_WEIGHTS) out.push(out[out.length - 1] + w);
  return out;
})();

/** Ayah index of a position in a khatma that starts at `start`. */
export const ayahAt = (start: number, p: number) => (start + p) % TOTAL_AYAHS;
/** Position of an ayah in a khatma that starts at `start`. */
export const positionOf = (start: number, g: number) => (g - start + TOTAL_AYAHS) % TOTAL_AYAHS;

/** 1-based number of the division (page, quarter, juz …) an ayah is in. */
function numberIn(starts: readonly number[], g: number): number {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= g) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

export const pageOf = (g: number) => numberIn(PAGE_STARTS, g);
export const juzOf = (g: number) => numberIn(JUZ_STARTS, g);
export const quarterOf = (g: number) => numberIn(QUARTER_STARTS, g);
export const hizbOf = (g: number) => Math.ceil(quarterOf(g) / 4);

/** Where an ayah begins, in divisions from the start of the Quran (2.5 = half way through the third). */
function measureFrom(starts: readonly number[], g: number): number {
  if (g >= TOTAL_AYAHS) return starts.length;
  const n = numberIn(starts, g);
  const s = starts[n - 1];
  const e = n < starts.length ? starts[n] : TOTAL_AYAHS;
  return n - 1 + (PREFIX[g] - PREFIX[s]) / (PREFIX[e] - PREFIX[s]);
}

/** Divisions from the start of a khatma to position p. */
function measure(starts: readonly number[], start: number, p: number): number {
  if (p <= 0) return 0;
  if (p >= TOTAL_AYAHS) return starts.length;
  const n = starts.length;
  return (measureFrom(starts, ayahAt(start, p)) - measureFrom(starts, start) + n) % n;
}

/** Pages from the start of a khatma to position p. */
export const pagesAt = (start: number, p: number) => measure(PAGE_STARTS, start, p);

/** Positions where a division begins, in a khatma starting at `start` (0 and TOTAL included). */
function boundaries(starts: readonly number[], start: number): number[] {
  const set = new Set<number>([0, TOTAL_AYAHS]);
  for (const g of starts) set.add(positionOf(start, g) || (g === start ? 0 : TOTAL_AYAHS));
  return [...set].sort((a, b) => a - b);
}
const allAyahs = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const unitStarts = (u: WirdUnit) => (u === 'juz' ? JUZ_STARTS : u === 'hizb' ? HIZB_STARTS : u === 'quarter' ? QUARTER_STARTS : PAGE_STARTS);

// --- Splitting --------------------------------------------------------------

/**
 * Splits [from, to) of a khatma starting at `start` into `days` portions, each
 * ending at the boundary nearest its share. Every day gets at least one ayah.
 */
export function splitDays(start: number, from: number, to: number, days: number): Portion[] {
  const n = Math.max(1, Math.min(Math.round(days), to - from));
  const pages = pagesAt(start, to) - pagesAt(start, from);
  const quarters = measure(QUARTER_STARTS, start, to) - measure(QUARTER_STARTS, start, from);
  // The finest division whose boundaries can still carry a day's share.
  const byQuarter = quarters / n >= 1;
  const unit = byQuarter ? QUARTER_STARTS : PAGE_STARTS;
  const m = (p: number) => measure(unit, start, p);
  const candidates = byQuarter || pages / n >= 1
    ? boundaries(unit, start).filter((p) => p > from && p < to)
    : allAyahs(from + 1, to - 1);
  const total = m(to) - m(from);
  const ends: number[] = [];
  let prev = from;
  let ci = 0;
  for (let k = 1; k < n; k++) {
    const target = m(from) + (total * k) / n;
    // Candidates after the previous end, leaving one for each day still to come.
    const left = n - k;
    let best = -1;
    let bestGap = Infinity;
    for (let i = ci; i < candidates.length - (left - 1); i++) {
      const c = candidates[i];
      if (c <= prev) continue;
      const gap = Math.abs(m(c) - target);
      if (gap < bestGap - 1e-9) {
        bestGap = gap;
        best = i;
      } else if (m(c) > target) break;
    }
    if (best < 0) {
      // Not enough boundaries of that division: fall back to ayah ends.
      return splitByAyahs(start, from, to, n);
    }
    ends.push(candidates[best]);
    prev = candidates[best];
    ci = best + 1;
  }
  ends.push(to);
  return ends.map((e, i) => ({ from: i === 0 ? from : ends[i - 1], to: e }));
}

function splitByAyahs(_start: number, from: number, to: number, n: number): Portion[] {
  const out: Portion[] = [];
  let prev = from;
  for (let k = 1; k <= n; k++) {
    const want = from + Math.round(((to - from) * k) / n);
    const e = k === n ? to : Math.min(Math.max(want, prev + 1), to - (n - k));
    out.push({ from: prev, to: e });
    prev = e;
  }
  return out;
}

/** Splits [from, to) into portions of `amount` divisions each. */
export function splitAmount(start: number, from: number, to: number, unit: WirdUnit, amount: number): Portion[] {
  const step = Math.max(1, Math.round(amount));
  const marks = boundaries(unitStarts(unit), start).filter((p) => p > from && p < to);
  const ends: number[] = [];
  for (let i = step - 1; i < marks.length; i += step) ends.push(marks[i]);
  if (ends[ends.length - 1] !== to) ends.push(to);
  return ends.map((e, i) => ({ from: i === 0 ? from : ends[i - 1], to: e }));
}

/** The plan's portions as first laid out, from its start to the end of the khatma. */
export function schedule(plan: Pick<WirdPlan, 'startAyah' | 'mode'>): Portion[] {
  const { startAyah: s, mode } = plan;
  return mode.kind === 'days' ? splitDays(s, 0, TOTAL_AYAHS, mode.days) : splitAmount(s, 0, TOTAL_AYAHS, mode.unit, mode.amount);
}

// --- Days -------------------------------------------------------------------

const keyToUtc = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
export const dateKeyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Whole calendar days from a to b (DST-proof: counted by date). */
export const daysBetween = (a: string, b: string) => Math.round((keyToUtc(b) - keyToUtc(a)) / 86_400_000);
export const addDaysToKey = (key: string, days: number) => {
  const d = new Date(keyToUtc(key) + days * 86_400_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};

/** The wird day `now` belongs to: before Fajr, with the day starting at Fajr, it is still yesterday. */
export function wirdDay(now: Date, dayStart: WirdDayStart, fajr: Date): string {
  const today = dateKeyOf(now);
  return dayStart === 'fajr' && now.getTime() < fajr.getTime() ? addDaysToKey(today, -1) : today;
}

// --- Today ------------------------------------------------------------------

export interface WirdToday {
  /** Today's portion (or, once read today, the portion read). */
  readonly portion: Portion;
  readonly done: boolean;
  /** Read beyond today's share of the plan. */
  readonly ahead: boolean;
  /** Days of the plan whose portions are still unread. */
  readonly missedDays: number;
  /** 1-based day of the plan, and how many days it now has. */
  readonly day: number;
  readonly days: number;
  readonly endDate: string;
  readonly finished: boolean;
  /** Share of the khatma read, 0 … 1. */
  readonly progress: number;
}

export function todayOf(plan: WirdPlan, today: string): WirdToday {
  const base = schedule(plan);
  const n = base.length;
  const t = Math.max(0, daysBetween(plan.startDate, today));
  const progress = plan.read / TOTAL_AYAHS;
  const plannedEnd = addDaysToKey(plan.startDate, n - 1);
  if (plan.read >= TOTAL_AYAHS) {
    const last = plan.lastDone ?? base[n - 1];
    return { portion: last, done: true, ahead: false, missedDays: 0, day: Math.min(t + 1, n), days: n, endDate: plan.lastDoneDay ?? plannedEnd, finished: true, progress: 1 };
  }
  // Portions of the original plan before today that are not fully read.
  const missedDays = base.slice(0, Math.min(t, n)).filter((p) => p.to > plan.read).length;
  const containing = Math.max(0, base.findIndex((p) => p.to > plan.read));
  const extend = () => {
    const end = addDaysToKey(today, n - containing - 1);
    return { portion: { from: plan.read, to: base[containing].to }, endDate: daysBetween(plannedEnd, end) > 0 ? end : plannedEnd, days: Math.max(n, daysBetween(plan.startDate, end) + 1) };
  };
  let current: { portion: Portion; endDate: string; days: number };
  if (missedDays === 0) {
    current = t < n ? { portion: { from: plan.read, to: Math.max(base[t].to, plan.read) }, endDate: plannedEnd, days: n } : extend();
  } else if (plan.missed === 'spread' && t < n) {
    current = { portion: splitDays(plan.startAyah, plan.read, TOTAL_AYAHS, n - t)[0], endDate: plannedEnd, days: n };
  } else {
    current = extend();
  }
  if (plan.lastDoneDay === today && plan.lastDone) {
    return { ...current, portion: plan.lastDone, done: true, ahead: false, missedDays: 0, day: t + 1, finished: false, progress };
  }
  const ahead = t < n && plan.read >= base[t].to;
  return {
    portion: ahead ? base[t] : current.portion,
    done: ahead,
    ahead,
    missedDays,
    day: t + 1,
    days: current.days,
    endDate: current.endDate,
    finished: false,
    progress,
  };
}

/** Marks a portion read on `day`. Returns the plan and, when the khatma ends, its record. */
export function markRead(plan: WirdPlan, portion: Portion, day: string): { plan: WirdPlan; finished: WirdDone | null } {
  const read = Math.max(plan.read, portion.to);
  const next: WirdPlan = { ...plan, read, lastDoneDay: day, lastDone: portion, bookmark: ayahAt(plan.startAyah, Math.max(0, portion.to - 1)) };
  const finished = read >= TOTAL_AYAHS && plan.read < TOTAL_AYAHS ? { started: plan.startDate, finished: day, days: daysBetween(plan.startDate, day) + 1 } : null;
  return { plan: next, finished };
}

/** The portion after `portion` (to read ahead), by the plan's daily amount. */
export function nextPortion(plan: WirdPlan, after: number): Portion | null {
  if (after >= TOTAL_AYAHS) return null;
  const base = schedule(plan);
  const i = base.findIndex((p) => p.to > after);
  return { from: after, to: base[Math.max(0, i)].to };
}

export function newPlan(args: { startDate: string; startAyah: number; mode: WirdMode; missed?: MissedPolicy; now: number }): WirdPlan {
  const mode: WirdMode =
    args.mode.kind === 'days'
      ? { kind: 'days', days: Math.min(MAX_DAYS, Math.max(1, Math.round(args.mode.days))) }
      : { kind: 'amount', unit: args.mode.unit, amount: Math.min(args.mode.unit === 'page' ? TOTAL_PAGES : 30, Math.max(1, Math.round(args.mode.amount))) };
  return {
    id: String(args.now),
    startDate: args.startDate,
    startAyah: Math.min(TOTAL_AYAHS - 1, Math.max(0, Math.floor(args.startAyah))),
    mode,
    missed: args.missed ?? 'spread',
    read: 0,
    lastDoneDay: null,
    lastDone: null,
    bookmark: null,
    missedSeen: 0,
  };
}

// --- Describing a portion ---------------------------------------------------

export interface AyahRef {
  readonly sura: number;
  readonly aya: number;
  readonly g: number;
}

export const refOf = (g: number): AyahRef => {
  let lo = 0;
  let hi = SURAS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SURAS[mid].start <= g) lo = mid;
    else hi = mid - 1;
  }
  return { sura: lo + 1, aya: g - SURAS[lo].start + 1, g };
};
export const ayahIndex = (sura: number, aya: number) => SURAS[sura - 1].start + aya - 1;

export interface PortionInfo {
  readonly first: AyahRef;
  readonly last: AyahRef;
  readonly fromPage: number;
  readonly toPage: number;
  /** Pages it covers, to one decimal. */
  readonly pages: number;
  readonly juz: number;
  readonly hizb: number;
  /** Ayah indices in reading order (it may wrap from an-Nas to al-Fatiha). */
  readonly ayahs: readonly number[];
}

export function describe(start: number, portion: Portion): PortionInfo {
  const first = ayahAt(start, portion.from);
  const last = ayahAt(start, Math.max(portion.from, portion.to - 1));
  return {
    first: refOf(first),
    last: refOf(last),
    fromPage: pageOf(first),
    toPage: pageOf(last),
    pages: Math.round((pagesAt(start, portion.to) - pagesAt(start, portion.from)) * 10) / 10,
    juz: juzOf(first),
    hizb: hizbOf(first),
    ayahs: Array.from({ length: Math.max(0, portion.to - portion.from) }, (_, i) => ayahAt(start, portion.from + i)),
  };
}

// --- Stored settings --------------------------------------------------------

const isKey = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const int = (v: unknown, lo: number, hi: number): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : null);
const portion = (v: unknown): Portion | null => {
  const p = v as Partial<Portion> | null;
  const from = int(p?.from, 0, TOTAL_AYAHS);
  const to = int(p?.to, 0, TOTAL_AYAHS);
  return from !== null && to !== null && to > from ? { from, to } : null;
};

function cleanMode(v: unknown): WirdMode | null {
  const m = v as Record<string, unknown> | null;
  if (m?.kind === 'days') {
    const days = int(m.days, 1, MAX_DAYS);
    return days ? { kind: 'days', days } : null;
  }
  if (m?.kind === 'amount' && (m.unit === 'juz' || m.unit === 'hizb' || m.unit === 'quarter' || m.unit === 'page')) {
    const amount = int(m.amount, 1, m.unit === 'page' ? TOTAL_PAGES : 30);
    return amount ? { kind: 'amount', unit: m.unit, amount } : null;
  }
  return null;
}

export function cleanWird(raw: unknown): WirdSettings {
  const w = (raw ?? {}) as Record<string, unknown>;
  const p = w.plan as Record<string, unknown> | null | undefined;
  const mode = cleanMode(p?.mode);
  const plan: WirdPlan | null =
    p && mode && isKey(p.startDate)
      ? {
          id: typeof p.id === 'string' ? p.id : String(p.startDate),
          startDate: p.startDate,
          startAyah: int(p.startAyah, 0, TOTAL_AYAHS - 1) ?? 0,
          mode,
          missed: p.missed === 'extend' ? 'extend' : 'spread',
          read: int(p.read, 0, TOTAL_AYAHS) ?? 0,
          lastDoneDay: isKey(p.lastDoneDay) ? p.lastDoneDay : null,
          lastDone: portion(p.lastDone),
          bookmark: int(p.bookmark, 0, TOTAL_AYAHS - 1),
          missedSeen: int(p.missedSeen, 0, MAX_DAYS) ?? 0,
        }
      : null;
  const history = Array.isArray(w.history)
    ? (w.history as Record<string, unknown>[])
        .filter((h) => h && isKey(h.started) && isKey(h.finished))
        .map((h) => ({ started: h.started as string, finished: h.finished as string, days: int(h.days, 1, 100_000) ?? 1 }))
        .slice(-500)
    : [];
  const r = (w.reminder ?? {}) as Record<string, unknown>;
  return {
    plan,
    history,
    dayStart: w.dayStart === 'midnight' ? 'midnight' : 'fajr',
    reminder: { on: typeof r.on === 'boolean' ? r.on : DEFAULT_WIRD.reminder.on, minute: int(r.minute, 0, 1439) ?? DEFAULT_WIRD.reminder.minute },
    large: w.large === true,
    // Whoever already started a plan has seen it.
    seen: w.seen === true || plan !== null || history.length > 0,
  };
}

/** Marks `portion` read on `day` in the stored settings: finishes the khatma into the history when it was the last. */
export function applyRead(w: WirdSettings, portion: Portion, day: string): WirdSettings {
  if (!w.plan) return w;
  const r = markRead(w.plan, portion, day);
  const caught = todayOf(r.plan, day).missedDays === 0;
  return { ...w, plan: { ...r.plan, missedSeen: caught ? 0 : r.plan.missedSeen }, history: r.finished ? [...w.history, r.finished] : w.history };
}
