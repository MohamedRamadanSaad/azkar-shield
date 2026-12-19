/**
 * «التجويد الملوّن» (تجريبي): the rules of the optional coloured layer on Hafs's pages.
 *
 * The data is cpfair/quran-tajweed (CC BY 4.0): automatic, found by decision trees, placed letter by
 * letter on the King Fahd Complex's text by scripts/quran/tajweed.py; an ayah it could not match is
 * left uncoloured. The order here is the rule number in the data (scripts/quran/tajweed.py RULES).
 *
 * Colours (Mohamed, 18 Dec, design أ, after «الالوان متقاربه جدا»): each rule its own clear colour;
 * the madds from dark red (6) to pink (natural), the ghunnah family in greens, ikhfa purple, iqlab sky,
 * qalqalah blue, idgham without ghunnah brown, letters not pronounced grey (#8A8A8A, darker than the first #A0A0A0 so it reads on the cream page: Islamic review, 18 Dec). Lighter on the dark page; there idgham with ghunnah is lime (#C0CA33), apart from the mint ghunnah (Quran review, 18 Dec).
 * Only the colour changes: the letters and their places are the Complex's.
 */
export const TAJWEED_RULES = [
  'madd_6',
  'madd_muttasil',
  'madd_munfasil',
  'madd_246',
  'madd_2',
  'ghunnah',
  'ikhfa',
  'ikhfa_shafawi',
  'iqlab',
  'idghaam_ghunnah',
  'idghaam_shafawi',
  'idghaam_no_ghunnah',
  'idghaam_mutajanisayn',
  'idghaam_mutaqaribayn',
  'qalqalah',
  'hamzat_wasl',
  'lam_shamsiyyah',
  'silent',
  /** Added by tajweed.py from the Complex's writing, not in cpfair's data (hafs-reviewer, 19 Dec). */
  'idghaam_mithlayn',
] as const;
export type TajweedRule = (typeof TAJWEED_RULES)[number];

/** One colour each, on the light page and on the dark one (in TAJWEED_RULES order). */
const LIGHT: Record<TajweedRule, string> = {
  madd_6: '#8B0000',
  madd_muttasil: '#E53935',
  madd_munfasil: '#FF6D00',
  madd_246: '#D4A000',
  madd_2: '#D81B9A',
  ghunnah: '#00B050',
  ikhfa: '#8E24AA',
  ikhfa_shafawi: '#8E24AA',
  iqlab: '#00A3E0',
  idghaam_ghunnah: '#1B5E20',
  idghaam_shafawi: '#1B5E20',
  idghaam_no_ghunnah: '#795548',
  idghaam_mutajanisayn: '#795548',
  idghaam_mutaqaribayn: '#795548',
  qalqalah: '#1A3FBF',
  hamzat_wasl: '#8A8A8A',
  lam_shamsiyyah: '#8A8A8A',
  silent: '#8A8A8A',
  idghaam_mithlayn: '#795548',
};
const DARK: Record<TajweedRule, string> = {
  madd_6: '#FF6B6B',
  madd_muttasil: '#FF8A80',
  madd_munfasil: '#FFAB40',
  madd_246: '#FFD54F',
  madd_2: '#F48FD0',
  ghunnah: '#69F0AE',
  ikhfa: '#CE93D8',
  ikhfa_shafawi: '#CE93D8',
  iqlab: '#4FC3F7',
  idghaam_ghunnah: '#C0CA33',
  idghaam_shafawi: '#C0CA33',
  idghaam_no_ghunnah: '#BCAAA4',
  idghaam_mutajanisayn: '#BCAAA4',
  idghaam_mutaqaribayn: '#BCAAA4',
  qalqalah: '#8C9EFF',
  hamzat_wasl: '#8A8A8A',
  lam_shamsiyyah: '#8A8A8A',
  silent: '#8A8A8A',
  idghaam_mithlayn: '#BCAAA4',
};

