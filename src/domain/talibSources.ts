/**
 * «طالب العلم» from the app's own sections (Mohamed, 16 Dec, design أ): the Quran with its
 * التفسير الميسر, the Forty of an-Nawawi, Riyadh as-Salihin and the hadith encyclopedia, in the
 * app's order. The programme mixes them: a verse, then a hadith from one of the others in turn.
 *
 * Every item is a number in one space, so a hadith or verse taken stays taken across programmes
 * and the stored lists (items, a test's misses) need no new shape:
 * - an encyclopedia hadith keeps its id (the Forty are encyclopedia hadiths too);
 * - a Riyadh hadith is RIYADH_BASE + its number in the book;
 * - a verse is QURAN_BASE + its index over the whole Quran (0-based).
 */
import type { Hadith, HadithIndex } from './hadith';
import type { RiyadhPage } from './riyadh';
import { STAGE_SIZE, matnOf, prophetWords, rng } from './talib';
import { refOf } from './wird';

export const RIYADH_BASE = 20_000_000;
export const QURAN_BASE = 30_000_000;
export const MAX_ID = 40_000_000;

export type TalibKind = 'quran' | 'hadith' | 'riyadh';
export const kindOf = (id: number): TalibKind => (id >= QURAN_BASE ? 'quran' : id >= RIYADH_BASE ? 'riyadh' : 'hadith');
export const quranId = (g: number) => QURAN_BASE + g;
export const ayahOf = (id: number) => id - QURAN_BASE;
export const riyadhId = (n: number) => RIYADH_BASE + n;
export const riyadhNumber = (id: number) => id - RIYADH_BASE;

/** What the student picked besides the encyclopedia's topics (TalibState.chapters). */
export interface TalibSources {
  /** Juz numbers, 1–30. */
  readonly quran: readonly number[];
  /** Suras picked inside a juz (Mohamed, 26 Dec), each as suraKey(juz, sura); a juz taken whole is in `quran`. */
  readonly suras?: readonly number[];
  /** The Forty's halves: 1 = hadiths 1–20, 2 = 21–42. */
  readonly nawawi: readonly number[];
  /** Riyadh as-Salihin's books, by their place in RIYADH_BOOKS (ui/screens/RiyadhScreen). */
  readonly riyadh: readonly number[];
}

/** A sura within a juz (a long sura lies in several), as one number. */
export const suraKey = (juz: number, sura: number) => juz * 1000 + sura;
export const juzOfKey = (key: number) => Math.floor(key / 1000);
export const suraOfKey = (key: number) => key % 1000;

export const NO_SOURCES: TalibSources = { quran: [], suras: [], nawawi: [], riyadh: [] };

const ints = (v: unknown, min: number, max: number): number[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is number => Number.isInteger(x) && x >= min && x <= max))] : [];

export function cleanSources(raw: unknown): TalibSources {
  if (!raw || typeof raw !== 'object') return NO_SOURCES;
  const r = raw as Record<string, unknown>;
  const quran = ints(r.quran, 1, 30);
  const suras = ints(r.suras, 1001, 30114).filter((k) => suraOfKey(k) >= 1 && suraOfKey(k) <= 114 && !quran.includes(juzOfKey(k)));
  return { quran, suras, nawawi: ints(r.nawawi, 1, 2), riyadh: ints(r.riyadh, 0, 99) };
}

// ---------- the Quran ----------

/**
 * A juz's verses for understanding, in mushaf order, without the very short ones (by the mushaf's
 * width of each verse): the opening letters alone («الم») and the like, whose تفسير speaks of the
 * letters rather than a meaning to test.
 */
export function juzVerses(juz: number, starts: readonly number[], weight: (g: number) => number, groups: readonly number[] = []): number[] {
  const from = starts[juz - 1];
  const to = juz < 30 ? starts[juz] : 6236;
  const out: number[] = [];
  if (!groups.length) {
    for (let g = from; g < to; g++) if (weight(g) >= 12) out.push(g);
    return out;
  }
  // One lesson per group of التفسير الميسر (the verses it explains together), by its first verse.
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    if (g < from) continue;
    if (g >= to) break;
    const end = groups[i + 1] ?? 6236;
    let w = 0;
    for (let x = g; x < end; x++) w += weight(x);
    if (w >= 12) out.push(g);
  }
  return out;
}

