/**
 * Marks and notes on ayahs («ملاحظاتي وعلاماتي»), kept on the device only.
 * An ayah is its 0-based index over the whole Quran (see domain/wird).
 */
import { TOTAL_AYAHS } from './wird';

export interface QuranNote {
  readonly g: number;
  readonly text: string;
  /** When it was last written, YYYY-MM-DD. */
  readonly at: string;
}

export const NOTE_MAX = 2000;
const MAX_ITEMS = 5000;

const isAyah = (g: unknown): g is number => typeof g === 'number' && Number.isInteger(g) && g >= 0 && g < TOTAL_AYAHS;

/** Sets or (with empty text) removes the note on an ayah; newest first. */
export function setNote(notes: readonly QuranNote[], g: number, text: string, at: string): QuranNote[] {
  const rest = notes.filter((n) => n.g !== g);
  const t = text.trim().slice(0, NOTE_MAX);
  return t ? [{ g, text: t, at }, ...rest] : rest;
}

export const noteOf = (notes: readonly QuranNote[], g: number) => notes.find((n) => n.g === g) ?? null;

/** Marks or unmarks an ayah; newest first. */
export function toggleMark(marks: readonly number[], g: number): number[] {
  return marks.includes(g) ? marks.filter((m) => m !== g) : [g, ...marks];
}

export function cleanNotes(raw: unknown): QuranNote[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const out: QuranNote[] = [];
  for (const n of raw as Partial<QuranNote>[]) {
    if (!n || !isAyah(n.g) || seen.has(n.g) || typeof n.text !== 'string' || !n.text.trim()) continue;
    seen.add(n.g);
    out.push({ g: n.g, text: n.text.trim().slice(0, NOTE_MAX), at: typeof n.at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(n.at) ? n.at : '2026-01-01' });
    if (out.length >= MAX_ITEMS) break;
  }
  return out;
}

export function cleanMarks(raw: unknown): number[] {
  return Array.isArray(raw) ? [...new Set(raw.filter(isAyah))].slice(0, MAX_ITEMS) : [];
}
