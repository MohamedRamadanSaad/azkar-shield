/**
 * The misbaha (tasbeeh counter): a list of tasbeehat, each with a target. A
 * tap adds one; reaching the target completes a round (cycles + 1) and the
 * count starts again. The total keeps every count ever made.
 */
import { toWesternDigits } from './arabic';
import { dayKey } from './stats';

export const MAX_TARGET = 10000;
export const MAX_TEXT = 400;
/** A dhikr brought from Hisn al-Muslim is kept whole, however long. */
const BOOK_TEXT = 6000;

export interface Tasbeeh {
  readonly id: string;
  readonly text: string;
  readonly target: number;
  /** Counts in the current round (0 … target-1). */
  readonly count: number;
  /** Every count ever made. */
  readonly total: number;
  /** Completed rounds. */
  readonly cycles: number;
  /** Epoch ms of the last count; null if never used. */
  readonly lastAt: number | null;
  /** A strong vibration every this many counts within the round (33 → at 33, 66, 99); 0 = off. */
  readonly vibrateEvery: number;
}

export interface MisbahaState {
  readonly items: readonly Tasbeeh[];
  /** Index of the tasbeeh on the counter. */
  readonly active: number;
  /** After a round, move on to the next tasbeeh. */
  readonly autoAdvance: boolean;
  /** A light vibration with every count (a round always vibrates). */
  readonly tapHaptics: boolean;
  /** Lock open: a tap anywhere on the tasbeeh card counts, like the azkar card (8 Dec). */
  readonly tapAnywhere: boolean;
  /** Counts per day (YYYY-MM-DD, all tasbeehat together), for the statistics. */
  readonly daily: Readonly<Record<string, number>>;
  /** Of those, «لا إله إلا الله وحده لا شريك له…» per day: an academy's contest counts it with the extra tahlil. */
  readonly tahlil: Readonly<Record<string, number>>;
  /**
   * The counter's ring (Mohamed, 16 Dec, misbaha settings): أ a piece per count, groups of
   * 10 or 100 for big rounds; ب beads like a real misbaha; ج a piece per count up to 100.
   */
  readonly ring: MisbahaRing;
  /** The counter's size. */
  readonly counterSize: CounterSize;
}

export type MisbahaRing = 'groups' | 'beads' | 'ticks';
export type CounterSize = 'small' | 'medium' | 'large';
export const MISBAHA_RINGS: readonly MisbahaRing[] = ['groups', 'beads', 'ticks'];
export const COUNTER_SIZES: readonly CounterSize[] = ['small', 'medium', 'large'];
const ringOf = (v: unknown): MisbahaRing => (MISBAHA_RINGS.includes(v as MisbahaRing) ? (v as MisbahaRing) : 'groups');
const sizeOf = (v: unknown): CounterSize => (COUNTER_SIZES.includes(v as CounterSize) ? (v as CounterSize) : 'medium');

/** How many counts one piece of the ring stands for: 1 up to 33 pieces, else 10, 100… */
export function countsPerPiece(target: number): number {
  let per = 1;
  while (Math.ceil(target / per) > 33) per *= 10;
  return per;
}

/** Days of counts kept: a year and a little, like the statistics screen. */
export const DAILY_KEEP_DAYS = 400;

const plain = (s: string) => s.replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/[\s،,.]+/g, ' ').trim();
/** The dhikr of the hundred times, however it was typed; nothing shorter. */
export const isTahlil = (text: string) => plain(text).startsWith('لا اله الا الله وحده لا شريك له');

const fresh = (id: string, text: string, target: number, vibrateEvery = 0): Tasbeeh => ({ id, text, target, count: 0, total: 0, cycles: 0, lastAt: null, vibrateEvery });

