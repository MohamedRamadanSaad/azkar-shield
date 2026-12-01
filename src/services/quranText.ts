/**
 * Reading the bundled Quran text, its mushaf pages and التفسير الميسر
 * (assets/quran/quran.db, built by scripts/quran/build.mjs from the King Fahd
 * Complex's Madinah mushaf, word for word).
 *
 * The app reads it through this small interface, so screens and tests do not
 * depend on SQLite: App.tsx passes the database (services/quranDb.ts); the
 * tests and the screen gallery pass a few pages from scripts/quran/sample.json.
 */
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
    };

export interface QuranText {
  /** The ayahs asked for, in the order asked. */
  ayahs(gs: readonly number[]): Promise<AyahText[]>;
  /** The lines of one of the 604 pages (15, or 8 on the first two). */
  page(n: number): Promise<MushafLine[]>;
  /** التفسير الميسر of one ayah. */
  tafsir(g: number): Promise<string>;
}

/** A source over pages already in memory (tests, the gallery). What it lacks comes back empty. */
export function memoryQuran(sample: {
  readonly ayahs: readonly (AyahText & { tafsir?: string })[];
  readonly pages: readonly { readonly page: number; readonly lines: readonly MushafLine[] }[];
}): QuranText {
  const by = new Map(sample.ayahs.map((r) => [r.g, r]));
  const pages = new Map(sample.pages.map((p) => [p.page, p.lines]));
  return {
    ayahs: async (gs) => gs.map((g) => by.get(g)).filter((r): r is AyahText & { tafsir?: string } => !!r),
    page: async (n) => [...(pages.get(n) ?? [])],
    tafsir: async (g) => by.get(g)?.tafsir ?? '',
  };
}

export const noQuran: QuranText = { ayahs: async () => [], page: async () => [], tafsir: async () => '' };
