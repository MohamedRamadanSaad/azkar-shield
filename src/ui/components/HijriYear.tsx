/**
 * Every year in a date stands out in the same green (HIJRI_YEAR in theme.ts), the Hijri year and
 * the Gregorian one alike (Mohamed, 14 Dec: one rule for every year, wherever a date shows it).
 * This finds "1448 AH" / "2026 AD" (in the language's digits and era marks) inside a formatted
 * text and wraps each in a coloured span. Only 3–4 digit numbers count, so a time such as
 * «٥:٠٣ م» (where م means p.m.) is never taken for a year.
 */
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import type { Lang } from '../../domain/types';
import { ERA } from '../../i18n/format';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const YEAR = '(?<![0-9\\u0660-\\u0669:])[0-9\\u0660-\\u0669]{3,4}';

/** The pattern of a Hijri year with its era mark, in this language. */
export function hijriYearPattern(lang: Lang): RegExp {
  return new RegExp(`${YEAR}\\s${escape(ERA[lang].hijri)}`, 'g');
}

/** The pattern of any year, Hijri or Gregorian, with its era mark; group 1 is the era. */
export function yearPattern(lang: Lang): RegExp {
  return new RegExp(`${YEAR}\\s(${escape(ERA[lang].hijri)}|${escape(ERA[lang].greg)})(?![\\p{L}])`, 'gu');
}

/** The text with each year, Hijri and Gregorian, in `color`; plain text when there is none. */
export function tintYears(text: string, lang: Lang, color: string): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(yearPattern(lang))) {
    const at = m.index ?? 0;
    if (at > last) parts.push(text.slice(last, at));
    parts.push(
      <Text key={at} testID={m[1] === ERA[lang].hijri ? 'hijri-year' : 'greg-year'} style={{ color }}>
        {/* An era mark of two words stays on one line (German «n. H.» split at 430). */}
        {m[0].replace(m[1], m[1].replace(/ /g, '\u00A0'))}
      </Text>,
    );
    last = at + m[0].length;
  }
  if (parts.length === 0) return text;
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/** The older name: it now tints the Gregorian year too, so every year looks the same. */
export const tintHijriYear = tintYears;
