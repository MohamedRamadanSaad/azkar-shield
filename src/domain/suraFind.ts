/**
 * Finding a sura by its name or number, shared by the index and the mushaf's search sheet.
 */
import { SURAS } from '../data/quranMeta';
import { toWesternDigits } from './arabic';

/** Western and Arabic-Indic digits to a number, or null when the text is not a number. */
export const toNumber = (s: string): number | null => {
  const w = toWesternDigits(s).trim();
  return /^\d+$/.test(w) ? Number(w) : null;
};

/** Arabic without marks, hamza forms folded and the article dropped, for matching. */
export const fold = (s: string): string =>
  s
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/^ال/, '')
    .toLowerCase()
    .replace(/^al[- ]?/, '')
    .replace(/[^a-z؀-ۿ]/g, '');

export type SuraEntry = (typeof SURAS)[number] & { readonly n: number };

export const ALL_SURAS: readonly SuraEntry[] = SURAS.map((s, i) => ({ ...s, n: i + 1 }));

/** The suras whose number is the query, or whose Arabic or transliterated name holds it. */
export function findSuras(query: string): readonly SuraEntry[] {
  if (!query.trim()) return ALL_SURAS;
  const n = toNumber(query);
  if (n !== null) return ALL_SURAS.filter((s) => s.n === n);
  const k = fold(query);
  if (!k) return [];
  return ALL_SURAS.filter((s) => fold(s.name).includes(k) || fold(s.tname).includes(k));
}

/** The juz (1–30) in which a sura begins, from the first ayah of each juz. */
export function juzOfAyah(juzStarts: readonly number[], g: number): number {
  let j = 1;
  for (let i = 0; i < juzStarts.length; i++) if (juzStarts[i] <= g) j = i + 1;
  return j;
}