/** The verses explained together with verse `g` (its group of التفسير الميسر): [from, to). */
export function groupOf(g: number, groups: readonly number[]): { from: number; to: number } {
  if (!groups.length) return { from: g, to: g + 1 };
  let lo = 0;
  let hi = groups.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (groups[mid] <= g) lo = mid;
    else hi = mid - 1;
  }
  return { from: groups[lo], to: groups[lo + 1] ?? 6236 };
}

// ---------- Riyadh as-Salihin ----------

/** «متفقٌ عليه», «رواه البخاري», «رواه مسلم» with what follows: the references the programme takes. */
const SOUND_REF = /(?:متف[َّ]?قٌ?\s*عليه|رواه\s+(?:البخاري|مسلم)[^«»]*)[.\s]*$/u;

/** A Riyadh hadith block's plain text: its pieces joined, marks dropped. */
type Block = RiyadhPage['b'][number];
const plain = (b: Block) => b.slice(1).map((x) => (typeof x === 'string' ? x : x[1])).join('');

export interface RiyadhSaying {
  readonly n: number;
  readonly lead: string;
  readonly matn: string;
  readonly ref: string;
}

/**
 * Riyadh's hadiths the programme takes: the Prophet's words ﷺ in al-Bukhari or Muslim (the data
 * has no grade per hadith; the book holds a few weak ones), by the same rules as the encyclopedia.
 */
export function riyadhSayings(pages: readonly RiyadhPage[]): Map<number, RiyadhSaying> {
  const out = new Map<number, RiyadhSaying>();
  for (const p of pages) {
    let k = 0;
    for (const b of p.b) {
      if (b[0] !== 'q') continue;
      const n = p.h?.[k++];
      if (n === undefined) continue;
      const text = plain(b).replace(/^\s*[\d/]+\s*[ـ-]+\s*(?:[^\s:«]+(?:\s[^\s:«]+)?:\s*)?/u, '');
      const ref = text.match(SOUND_REF)?.[0];
      if (!ref) continue;
      const w = prophetWords(text, SOUND_REF);
      if (w) out.set(n, { n, lead: w.lead, matn: w.matn, ref: ref.replace(/^[\s.]+|[\s.]+$/g, '') });
    }
  }
  return out;
}


// ---------- spreading the lessons over the whole sura or chapter ----------

/**
 * The lessons of one sura or chapter, in the order they are offered (Mohamed, 21 Dec: «لازم يكون
 * random بحيث يغطي كل السورة أو الباب بنسب متساوية من الأول والآخر … بس يكون مرتب»): taken in
 * rounds of `k`; each round splits what is left into `k` equal stretches by place and takes one
 * lesson at random from each, so the beginning, the middle and the end are reached alike; each
 * round is then given in the sura's or the book's order, going down it.
 */
export function spreadRounds<T>(items: readonly T[], k: number, r: () => number): T[] {
  let left = [...items];
  const out: T[] = [];
  while (left.length) {
    if (left.length <= k) {
      out.push(...left);
      break;
    }
    const n = left.length;
    const picked: number[] = [];
    for (let i = 0; i < k; i++) {
      const from = Math.floor((i * n) / k);
      const to = Math.floor(((i + 1) * n) / k);
      picked.push(from + Math.floor(r() * (to - from)));
    }
    const take = new Set(picked);
    out.push(...picked.map((i) => left[i]));
    left = left.filter((_, i) => !take.has(i));
  }
  return out;
}

/**
 * A round in no order (Mohamed, 26 Dec: «مرة من النص، مرة من الربع، مرة من الآخر، مرة من الأول»): the
 * same lessons, shuffled so that two neighbours in the book do not follow each other when the round
 * is long enough to keep them apart.
 */
