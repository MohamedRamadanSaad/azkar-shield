/**
 * Reading the bundled Quran text, its mushaf pages and its three tafsirs
 * (assets/quran/quran.db, built by scripts/quran/build.mjs from the King Fahd
 * Complex's Madinah mushaf, word for word; the tafsirs from QuranEnc.com).
 *
 * The app reads it through this small interface, so screens and tests do not
 * depend on SQLite: App.tsx passes the database (services/quranDb.ts); the
 * tests and the screen gallery pass a few pages from scripts/quran/sample.json.
 */
import type { TafsirId } from '../data/quranMeta';
import type { SarfRow } from '../domain/sarf';

export interface AyahText {
  /** 0-based over the whole Quran. */
  readonly g: number;
  readonly sura: number;
  readonly aya: number;
  readonly page: number;
  readonly text: string;
  /** The basmala shown above the first ayah of a sura (empty otherwise). */
  readonly bismillah: string;
}

/** One line of a mushaf page, as the Complex sets it. */
export type MushafLine =
  /** A sura header, e.g. «سُورَةُ البَقَرَةِ». */
  | { readonly k: 'sura'; readonly s: number; readonly t: string; readonly w: number }
  /** The basmala under a sura header. */
  | { readonly k: 'bsm'; readonly t: string; readonly w: number }
  /**
   * Text: the line's pieces, each [ayah index, text]; an ayah's end mark (U+06DD
   * and its number) stays in its text for the font to draw. `w` is the line's
   * natural width in em of the Complex's font.
   */
  | {
      readonly k: 'txt';
      readonly p: readonly (readonly [number, string])[];
      readonly w: number;
      /** How the line is drawn: the same pieces with tatweels added (kashida), and its width; absent when not stretched. */
      readonly d?: readonly (readonly [number, string])[];
      readonly dw?: number;
      /**
       * «التجويد الملوّن»: for each drawn piece (of `d`, or of `p` when not stretched), the runs to colour,
       * [start, end, rule] over that piece's own text (rule: index into TAJWEED_RULES). Absent when nothing is coloured.
       */
      readonly j?: TajweedRuns;
    };

/** One line's tajweed runs, a list per drawn piece. */
export type TajweedRuns = readonly (readonly (readonly [number, number, number])[])[];

export interface QuranText {
  /** The ayahs asked for, in the order asked. */
  ayahs(gs: readonly number[]): Promise<AyahText[]>;
  /** The lines of one of the 604 pages (15, or 8 on the first two). */
  page(n: number): Promise<MushafLine[]>;
  /** One ayah's tafsir: التفسير الميسر unless another is asked for. Empty when the book says nothing of it (معاني الكلمات). */
  tafsir(g: number, source?: TafsirId): Promise<string>;
  /** One ayah's words with the Quranic Arabic Corpus's analysis («الصرف»), in order. */
  sarf(g: number): Promise<SarfRow[]>;
  /** The tajweed rules marked in one ayah (indexes into TAJWEED_RULES), in order; none when the ayah is not coloured. */
  tajweed(g: number): Promise<number[]>;
  /** «أحكام الآية»: each rule marked in one ayah with the number of places it is marked, in rule order. */
  tajweedCounts(g: number): Promise<(readonly [number, number])[]>;
  /**
   * One ayah's colours over its own text, [from, to, rule], for the ayah menu (Mohamed, 20 Dec); cut only
   * where the font draws the same letters (scripts/quran/ligature_safe.py). None when the ayah is not coloured.
   */
  tajweedRuns(g: number): Promise<readonly (readonly [number, number, number])[]>;
}

/** Rules listed once per place (repeated) to [rule, places], in rule order. */
export function countRules(rules: readonly number[]): (readonly [number, number])[] {
  const n = new Map<number, number>();
  for (const r of rules) n.set(r, (n.get(r) ?? 0) + 1);
  return [...n].sort((a, b) => a[0] - b[0]);
}

/** A source over pages already in memory (tests, the gallery). What it lacks comes back empty. */
export function memoryQuran(sample: {
  readonly ayahs: readonly (AyahText & { tafsir?: string; mokhtasar?: string; seraj?: string; sarf?: readonly { tokens: readonly number[]; segs: readonly (readonly string[])[] }[]; tajweed?: readonly number[]; tajweedRuns?: readonly (readonly [number, number, number])[] })[];
  readonly pages: readonly { readonly page: number; readonly lines: readonly MushafLine[] }[];
}): QuranText {
  const by = new Map(sample.ayahs.map((r) => [r.g, r]));
  const pages = new Map(sample.pages.map((p) => [p.page, p.lines]));
  return {
    ayahs: async (gs) => gs.map((g) => by.get(g)).filter((r): r is AyahText & { tafsir?: string } => !!r),
    page: async (n) => [...(pages.get(n) ?? [])],
    tafsir: async (g, source = 'muyassar') => {
      const r = by.get(g);
      return (source === 'mokhtasar' ? r?.mokhtasar : source === 'seraj' ? r?.seraj : r?.tafsir) ?? '';
    },
    sarf: async (g) => (by.get(g)?.sarf ?? []).map((r) => ({ tokens: [...r.tokens], segs: r.segs.map((s) => [s[0] ?? '', s[1] ?? '', s[2] ?? ''] as const) })),
    tajweed: async (g) => [...new Set(by.get(g)?.tajweed ?? [])],
    tajweedCounts: async (g) => countRules(by.get(g)?.tajweed ?? []),
    tajweedRuns: async (g) => by.get(g)?.tajweedRuns ?? [],
  };
}

export const noQuran: QuranText = { ayahs: async () => [], page: async () => [], tafsir: async () => '', sarf: async () => [], tajweed: async () => [], tajweedCounts: async () => [], tajweedRuns: async () => [] };
