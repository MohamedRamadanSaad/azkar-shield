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

/**
 * A rule between two words («الحكم بين كلمتين», Mohamed 20 Dec, design أ): a nun sakina or tanween, a mim
 * sakina, a madd letter or a sakin letter at the end of one word, whose rule comes from the first letter of
 * the next («مِن دُونِي»: the ikhfa is the nun's, caused by the dal). The sheet then shows both words.
 */
export type PairRule =
  | 'ikhfa'
  | 'iqlab'
  | 'idghaam_ghunnah'
  | 'idghaam_no_ghunnah'
  | 'ikhfa_shafawi'
  | 'idghaam_shafawi'
  | 'madd_munfasil'
  | 'idghaam_mithlayn'
  | 'idghaam_mutajanisayn'
  | 'idghaam_mutaqaribayn';

/** The rules whose coloured run crosses the space between the two words (the nun and the mim). */
const ACROSS: readonly PairRule[] = ['ikhfa', 'iqlab', 'idghaam_ghunnah', 'idghaam_no_ghunnah', 'ikhfa_shafawi', 'idghaam_shafawi'];
/** The rules coloured on the first word's last letter alone, caused by the next word's first letter. */
const ON_LAST: readonly PairRule[] = ['madd_munfasil', 'idghaam_mithlayn', 'idghaam_mutajanisayn', 'idghaam_mutaqaribayn'];

export interface CrossPair {
  readonly rule: PairRule;
  /** The rule's index in TAJWEED_RULES (its colour). */
  readonly ruleIndex: number;
  /** The first of the two words, in the list given. */
  readonly first: number;
  /** The letter the rule is on (the nun, the mim, the madd letter, the sakin letter): [word 0|1, from, to) over the word's text. */
  readonly on: readonly [0 | 1, number, number];
  /** The letter that causes it (the next word's first letter): [word 0|1, from, to). */
  readonly cause: readonly [0 | 1, number, number];
  /** On a nun: 'nun'; on a tanween: 'tanween'; otherwise null. */
  readonly bearer: 'nun' | 'tanween' | 'mim' | 'letter' | null;
  /** The base letter the rule is on (for a tanween, the letter carrying it) and the cause letter. */
  readonly onLetter: string;
  readonly causeLetter: string;
  /** A pause sign stands between the two (one the reader may stop at): the rule is the reading on's. */
  readonly pause: boolean;
}

/**
 * The pause signs (ۖ ۗ ۘ ۙ ۚ ۛ ۜ). Across an optional one (ۖ ۗ ۙ ۚ ۛ) the rule stands when the reader goes
 * on, and the layer colours it, so the pair is shown with «وصلًا» and what stopping there does. Across
 * ۘ (a stop that must be made) or ۜ (Hafs's sakta, which keeps the two apart) there is no pair.
 */
const WAQF = /[\u06D6-\u06DC]/;
/** The pause marks at a word's end (after its last letter; ۜ inside «بَصۜۡطَةࣰ» is the small sin of the writing). */
const pauseAtEnd = (w: string) => w.slice(lastLetter(w) + 1);
const TANWEEN = /[\u064B-\u064D\u08F0-\u08F2]/;
/** The iqlab's tanween: a haraka followed by the small meem («عَلِيمُۢ»). */
const TANWEEN_IQLAB = /[\u064E-\u0650][\u06E2\u06ED]/;
/** A nun with no haraka or tanween after it. */
const NUN_SAKINA = /ن(?![\u064B-\u0651\u08F0-\u08F2])/;
const HAMZA = new Set('ءأإآؤئ');
const TATWEEL = '\u0640';
/** The letters that cause each rule across the space (the nun's, the tanween's and the mim's). */
const CAUSES: Partial<Record<PairRule, string>> = {
  ikhfa: 'تثجدذزسشصضطظفقك',
  iqlab: 'ب',
  idghaam_ghunnah: 'ينمو',
  idghaam_no_ghunnah: 'لر',
  ikhfa_shafawi: 'ب',
  idghaam_shafawi: 'م',
};
/** The index of the word's last tanween mark (for the iqlab's, its small meem), or -1. */
function tanweenAt(w: string): number {
  for (let k = w.length - 1; k >= 0; k--) {
    if (TANWEEN.test(w[k])) return k;
    if ((w[k] === '\u06E2' || w[k] === '\u06ED') && k > 0 && /[\u064E-\u0650]/.test(w[k - 1])) return k;
  }
  return -1;
}
/** The letter at `on`: a kashida carrying a hamza is the hamza. */
const letterAt = (w: string, on: number, end: number) =>
  w[on] === TATWEEL && w.slice(on, end).includes('\u0654') ? 'ء' : w[on];

