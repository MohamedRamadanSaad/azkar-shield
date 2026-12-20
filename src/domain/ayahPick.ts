/**
 * «اختيار آية محددة» (Mohamed, 2 Dec): a sura's ajza, each with its ahzab, each with its
 * four quarters and the ayah each starts at in the sura; and where any one ayah lies.
 * All from the Madinah mushaf's divisions in data/quranMeta. Ayahs are global
 * indexes (g, 0 = al-Fatiha 1).
 */
import { JUZ_STARTS, PAGE_STARTS, QUARTER_STARTS, SURAS } from '../data/quranMeta';
import { toWesternDigits } from './arabic';

/** 1-based number of the division whose start is the last one at or before g. */
function numberIn(starts: readonly number[], g: number): number {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= g) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

export interface AyahPlace {
  readonly g: number;
  /** 0-based sura index and the ayah's number in it. */
  readonly sura: number;
  readonly aya: number;
  readonly juz: number;
  readonly hizb: number;
  /** 1 … 4: the quarter of its hizb. */
  readonly rub: 1 | 2 | 3 | 4;
  /** 1 … 240: the quarter in the whole mushaf. */
  readonly quarter: number;
  readonly page: number;
}

export function ayahPlace(g: number): AyahPlace {
  const sura =
    numberIn(
      SURAS.map((s) => s.start),
      g,
    ) - 1;
  const quarter = numberIn(QUARTER_STARTS, g);
  return {
    g,
    sura,
    aya: g - SURAS[sura].start + 1,
    juz: numberIn(JUZ_STARTS, g),
    hizb: Math.ceil(quarter / 4),
    rub: (((quarter - 1) % 4) + 1) as 1 | 2 | 3 | 4,
    quarter,
    page: numberIn(PAGE_STARTS, g),
  };
}

export interface PickRub {
  readonly quarter: number;
  readonly rub: 1 | 2 | 3 | 4;
  /** Where it starts in this sura (its own start, or the sura's first ayah). */
  readonly g: number;
  readonly aya: number;
  readonly page: number;
}
export interface PickHizb {
  readonly hizb: number;
  readonly g: number;
  readonly aya: number;
  readonly rubs: readonly PickRub[];
}
export interface PickJuz {
  readonly juz: number;
  readonly g: number;
  readonly aya: number;
  readonly hizbs: readonly PickHizb[];
}

/** The ajza, ahzab and quarters a sura runs through, in order, each from where it starts in the sura. */
export function suraDivisions(sura: number): PickJuz[] {
  const s = SURAS[sura];
  const first = s.start;
  const last = s.start + s.ayas - 1;
  const out: { juz: number; g: number; aya: number; hizbs: { hizb: number; g: number; aya: number; rubs: PickRub[] }[] }[] = [];
  for (let q = numberIn(QUARTER_STARTS, first); q <= numberIn(QUARTER_STARTS, last); q++) {
    const g = Math.max(QUARTER_STARTS[q - 1], first);
    const p = ayahPlace(g);
    const rub: PickRub = { quarter: q, rub: p.rub, g, aya: p.aya, page: p.page };
    let juz = out[out.length - 1];
    if (!juz || juz.juz !== p.juz) out.push((juz = { juz: p.juz, g, aya: p.aya, hizbs: [] }));
    let hizb = juz.hizbs[juz.hizbs.length - 1];
    if (!hizb || hizb.hizb !== p.hizb) juz.hizbs.push((hizb = { hizb: p.hizb, g, aya: p.aya, rubs: [] }));
    hizb.rubs.push(rub);
  }
  return out;
}

/** The ayah a typed number names in the sura (Western or Arabic-Indic digits), or null. */
export function ayahByNumber(sura: number, typed: string): number | null {
  const w = toWesternDigits(typed).trim();
  if (!/^\d{1,3}$/.test(w)) return null;
  const n = Number(w);
  return n >= 1 && n <= SURAS[sura].ayas ? SURAS[sura].start + n - 1 : null;
}

/** Arabic without marks, alif or letter-form differences, to find a word however it is typed. For matching only. */
export function foldArabic(s: string): string {
  return s
    .normalize('NFC')
    // ٱلصَّلَوٰةَ، ٱلزَّكَوٰةَ، ٱلۡحَيَوٰةِ: a waw carrying a small alif reads as alif (الصلاة، الزكاة، الحياة).
    .replace(/و[\u064B-\u065F]*\u0670/g, 'ا')
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭ࣓-ࣿـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    // The mushaf often writes a long a with a small alif over the letter (ٱلۡكِتَٰبُ, إِلَٰهَ), dropped
    // above; so alif is dropped everywhere, and «الكتاب» or «إله» typed today still match.
    .replace(/ا/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
