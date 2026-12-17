/**
 * «الصرف» in the ayah sheet (design ب, Mohamed 17 Dec): each word of the ayah with its part of
 * speech, root, lemma, case and form, from the Quranic Arabic Corpus (University of Leeds, v0.4).
 *
 * The corpus is stored as published (assets/quran/quran.db, table sarf): each row is one word of
 * the Complex's text (or two, where the two texts split a word differently) with the corpus's
 * segments, [form, tag, features]. This file only reads those fields. The corpus writes its forms,
 * roots and lemmas in its Buckwalter letters, read here into Arabic letters; the word itself is
 * always shown from the Complex's text, never from the corpus.
 */

/** One corpus segment: its form (Buckwalter), its tag (N, V, P, …) and its features, as in the file. */
export type SarfSeg = readonly [form: string, tag: string, features: string];

/** One row of the sheet: which words of the ayah text (indices over its space-separated tokens), and their segments. */
export interface SarfRow {
  readonly tokens: readonly number[];
  readonly segs: readonly SarfSeg[];
}

/** The corpus's Buckwalter letters (its documentation's table, with its Quranic marks). */
const BW: Record<string, string> = {
  "'": 'ء', '>': 'أ', '&': 'ؤ', '<': 'إ', '}': 'ئ', A: 'ا', b: 'ب', p: 'ة', t: 'ت', v: 'ث', j: 'ج', H: 'ح', x: 'خ', d: 'د', '*': 'ذ', r: 'ر', z: 'ز', s: 'س', $: 'ش',
  S: 'ص', D: 'ض', T: 'ط', Z: 'ظ', E: 'ع', g: 'غ', _: 'ـ', f: 'ف', q: 'ق', k: 'ك', l: 'ل', m: 'م', n: 'ن', h: 'ه', w: 'و', Y: 'ى', y: 'ي', F: 'ً', N: 'ٌ', K: 'ٍ',
  a: 'َ', u: 'ُ', i: 'ِ', '~': 'ّ', o: 'ْ', '^': 'ٓ', '#': 'ٔ', '`': 'ٰ', '{': 'ٱ',
  // The corpus's extended Quranic marks (Quran review, 17 Dec).
  ':': '\u06DC', '@': '\u06DF', '"': '\u06E0', '[': '\u06E2', ';': '\u06E3', ',': '\u06E5', '.': '\u06E6', '!': '\u06E8', '-': '\u06EA', '+': '\u06EB', '%': '\u06EC', ']': '\u06ED',
};

/** Arabic letters for the corpus's Buckwalter text (a homograph number such as «2» is left out). */
export const fromBuckwalter = (s: string) => [...s].map((c) => BW[c] ?? '').join('');

export type SarfCase = 'NOM' | 'ACC' | 'GEN';
export type SarfMood = 'SUBJ' | 'JUS';
export type SarfAspect = 'PERF' | 'IMPF' | 'IMPV';
export type SarfDerivation = 'ACT_PCPL' | 'PASS_PCPL' | 'VN';

/** What a row says, read from its segments' features. */
export interface SarfWord {
  /** Every segment's tag, in order (prefixes, the stem, suffixes): DET for «ال», PRON for an attached pronoun. */
  readonly parts: readonly string[];
  /** The stems' tags: usually one; two where one row holds two corpus words, or one word has two stems (فَإِنَّمَآ). */
  readonly kinds: readonly string[];
  /** The root's letters, spaced («ح م د»). */
  readonly root?: string;
  /** The lemma, in Arabic letters. */
  readonly lemma?: string;
  readonly caseOf?: SarfCase;
  /**
   * For a verb in the imperfect: its mood, only where the corpus marks it (subjunctive or jussive).
   * The corpus leaves the indicative unmarked, and an imperfect with the nūn of emphasis or of the
   * feminine plural is indeclinable: nothing is inferred (Islamic review, 17 Dec).
   */
  readonly mood?: SarfMood;
  /** The person (1, 2, 3), with gender and number. For «1P» the number is not shown: it is the speaker with others, or the speaker exalting Himself (نون العظمة). */
  readonly person?: '1' | '1P' | '2' | '3';
  /** The word is لفظ الجلالة: its kind is named so, and no root is shown (scholars differ on whether it is derived). */
  readonly allah?: boolean;
  readonly aspect?: SarfAspect;
  readonly passive?: boolean;
  readonly derivation?: SarfDerivation;
  readonly gender?: 'M' | 'F';
  readonly number?: 'S' | 'D' | 'P';
}

const PGN = /^([123])?([MF])?([SDP])?$/;

export function readSarf(row: SarfRow): SarfWord {
  const stems = row.segs.filter((s) => s[2].startsWith('STEM'));
  const main = stems[0];
  const feats = main ? main[2].split('|') : [];
  const value = (key: string) => feats.find((f) => f.startsWith(`${key}:`))?.slice(key.length + 1);
  const has = (f: string) => feats.includes(f);
  const out: { -readonly [K in keyof SarfWord]: SarfWord[K] } = {
    parts: row.segs.map((s) => s[1]),
    kinds: stems.map((s) => s[1]),
  };
  const lemma = value('LEM');
  if (lemma) out.lemma = fromBuckwalter(lemma);
  if (lemma === '{ll~ah' && main?.[1] === 'PN') out.allah = true;
  // The corpus writes a hamza radical «A»: a root is shown with «أ» (display only; Quran review, 17 Dec).
  const root = value('ROOT');
  if (root && !out.allah) out.root = [...root].map((c) => (c === 'A' ? 'أ' : fromBuckwalter(c))).join(' ');
  const c = (['NOM', 'ACC', 'GEN'] as const).find(has);
  if (c) out.caseOf = c;
  const aspect = (['PERF', 'IMPF', 'IMPV'] as const).find(has);
  if (aspect) out.aspect = aspect;
  const m = value('MOOD');
  if (aspect === 'IMPF' && (m === 'SUBJ' || m === 'JUS')) out.mood = m;
  if (has('PASS') && main?.[1] === 'V') out.passive = true;
  if (has('PCPL')) out.derivation = has('PASS') ? 'PASS_PCPL' : 'ACT_PCPL';
  else if (has('VN')) out.derivation = 'VN';
  const pgn = feats.find((f) => f && PGN.test(f) && /[MFSDP]/.test(f));
  if (pgn) {
    const [, p, g, n] = PGN.exec(pgn) ?? [];
    if (p === '1' || p === '2' || p === '3') out.person = p === '1' && n === 'P' ? '1P' : p;
    if (g === 'M' || g === 'F') out.gender = g;
    if ((n === 'S' || n === 'D' || n === 'P') && !(p === '1' && n === 'P')) out.number = n;
  }
  return out;
}

/** The words of a row as the Complex writes them, joined by a space («بَعۡدَ مَا»). */
export const rowWords = (ayahText: string, row: SarfRow) => {
  const tokens = ayahText.split(' ');
  return row.tokens.map((i) => tokens[i] ?? '').join(' ');
};