const isBase = (ch: string) => !isMark(ch) && ch !== '\u0640' && ch !== '\u00A0' && ch !== ' ';
/** The word's own text: its ayah number set apart. */
const ownText = (w: string) => w.split('\u00A0\u06DD')[0];
/** [index of the word's first base letter, its end with its marks). */
function firstLetterSpan(w: string): readonly [number, number] | null {
  let i = 0;
  while (i < w.length && !isBase(w[i])) i++;
  if (i >= w.length) return null;
  let e = i + 1;
  while (e < w.length && isMark(w[e])) e++;
  return [i, e];
}
/** The index of the word's last base letter. */
function lastLetter(w: string): number {
  for (let i = w.length - 1; i >= 0; i--) if (isBase(w[i])) return i;
  return -1;
}

/**
 * The pair a word belongs to, if its rule is between it and the word before or after it in `words` (one
 * ayah's words, in order). The word's own first letter coloured by the word before comes first («دُونِي»
 * pressed: «مِن دُونِي»); otherwise its last letter's rule with the word after («مِن» pressed). Never across
 * an ayah's end, ۘ or ۜ.
 */
export function crossPair(words: readonly SheetWord[], at: number): CrossPair | null {
  return pairAt(words, at - 1) ?? pairAt(words, at);
}

/**
 * The word before words[at] when a necessary stop (ۘ) stands between them and words[at]'s first letter is
 * coloured by the reading on («مَثَلࣰاۘ يُضِلُّ»): the sheet says where that colour comes from (Hafs review).
 */
export function afterLazim(words: readonly SheetWord[], at: number): string | null {
  const a = words[at - 1];
  const b = words[at];
  if (!a || !b || a.text.includes('\u06DD')) return null;
  const w = ownText(a.text);
  if (!pauseAtEnd(w).includes('\u06D8')) return null;
  const head = firstLetterSpan(b.text);
  if (!head) return null;
  const coloured = (b.runs ?? []).some(([s, e, r]) => ACROSS.includes(TAJWEED_RULES[r] as PairRule) && s <= head[0] && e > head[0]);
  return coloured ? w.replace(/[\u06D6-\u06DC]/g, '') : null;
}