export function mixRound<T>(round: readonly T[], r: () => number): T[] {
  let best = round.map((_, i) => i);
  let bestClose = Infinity;
  for (let attempt = 0; attempt < 24 && bestClose > 0; attempt++) {
    const order = round.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const close = order.filter((x, i) => i > 0 && Math.abs(x - order[i - 1]) < 2).length;
    if (close < bestClose) {
      best = order;
      bestClose = close;
    }
  }
  return best.map((i) => round[i]);
}

/** Each group spread in turn (a sura, a chapter, a book of Riyadh, a half of the Forty), every round of it in no order. */
export function spreadGroups<T>(groups: readonly (readonly T[])[], seed: number, k: number = STAGE_SIZE): T[] {
  const r = rng(seed);
  // The generator's first numbers are alike for seeds one apart: the four sources would move together.
  for (let i = 0; i < 12; i++) r();
  return groups.flatMap((g) => {
    const spread = spreadRounds(g, k, r);
    const out: T[] = [];
    for (let i = 0; i < spread.length; i += k) out.push(...mixRound(spread.slice(i, i + k), r));
    return out;
  });
}

/** The encyclopedia's offset from a programme's seed (poolOf uses the same). */
export const HADITH_SEED = 3;

/** A programme's own seed: the same lessons in the same order every day, another order in another programme. */
export function seedOf(programme: string): number {
  let h = 2166136261;
  for (let i = 0; i < programme.length; i++) h = Math.imul(h ^ programme.charCodeAt(i), 16777619);
  return h >>> 0 || 1;
}

// ---------- the pool ----------

export interface SourceData {
  readonly index: HadithIndex;
  /** The Forty, in order: encyclopedia ids. */
  readonly nawawi: readonly number[];
  readonly hadith: (id: number) => Hadith | undefined;
  readonly riyadh: () => Map<number, RiyadhSaying>;
  /** Riyadh's books (domain/riyadh riyadhBooks): their first and last hadith numbers. */
  readonly books: readonly { readonly first?: number; readonly last?: number }[];
  readonly juzVerses: (juz: number) => readonly number[];
}

/**
 * Each source's next ones. Each source is spread as ONE range from its beginning to its end: all the
 * chosen juz (from juz 30 down), all the chosen topics, all the chosen books of Riyadh, the chosen
 * halves of the Forty (Mohamed, 21 Dec 05:22: on 257 a juz of short suras still came sura after
 * sura, in order, because a sura of fewer than ten lessons was a round of its own). Every round of
 * ten reaches the whole range evenly, in no order (26 Dec). The order is made over the whole
 * source before what is learned is left out, so it stays the same from one day to the next.
 */
export function sourcePools(d: SourceData, chapters: readonly number[], src: TalibSources, done: ReadonlySet<number>, seed = seedOf('main')) {
  // A verse lesson is a group of التفسير الميسر. A lesson learned under the earlier copy's groups
  // (Tanzil's, before 17 Dec) may start a verse or two inside today's group: any learned verse
  // inside a group counts the group as learned, so it is not offered again.
  const learnedVerses = [...done].filter((id) => kindOf(id) === 'quran').map((id) => id - QURAN_BASE);
  const picked = new Set(src.suras ?? []);
  const verses = [...new Set([...src.quran, ...[...picked].map(juzOfKey)])]
    .sort((a, b) => b - a)
    .flatMap((j) => {
      const starts = d.juzVerses(j);
      const after = j < 30 ? (d.juzVerses(j + 1)[0] ?? 6236) : 6236;
      return starts
        .map((g, i) => ({ g, learned: learnedVerses.some((x) => x >= g && x < (starts[i + 1] ?? after)) }))
        .filter((v) => src.quran.includes(j) || picked.has(suraKey(j, refOf(v.g).sura)));
    });
  const quran = spreadGroups([verses], seed)
    .filter((v) => !v.learned)
    .map((v) => quranId(v.g))
    .filter((id) => !done.has(id));
  const fortyAll = d.nawawi.filter((id, i) => src.nawawi.includes(i < 20 ? 1 : 2) && !!d.hadith(id) && !!matnOf({ ...d.hadith(id)!, id }));
  const forty = spreadGroups([fortyAll], seed + 1).filter((id) => !done.has(id));
  const seen = new Set<number>(fortyAll);
  let riyadh: number[] = [];
  if (src.riyadh.length) {
    const sayings = d.riyadh();
    const nums = [...sayings.keys()].sort((a, b) => a - b);
    const books = src.riyadh.map((i) => d.books[i]).filter((b) => b?.first !== undefined && b.last !== undefined);
    riyadh = spreadGroups([books.flatMap((b) => nums.filter((n) => n >= b!.first! && n <= b!.last!))], seed + 2)
      .filter((n) => !done.has(riyadhId(n)))
      .map(riyadhId);
  }
  const byChapter: number[][] = [];
  for (const c of chapters) {
    const mine: number[] = [];
    for (const h of d.index.inCategory(c)) {
      if (seen.has(h.id)) continue;
      seen.add(h.id);
      if (matnOf(h)) mine.push(h.id);
    }
    byChapter.push(mine);
  }
  const hadith = spreadGroups([byChapter.flat()], seed + HADITH_SEED).filter((id) => !done.has(id));
  return { quran, nawawi: forty, riyadh, hadith };
}

