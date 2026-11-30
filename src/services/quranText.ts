/**
 * Reading the bundled Quran text and التفسير الميسر (assets/quran/quran.db,
 * built by scripts/quran/build.mjs from the Tanzil files, word for word).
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

export interface QuranText {
  /** The ayahs asked for, in the order asked. */
  ayahs(gs: readonly number[]): Promise<AyahText[]>;
  /** التفسير الميسر of one ayah. */
  tafsir(g: number): Promise<string>;
}

/** A source over rows already in memory (tests, the gallery). Ayahs it lacks come back empty. */
export function memoryQuran(rows: readonly (AyahText & { tafsir?: string })[]): QuranText {
  const by = new Map(rows.map((r) => [r.g, r]));
  return {
    ayahs: async (gs) => gs.map((g) => by.get(g)).filter((r): r is AyahText & { tafsir?: string } => !!r),
    tafsir: async (g) => by.get(g)?.tafsir ?? '',
  };
}

export const noQuran: QuranText = { ayahs: async () => [], tafsir: async () => '' };