/** The rule between words[i] and words[i + 1], if any. */
export function pairAt(words: readonly SheetWord[], i: number): CrossPair | null {
  const a = words[i];
  const b = words[i + 1];
  if (!a || !b || a.text.includes('\u06DD') || !a.runs?.length) return null;
  const marks = pauseAtEnd(ownText(a.text));
  if (/[\u06D8\u06DC]/.test(marks)) return null;
  const pause = WAQF.test(marks);
  const w = ownText(a.text);
  const last = lastLetter(w);
  if (last < 0) return null;
  // A tanween with a seat after it («ـًا», «ـًى»): the rule is on the tanween, before its seat.
  let cutoff = last;
  const tail = w.slice(0, last).replace(/[^\p{M}]+$/u, '').slice(-3);
  if ((w[last] === 'ا' || w[last] === 'ى') && (TANWEEN.test(tail) || TANWEEN_IQLAB.test(tail))) {
    for (let k = last - 1; k >= 0; k--) if (isBase(w[k]) || w[k] === TATWEEL) { cutoff = k; break; }
  }
  // The alif with the round zero (U+0652 in the Complex's text, U+06DF in Unicode's) after a waw («قَالُوٓاْ», «عَصَواْ», «ٱلرِّبَوٰٓاْ»; Hafs re-review): it is not read, the
  // word ends on the letter before it. («أَنَا۠» has the oblong zero, and its alif is read when stopping.)
  if (w[last] === 'ا' && /[\u0652\u06DF]/.test(w.slice(last + 1))) {
    for (let k = last - 1; k >= 0; k--) if (isBase(w[k])) { cutoff = k; break; }
  }
  const head = firstLetterSpan(b.text);
  if (!head) return null;
  const causeLetter = b.text[head[0]];
  for (const [s, e, r] of a.runs) {
    const rule = TAJWEED_RULES[r] as PairRule | undefined;
    if (!rule || e <= cutoff || s > w.length) continue;
    const runIn = w.slice(s, Math.min(e, w.length));
    if (ACROSS.includes(rule)) {
      // The run crosses the space: the next word's first letter carries the same rule, or it is one of the
      // rule's letters and its colour is another's (a madd on «ذَٰ» in «مِن ذَٰلِكَ», Hafs review).
      const same = (b.runs ?? []).some(([s2, e2, r2]) => r2 === r && s2 <= head[0] && e2 > head[0]);
      if (!same && !CAUSES[rule]?.includes(causeLetter)) continue;
      const shafawi = rule === 'ikhfa_shafawi' || rule === 'idghaam_shafawi';
      // The tanween first (Islamic review, 20 Dec): a tanween on a nun («ثَمَنًا», «عَوَانٌ») is a tanween, not a
      // nun sakina; the iqlab's small meem after a haraka («عَلِيمُۢ») is a tanween too. A nun is sakina only
      // when no haraka or tanween follows it.
      const tanween = TANWEEN.test(runIn) || TANWEEN_IQLAB.test(runIn);
      const nun = NUN_SAKINA.test(runIn);
      const bearer = shafawi ? 'mim' : tanween ? 'tanween' : nun ? 'nun' : 'tanween';
      // The letter the rule is on: the nun or mim itself, or the letter carrying the tanween.
      let on = s;
      if (bearer === 'tanween') {
        // Under the letter carrying the tanween: before its seat («أَبَدَۢا»: the dal) and on the hamza's
        // kashida («شَيۡـࣰٔا»: the hamza, not the ya).
        const t = tanweenAt(w);
        const from = t >= 0 ? t : Math.min(e, w.length, cutoff + 1);
        for (let k = from - 1; k >= 0; k--) if (isBase(w[k]) || w[k] === TATWEEL) { on = k; break; }
      } else {
        let k = -1;
        for (let x = s; x < Math.min(e, w.length); x++) {
          if (w[x] !== (shafawi ? 'م' : 'ن')) continue;
          if (shafawi || NUN_SAKINA.test(w.slice(x, x + 3))) { k = x; break; }
        }
        on = k >= 0 ? k : s;
      }
      // By its letter alone only when the nun, the mim or the tanween ends the word («كُنتَ فِي» is the nun's
      // ikhfa before its own ta, not a pair).
      if (!same && on !== last && on !== cutoff) continue;
      if (!same && bearer === 'tanween' && tanweenAt(w) < 0) continue;
      let onEnd = on + 1;
      // Under the letter and its own marks, never under a small pause sign after it («عَيۡنًاۖ»).
      while (onEnd < w.length && isMark(w[onEnd]) && !WAQF.test(w[onEnd])) onEnd++;
      return { rule, ruleIndex: r, first: i, on: [0, on, onEnd], cause: [1, head[0], head[1]], bearer, onLetter: letterAt(w, on, onEnd), causeLetter, pause };
    }
    if (ON_LAST.includes(rule)) {
      if (rule === 'madd_munfasil' && !HAMZA.has(causeLetter)) continue;
      // The idgham of a sakin letter: the next word's first letter is doubled (its shadda).
      if (rule !== 'madd_munfasil' && !b.text.slice(head[0], head[1]).includes('\u0651')) continue;
      // The run's letter: a run starting on a mark (the small alif of «ٱلرِّبَوٰٓاْ») is on the letter carrying it;
      // never past the word's last read letter (the alif with the round zero is silent).
      let on = s;
      if (on < w.length && isMark(w[on])) while (on > 0 && !isBase(w[on])) on--;
      while (on < Math.min(e, w.length) && !isBase(w[on])) on++;
      if (on >= w.length || on > cutoff) continue;
      let onEnd = on + 1;
      // Under the letter and its own marks, never under a small pause sign after it («عَيۡنًاۖ»).
      while (onEnd < w.length && isMark(w[onEnd]) && !WAQF.test(w[onEnd])) onEnd++;
      return { rule, ruleIndex: r, first: i, on: [0, on, onEnd], cause: [1, head[0], head[1]], bearer: rule === 'madd_munfasil' ? null : 'letter', onLetter: w[on], causeLetter, pause };
    }
  }
  return null;
}

/** What the «السبب» line of a pair names: the two words, what the rule is on, and the letter names. */
export interface PairText {
  readonly w1: string;
  readonly w2: string;
  readonly bearer: CrossPair['bearer'];
  /** The name of the letter the rule is on (for a tanween, unused). */
  readonly on: string;
  /** The name of the letter that causes it. */
  readonly cause: string;
}
