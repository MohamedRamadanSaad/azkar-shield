/**
 * «طالب العلم» from the app's own sections (Mohamed, 16 Dec, design أ): the Quran with its
 * التفسير الميسر, the Forty of an-Nawawi, Riyadh as-Salihin and the hadith encyclopedia, in the
 * app's order. A stage mixes them, one from each in turn.
 *
 * Every item is a number in one space, so a hadith or verse taken stays taken across programmes
 * and the stored lists (items, a test's misses) need no new shape:
 * - an encyclopedia hadith keeps its id (the Forty are encyclopedia hadiths too);
 * - a Riyadh hadith is RIYADH_BASE + its number in the book;
 * - a verse is QURAN_BASE + its index over the whole Quran (0-based).
 */
import type { Hadith, HadithIndex } from './hadith';
import type { RiyadhPage } from './riyadh';
import { matnOf, prophetWords, wordsOf } from './talib';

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
  /** The Forty's halves: 1 = hadiths 1–20, 2 = 21–42. */
  readonly nawawi: readonly number[];
  /** Riyadh as-Salihin's books, by their place in RIYADH_BOOKS (ui/screens/RiyadhScreen). */
  readonly riyadh: readonly number[];
}

export const NO_SOURCES: TalibSources = { quran: [], nawawi: [], riyadh: [] };

const ints = (v: unknown, min: number, max: number): number[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is number => Number.isInteger(x) && x >= min && x <= max))] : [];

export function cleanSources(raw: unknown): TalibSources {
  if (!raw || typeof raw !== 'object') return NO_SOURCES;
  const r = raw as Record<string, unknown>;
  return { quran: ints(r.quran, 1, 30), nawawi: ints(r.nawawi, 1, 2), riyadh: ints(r.riyadh, 0, 99) };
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

/** Each source's next ones, shortest first for sayings, mushaf order for verses (juz 30 first). */
export function sourcePools(d: SourceData, chapters: readonly number[], src: TalibSources, done: ReadonlySet<number>) {
  // A verse lesson is a group of التفسير الميسر. A lesson learned under the earlier copy's groups
  // (Tanzil's, before 17 Dec) may start a verse or two inside today's group: any learned verse
  // inside a group counts the group as learned, so it is not offered again.
  const learnedVerses = [...done].filter((id) => kindOf(id) === 'quran').map((id) => id - QURAN_BASE);
  const quran = [...src.quran]
    .sort((a, b) => b - a)
    .flatMap((j) => {
      const starts = d.juzVerses(j);
      const after = j < 30 ? (d.juzVerses(j + 1)[0] ?? 6236) : 6236;
      return starts.filter((g, i) => !learnedVerses.some((x) => x >= g && x < (starts[i + 1] ?? after))).map(quranId);
    })
    .filter((id) => !done.has(id));
  const forty = d.nawawi.filter((id, i) => src.nawawi.includes(i < 20 ? 1 : 2) && !done.has(id) && !!d.hadith(id) && !!matnOf({ ...d.hadith(id)!, id }));
  const seen = new Set<number>(forty);
  const riyadh: number[] = [];
  if (src.riyadh.length) {
    const sayings = d.riyadh();
    const picked = src.riyadh.map((i) => d.books[i]).filter((b) => b?.first !== undefined && b.last !== undefined);
    const nums = [...sayings.keys()].filter((n) => picked.some((b) => n >= b!.first! && n <= b!.last!) && !done.has(riyadhId(n)));
    riyadh.push(...nums.sort((a, b) => wordsOf(sayings.get(a)!.matn).length - wordsOf(sayings.get(b)!.matn).length || a - b).map(riyadhId));
  }
  const hadith: number[] = [];
  const out: { id: number; n: number }[] = [];
  for (const c of chapters)
    for (const h of d.index.inCategory(c)) {
      if (seen.has(h.id) || done.has(h.id)) continue;
      seen.add(h.id);
      const m = matnOf(h);
      if (m) out.push({ id: h.id, n: wordsOf(m).length });
    }
  hadith.push(...out.sort((a, b) => a.n - b.n || a.id - b.id).map((x) => x.id));
  return { quran, nawawi: forty, riyadh, hadith };
}

/** One from each chosen source in turn, in the app's order: a verse, then the Forty, Riyadh, the encyclopedia. */
export function mixedPool(
  pools: { readonly quran: readonly number[]; readonly nawawi: readonly number[]; readonly riyadh: readonly number[]; readonly hadith: readonly number[] },
  /**
   * The same hadith in two books (Riyadh and the encyclopedia, the Forty and the encyclopedia) is
   * taken once (Mohamed, 16 Dec: «ميتكررش في برنامج تاني»): `keyOf` names a hadith by its words,
   * and `taken` holds the names of those already learned.
   */
  keyOf?: (id: number) => string | null,
  taken: ReadonlySet<string> = new Set(),
): number[] {
  const lists = [pools.quran, pools.nawawi, pools.riyadh, pools.hadith].filter((l) => l.length);
  const out: number[] = [];
  const seen = new Set<number>();
  const said = new Set(taken);
  for (let i = 0; lists.some((l) => i < l.length); i++)
    for (const l of lists) {
      const id = l[i];
      if (id === undefined || seen.has(id)) continue;
      seen.add(id);
      const key = keyOf?.(id) ?? null;
      if (key !== null) {
        if (said.has(key)) continue;
        said.add(key);
      }
      out.push(id);
    }
  return out;
}

/** A hadith's name by its words: its first letters without marks, so two books' copies meet. */
export function wordsKey(matn: string): string | null {
  const b = matn.replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^ء-ي]/g, '');
  return b.length >= 12 ? b.slice(0, 40) : null;
}
