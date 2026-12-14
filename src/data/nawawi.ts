/* «الأربعون النووية» in the encyclopedia (Mohamed, 14 Dec 2026).
 *
 * Without `other`: the encyclopedia's own entry whose «المصدر» is
 * "الأربعون النووية - n" (read from hadeethenc.com by scripts/hadeethenc/nawawi.py;
 * its API does not return that line).
 * With `other: true`: the encyclopedia has no entry taken from al-Nawawi's
 * book for that number, so the same hadith, by the same Companion, is shown
 * from the source the encyclopedia used (its wording may differ slightly).
 * The app says so on those hadiths. Matched by hand, 14 Dec 2026.
 */

export interface NawawiEntry {
  /** 1–42 al-Nawawi, 43–50 Ibn Rajab's additions. */
  readonly n: number;
  readonly id: number;
  /** The encyclopedia's entry comes from another source than al-Nawawi's book. */
  readonly other?: true;
}

export const NAWAWI: readonly NawawiEntry[] = [
  { n: 1, id: 66511 },
  { n: 2, id: 4563, other: true },
  { n: 3, id: 66512 },
  { n: 4, id: 66513 },
  { n: 5, id: 66514 },
  { n: 6, id: 66515 },
  { n: 7, id: 66516 },
  { n: 8, id: 4211, other: true },
  { n: 9, id: 66517 },
  { n: 10, id: 66518 },
  { n: 11, id: 66519 },
  { n: 12, id: 65255 },
  { n: 13, id: 66520 },
  { n: 14, id: 4714, other: true },
  { n: 15, id: 5437, other: true },
  { n: 16, id: 4709, other: true },
  { n: 17, id: 66521 },
  { n: 18, id: 4302 },
  { n: 19, id: 66522 },
  { n: 20, id: 66523 },
  { n: 21, id: 66524 },
  { n: 22, id: 66525 },
  { n: 23, id: 66526 },
  { n: 24, id: 4810, other: true },
  { n: 25, id: 4558, other: true },
  { n: 26, id: 66527 },
  { n: 27, id: 66540 },
  { n: 28, id: 66529 },
  { n: 29, id: 66530 },
  { n: 30, id: 66510 },
  { n: 31, id: 4307 },
  { n: 32, id: 66531 },
  { n: 33, id: 66532 },
  { n: 34, id: 65001, other: true },
  { n: 35, id: 4706, other: true },
  { n: 36, id: 4801, other: true },
  { n: 37, id: 66533 },
  { n: 38, id: 66534 },
  { n: 39, id: 4216 },
  { n: 40, id: 4704, other: true },
  { n: 41, id: 66535 },
  { n: 42, id: 5456, other: true },
  { n: 43, id: 5887, other: true },
  { n: 44, id: 4311 },
  { n: 45, id: 4556, other: true },
  { n: 46, id: 66536 },
  { n: 47, id: 4723 },
  { n: 48, id: 66537 },
  { n: 49, id: 66538 },
  { n: 50, id: 66541 },
];