/** The colour of each rule number, for the page's theme. */
export const tajweedColors = (dark: boolean): readonly string[] => TAJWEED_RULES.map((r) => (dark ? DARK : LIGHT)[r]);

/** The colour key: one entry per colour, the rules sharing it together, in order (only those given, when given). */
export function tajweedKey(dark: boolean, only?: readonly number[]): { color: string; rules: TajweedRule[] }[] {
  const colors = tajweedColors(dark);
  const out: { color: string; rules: TajweedRule[] }[] = [];
  TAJWEED_RULES.forEach((r, i) => {
    if (only && !only.includes(i)) return;
    const at = out.find((e) => e.color === colors[i]);
    if (at) at.rules.push(r);
    else out.push({ color: colors[i], rules: [r] });
  });
  return out;
}

/** A word cut into what to draw plain and what to colour: [text, rule or -1]. */
export function tajweedPieces(text: string, runs: readonly (readonly [number, number, number])[] | undefined): readonly (readonly [string, number])[] {
  if (!runs || !runs.length) return [[text, -1]];
  const out: [string, number][] = [];
  let at = 0;
  for (const [s, e, r] of runs) {
    const from = Math.max(s, at);
    const to = Math.min(e, text.length);
    if (to <= from) continue;
    if (from > at) out.push([text.slice(at, from), -1]);
    out.push([text.slice(from, to), r]);
    at = to;
  }
  if (at < text.length) out.push([text.slice(at), -1]);
  return out;
}

const ZWJ = '\u200D';
/** Letters that join only to the letter before them (never to the next): alefs, dal, dhal, ra, zay, waw, ta marbuta. */
const RIGHT_ONLY = new Set('\u0622\u0623\u0624\u0625\u0627\u0629\u062F\u0630\u0631\u0632\u0648\u0671');
const NON_JOINING = new Set(['\u0621', ' ', '\u00A0', '\u06DD']);
const isMark = (ch: string) => /\p{Mn}/u.test(ch);
const isArabicLetter = (ch: string) => /[\u0620-\u064A\u0640\u066E-\u06D3\u06D5\u06FA-\u06FC\u08A0-\u08B4]/.test(ch);
/** The last base letter of a piece (its marks skipped). */
const lastBase = (t: string) => {
  for (let i = t.length - 1; i >= 0; i--) if (!isMark(t[i]) && t[i] !== ZWJ) return t[i];
  return '';
};
const firstBase = (t: string) => {
  for (const ch of t) if (!isMark(ch) && ch !== ZWJ) return ch;
  return '';
};

/**
 * Pieces that still join where a colour changes inside a word. Android shapes each coloured span of a
 * nested Text on its own (Mohamed's phone, 19 Dec: «الكلام ده الملت مقطعه», ٱلۡكِتَٰبُ drawn as
 * ٱلۡكِ تَٰ بُ), so at a cut between a letter that joins forward and one that joins back, a zero-width
 * joiner goes on both sides: each span then shapes its edge letters in their joined forms. Nothing is
 * added after a letter that never joins forward (alef, dal, ra, waw…) or before hamza, where the word
 * is cut in print too. The text itself is unchanged; the joiner draws nothing.
 */
export function joinedPieces(pieces: readonly (readonly [string, number])[]): readonly (readonly [string, number])[] {
  const out = pieces.map(([t, r]) => [t, r] as [string, number]);
  for (let i = 0; i + 1 < out.length; i++) {
    const a = lastBase(out[i][0]);
    const b = firstBase(out[i + 1][0]);
    if (!a || !b || !isArabicLetter(a) || !isArabicLetter(b)) continue;
    if (RIGHT_ONLY.has(a) || NON_JOINING.has(a) || NON_JOINING.has(b)) continue;
    out[i][0] += ZWJ;
    out[i + 1][0] = ZWJ + out[i + 1][0];
  }
  return out;
}
