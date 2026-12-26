/**
 * Small helpers shared by the wird and Quran screens: sura names in the
 * interface language, the ayah-number mark, and dates from wird day keys.
 */
import { SURAS, TAFSIRS, type TafsirId } from '../data/quranMeta';
import { isRtl, type Lang } from '../domain/types';
import { describe, refOf, type Portion, type PortionInfo } from '../domain/wird';
import { fmt } from '../i18n/format';
import type { Strings } from '../i18n/strings';

/**
 * The line under a tafsir, as QuranEnc asks (17 Dec): the book, its publisher, the version and
 * QuranEnc.com; with the book's page there, where errors are reported.
 */
export function tafsirCredit(id: TafsirId, t: Strings, lang: Lang): { text: string; url: string } {
  const info = TAFSIRS.find((x) => x.id === id) ?? TAFSIRS[0];
  const named = t.wird.sheet.books[info.id];
  return { text: t.wird.sheet.credit(named.name, named.by, tafsirVersion(info.version, lang)), url: info.url };
}

/**
 * A version number as QuranEnc writes it, «1.0.1», in Latin digits in every language: in Arabic
 * digits the zeros are dots and it reads as a fraction (Quran review, 17 Dec). Kept as one piece
 * inside Arabic text.
 */
export const tafsirVersion = (v: string, lang: Lang) => (isRtl(lang) ? `\u2066${v}\u2069` : v);

/** Arabic name in Arabic, the Latin transliteration in other languages. */
export const suraName = (sura: number, lang: Lang) => (isRtl(lang) ? SURAS[sura - 1].name : SURAS[sura - 1].tname);

/** The end-of-ayah sign with its number (U+06DD and Arabic-Indic digits), as the Complex writes it; its font draws the medallion. */
export const ayahMark = (aya: number) => `\u00a0\u06dd${fmt('ar').num(aya)}`;

/** A Date at local noon of a YYYY-MM-DD key (noon keeps it on that date across DST). */
export const keyDate = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

export const refLabel = (g: number, t: Strings, lang: Lang) => {
  const r = refOf(g);
  return t.wird.ref(suraName(r.sura, lang), r.aya);
};

/** «سورة البقرة · الآية ١٤٢» for the first and last ayah of a portion. */
export function portionLabels(start: number, portion: Portion, t: Strings, lang: Lang): { info: PortionInfo; from: string; to: string; short: string } {
  const info = describe(start, portion);
  return {
    info,
    from: t.wird.ayah(suraName(info.first.sura, lang), info.first.aya),
    to: t.wird.ayah(suraName(info.last.sura, lang), info.last.aya),
    short: t.wird.range(t.wird.ref(suraName(info.first.sura, lang), info.first.aya), t.wird.ref(suraName(info.last.sura, lang), info.last.aya)),
  };
}

/**
 * Quran and tafsir text are Arabic whatever the interface language. As in the
 * hadith reader: justified, written right to left, so the last line sits on
 * the right (textAlign 'right' would flip to the left inside an RTL layout).
 */
export const ARABIC_TEXT = { textAlign: 'justify', writingDirection: 'rtl' } as const;
