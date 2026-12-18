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
