/**
 * «تجويد الكلمة» (design أ, Mohamed 19 Dec): what the word sheet shows for one or two words a reader
 * long-presses on the coloured mushaf — the rules on their letters (from the layer's runs), the clear
 * pronunciations the layer does not colour (izhar, found from the Complex's own marks: the visible sukun on
 * nun and mim, the stacked tanween, the sukun on the article's lam), and the hand-written notes on Hafs's
 * particular words and the openings of the suras.
 */
import { SURAS, TAJWEED_UNMATCHED } from '../data/quranMeta';
import { INFO_ORDER, type InfoKey, type MatnRef } from '../data/tajweedInfo';
import { JAZARIYYA, TUHFA } from '../data/tajweedMatn';
import { FAWATIH, WORD_NOTES, type FatihaKey, type NoteKey } from '../data/tajweedNotes';
import { TAJWEED_RULES } from './tajweed';

/** A word's letters without marks: ٱ as ا, no tatweel (how notes name their words). */
export const bareWord = (w: string) => w.replace(/[^\u0621-\u063A\u0641-\u064A\u0671]/g, '').replace(/ٱ/g, 'ا');

export interface SheetWord {
  readonly text: string;
  readonly runs?: readonly (readonly [number, number, number])[];
}

/** The sura and ayah of an ayah's index (0-based over the mushaf). */
export function suraAyahOf(g: number): readonly [number, number] {
  let s = 0;
  while (s + 1 < SURAS.length && SURAS[s + 1].start <= g) s++;
  return [s + 1, g - SURAS[s].start + 1];
}

const SUKUN = '\u06E1';
const THROAT = new Set('ءأإؤئهعحغخ');
const STACKED_TANWEEN = new Set('\u064B\u064C\u064D');
const isMark = (ch: string) => /\p{M}/u.test(ch);
/** The first letter of a word (its marks and a leading space skipped). */
const firstLetter = (w: string | undefined) => {
  for (const ch of w ?? '') if (!isMark(ch) && ch !== '\u00A0' && ch !== ' ' && ch !== '\u0640') return ch;
  return '';
};
/** The next letter after index i in w, else the next word's first letter. */
const letterAfter = (w: string, i: number, next: string | undefined) => {
  for (let k = i + 1; k < w.length; k++) if (!isMark(w[k]) && w[k] !== '\u0640') return w[k] === '\u00A0' || w[k] === ' ' ? firstLetter(next) : w[k];
  return firstLetter(next);
};

/** Izhar the Complex marks in a word (with the word after it, for a rule across the two). */
export function izharIn(word: string, next?: string): InfoKey[] {
  const out = new Set<InfoKey>();
  const w = word.split('\u00A0\u06DD')[0];
  const nextWord = word.includes('\u06DD') ? undefined : next;
  for (let i = 0; i < w.length; i++) {
    const ch = w[i];
    if (ch === 'ن' && w[i + 1] === SUKUN && THROAT.has(letterAfter(w, i + 1, nextWord))) out.add('izhar_halqi');
    if (STACKED_TANWEEN.has(w[i]) && nextWord && THROAT.has(firstLetter(nextWord)) && /^[\p{M}اى]*$/u.test(w.slice(i + 1))) out.add('izhar_halqi');
    if (ch === 'م' && w[i + 1] === SUKUN) {
      const after = letterAfter(w, i + 1, nextWord);
      if (after && after !== 'م' && after !== 'ب') out.add('izhar_shafawi');
    }
    if (ch === 'ل' && w[i - 1] === 'ٱ' && w[i + 1] === SUKUN) out.add('lam_qamariyya');
  }
  return [...out];
}

/** The rules of the chosen words, in the sheet's order: the coloured ones, then the izhar found. */
export function wordRules(words: readonly SheetWord[], next?: SheetWord): InfoKey[] {
  const found = new Set<InfoKey>();
  for (const w of words) for (const [, , r] of w.runs ?? []) if (TAJWEED_RULES[r]) found.add(TAJWEED_RULES[r]);
  words.forEach((w, i) => izharIn(w.text, (words[i + 1] ?? next)?.text).forEach((k) => found.add(k)));
  return INFO_ORDER.filter((k) => found.has(k));
}

export interface SheetNotes {
  readonly notes: readonly NoteKey[];
  /** The opening of a sura, when the words are its letters. */
  readonly fatiha: FatihaKey | null;
  /** The ayah is one the layer could not colour. */
  readonly uncoloured: boolean;
}

/** The openings' letters as words, without marks. */
const OPENINGS = new Set(['الم', 'المص', 'الر', 'المر', 'كهيعص', 'طه', 'طسم', 'طس', 'يس', 'ص', 'حم', 'عسق', 'ق', 'ن']);

/** The hand-written notes for the chosen words of ayah g. */
export function sheetNotes(g: number, words: readonly SheetWord[]): SheetNotes {
  const [s, a] = suraAyahOf(g);
  const bares = words.map((w) => bareWord(w.text.split('\u00A0\u06DD')[0]));
  const notes = new Set<NoteKey>();
  for (const n of WORD_NOTES) if (n.s === s && n.a === a && bares.includes(n.w)) notes.add(n.key);
  if (words.some((w) => w.text.includes('\u06E0'))) notes.add('alifZero');
  const opening = (a === 1 || (s === 42 && a === 2)) && FAWATIH[s] && bares.some((b) => OPENINGS.has(b)) ? FAWATIH[s] : null;
  return { notes: [...notes], fatiha: opening ?? null, uncoloured: TAJWEED_UNMATCHED.includes(g) };
}

/** A verse of the two poems: [first half, second half], or null for a number outside the poem. */
export function matnVerse(ref: MatnRef): readonly [string, string] | null {
  const v = (ref.book === 'tuhfa' ? TUHFA : JAZARIYYA)[ref.n - 1];
  return v ? [v[0], v[1]] : null;
}