export const DEFAULT_TASBEEHAT: readonly Tasbeeh[] = [
  fresh('t1', 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', 100),
  fresh('t2', 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', 100),
  fresh('t3', 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ', 100),
  fresh('t4', 'اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى سَيِّدِنَا مُحَمَّدٍ', 100),
  fresh('t5', 'سُبْحَانَ اللَّهِ', 33),
  fresh('t6', 'الْحَمْدُ لِلَّهِ', 33),
  fresh('t7', 'اللَّهُ أَكْبَرُ', 34),
  fresh('t8', 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', 100),
];

export const DEFAULT_MISBAHA: MisbahaState = { items: DEFAULT_TASBEEHAT, active: 0, autoAdvance: false, tapHaptics: true, tapAnywhere: false, daily: {}, tahlil: {}, ring: 'groups', counterSize: 'medium' };

export type MisbahaAction =
  | { type: 'tap'; now: number }
  | { type: 'reset' }
  | { type: 'select'; index: number }
  | { type: 'step'; delta: 1 | -1 }
  | { type: 'add'; id: string; text: string; target: number; vibrateEvery?: number }
  /** A dhikr of the book with its count: the one already in the list, or a new one. */
  | { type: 'bring'; id: string; text: string; target: number }
  | { type: 'edit'; id: string; text: string; target: number; vibrateEvery?: number }
  | { type: 'remove'; id: string }
  | { type: 'set'; patch: Partial<Pick<MisbahaState, 'autoAdvance' | 'tapHaptics' | 'tapAnywhere' | 'ring' | 'counterSize'>> }
  | { type: 'hydrate'; state: unknown };

const wrap = (i: number, n: number) => (n === 0 ? 0 : ((i % n) + n) % n);
const clampTarget = (n: number) => Math.max(1, Math.min(MAX_TARGET, Math.floor(n)));
const clampEvery = (n: number | undefined) => (n && Number.isFinite(n) ? Math.max(0, Math.min(MAX_TARGET, Math.floor(n))) : 0);
const cleanText = (s: string) => s.trim().slice(0, BOOK_TEXT);

export function misbahaReducer(state: MisbahaState, action: MisbahaAction): MisbahaState {
  const n = state.items.length;
  switch (action.type) {
    case 'tap': {
      const cur = state.items[state.active];
      if (!cur) return state;
      const reached = cur.count + 1 >= cur.target;
      const next: Tasbeeh = { ...cur, count: reached ? 0 : cur.count + 1, total: cur.total + 1, cycles: cur.cycles + (reached ? 1 : 0), lastAt: action.now };
      const items = state.items.map((t, i) => (i === state.active ? next : t));
      const day = dayKey(new Date(action.now));
      const daily = { ...state.daily, [day]: (state.daily[day] ?? 0) + 1 };
      const tahlil = isTahlil(cur.text) ? { ...state.tahlil, [day]: (state.tahlil[day] ?? 0) + 1 } : state.tahlil;
      return { ...state, items, daily, tahlil, active: reached && state.autoAdvance ? wrap(state.active + 1, n) : state.active };
    }
    case 'reset':
      return { ...state, items: state.items.map((t, i) => (i === state.active ? { ...t, count: 0 } : t)) };
    case 'select':
      return { ...state, active: wrap(action.index, n) };
    case 'step':
      return { ...state, active: wrap(state.active + action.delta, n) };
    case 'add': {
      const text = cleanText(action.text);
      if (!text) return state;
      return { ...state, items: [...state.items, fresh(action.id, text, clampTarget(action.target), clampEvery(action.vibrateEvery))], active: n };
    }
    case 'bring': {
      const here = state.items.findIndex((t) => t.target === action.target && plain(t.text) === plain(action.text));
      return here >= 0 ? { ...state, active: here } : misbahaReducer(state, { ...action, type: 'add' });
    }
    case 'edit': {
      const text = cleanText(action.text);
      if (!text) return state;
      return {
        ...state,
        items: state.items.map((t) => {
          if (t.id !== action.id) return t;
          const target = clampTarget(action.target);
          return { ...t, text, target, count: Math.min(t.count, target - 1), vibrateEvery: clampEvery(action.vibrateEvery) };
        }),
      };
    }
    case 'remove': {
      const idx = state.items.findIndex((t) => t.id === action.id);
      if (idx < 0) return state;
      const items = state.items.filter((t) => t.id !== action.id);
      const active = idx < state.active ? state.active - 1 : state.active;
      return { ...state, items, active: Math.min(Math.max(0, active), Math.max(0, items.length - 1)) };
    }
    case 'set':
      return { ...state, ...action.patch };
    case 'hydrate':
      return sanitizeMisbaha(action.state);
  }
}

const num = (v: unknown, min: number, max: number, dflt: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.floor(v))) : dflt;

/** Accepts stored data of any shape; falls back to the defaults. */
export function sanitizeMisbaha(raw: unknown): MisbahaState {
  if (!raw || typeof raw !== 'object') return DEFAULT_MISBAHA;
  const r = raw as Record<string, unknown>;
  const seen = new Set<string>();
  const items: Tasbeeh[] = [];
  if (Array.isArray(r.items)) {
    for (const x of r.items) {
      if (!x || typeof x !== 'object') continue;
      const o = x as Record<string, unknown>;
      const id = typeof o.id === 'string' && o.id && !seen.has(o.id) ? o.id : null;
      const text = typeof o.text === 'string' ? cleanText(o.text) : '';
      if (!id || !text) continue;
      seen.add(id);
      const target = num(o.target, 1, MAX_TARGET, 100);
      items.push({
        id,
        text,
        target,
        count: num(o.count, 0, target - 1, 0),
        total: num(o.total, 0, Number.MAX_SAFE_INTEGER, 0),
        cycles: num(o.cycles, 0, Number.MAX_SAFE_INTEGER, 0),
        lastAt: typeof o.lastAt === 'number' && Number.isFinite(o.lastAt) ? o.lastAt : null,
        vibrateEvery: num(o.vibrateEvery, 0, MAX_TARGET, 0),
      });
    }
  } else return { ...DEFAULT_MISBAHA, autoAdvance: r.autoAdvance === true, tapHaptics: r.tapHaptics !== false, tapAnywhere: r.tapAnywhere === true, daily: cleanDaily(r.daily), tahlil: cleanDaily(r.tahlil), ring: ringOf(r.ring), counterSize: sizeOf(r.counterSize) };
  return {
    items,
    active: num(r.active, 0, Math.max(0, items.length - 1), 0),
    autoAdvance: r.autoAdvance === true,
    tapHaptics: r.tapHaptics !== false,
    tapAnywhere: r.tapAnywhere === true,
    daily: cleanDaily(r.daily),
    tahlil: cleanDaily(r.tahlil),
    ring: ringOf(r.ring),
    counterSize: sizeOf(r.counterSize),
  };
}

/** What a count feels like: the end of a round, a chosen interval, or an ordinary count. */
export function tapFeel(t: Tasbeeh): 'round' | 'interval' | 'tap' {
  const next = t.count + 1;
  if (next >= t.target) return 'round';
  return t.vibrateEvery > 0 && next % t.vibrateEvery === 0 ? 'interval' : 'tap';
}

/** Valid day keys with whole positive counts; only the newest DAILY_KEEP_DAYS days. */
function cleanDaily(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const days = Object.entries(raw as Record<string, unknown>)
    .filter(([d, n]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && typeof n === 'number' && Number.isFinite(n) && n > 0)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, DAILY_KEEP_DAYS);
  return Object.fromEntries(days.map(([d, n]) => [d, Math.floor(n as number)]));
}

/** Counts made between two days (inclusive). */
export function countsBetween(state: Pick<MisbahaState, 'daily'>, fromDay: string, toDay: string): number {
  return Object.entries(state.daily).reduce((sum, [d, n]) => (d >= fromDay && d <= toDay ? sum + n : sum), 0);
}

/** A new id that is not in the list. */
export function newTasbeehId(items: readonly Tasbeeh[], now: number): string {
  let id = `u${now.toString(36)}`;
  while (items.some((t) => t.id === id)) id += 'x';
  return id;
}

/** Reads typed digits (Western or Arabic-Indic) as a round size. */
export function parseTarget(text: string): number | null {
  const d = toWesternDigits(text).trim();
  if (!/^\d{1,5}$/.test(d)) return null;
  const n = Number(d);
  return n >= 1 && n <= MAX_TARGET ? n : null;
}