export type PoolKey = 'quran' | 'nawawi' | 'riyadh' | 'hadith';
/** Which source a lesson came from (the Forty are encyclopedia hadiths, told apart by their list). */
export const poolKeyOf = (id: number, nawawi: readonly number[]): PoolKey => {
  const k = kindOf(id);
  return k === 'hadith' && nawawi.includes(id) ? 'nawawi' : k;
};

/**
 * The lessons to come: a verse, then a hadith, then a verse (Mohamed, 26 Dec: «يوم حديث ويوم آية»),
 * the hadith from each chosen book in turn. It goes on from what the programme already learned
 * (`learnt`, in order): the list is made again each day without the lessons learned, so starting it
 * from the first source gave a verse every day and the hadith never came.
 */
export function mixedPool(
  pools: Readonly<Record<PoolKey, readonly number[]>>,
  /**
   * The same hadith in two books (Riyadh and the encyclopedia, the Forty and the encyclopedia) is
   * taken once (Mohamed, 16 Dec: «ميتكررش في برنامج تاني»): `keyOf` names a hadith by its words,
   * and `taken` holds the names of those already learned.
   */
  keyOf?: (id: number) => string | null,
  taken: ReadonlySet<string> = new Set(),
  learnt: readonly PoolKey[] = [],
): number[] {
  const at: Record<PoolKey, number> = { quran: 0, nawawi: 0, riyadh: 0, hadith: 0 };
  // When each book was last used: the one waiting longest comes next.
  const used: Record<PoolKey, number> = { quran: -1, nawawi: -1, riyadh: -1, hadith: -1 };
  learnt.forEach((k, i) => (used[k] = i));
  let turn = learnt.length;
  let last: PoolKey | undefined = learnt[learnt.length - 1];
  const out: number[] = [];
  const seen = new Set<number>();
  const said = new Set(taken);
  /** The next one of a source not offered yet, or undefined at its end. */
  const take = (k: PoolKey): number | undefined => {
    while (at[k] < pools[k].length) {
      const id = pools[k][at[k]++];
      if (seen.has(id)) continue;
      const key = keyOf?.(id) ?? null;
      if (key !== null && said.has(key)) continue;
      seen.add(id);
      if (key !== null) said.add(key);
      return id;
    }
    return undefined;
  };
  for (;;) {
    const books = (['nawawi', 'riyadh', 'hadith'] as const).filter((k) => at[k] < pools[k].length).sort((a, b) => used[a] - used[b]);
    const order: PoolKey[] = last === 'quran' ? [...books, 'quran'] : ['quran', ...books];
    let found = false;
    for (const k of order) {
      const id = take(k);
      if (id === undefined) continue;
      out.push(id);
      used[k] = turn++;
      last = k;
      found = true;
      break;
    }
    if (!found) return out;
  }
}

/** A hadith's name by its words: its first letters without marks, so two books' copies meet. */
export function wordsKey(matn: string): string | null {
  const b = matn.replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^ء-ي]/g, '');
  return b.length >= 12 ? b.slice(0, 40) : null;
}
