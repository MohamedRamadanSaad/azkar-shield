/**
 * The Hijri year stands out in the theme's accent colour wherever a date shows
 * it: this finds "1448 AH" (in the language's digits and era mark) inside a
 * formatted text and wraps it in a coloured span.
 */
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import type { Lang } from '../../domain/types';
import { ERA } from '../../i18n/format';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The pattern of a Hijri year with its era mark, in this language. */
export function hijriYearPattern(lang: Lang): RegExp {
  return new RegExp(`[0-9\\u0660-\\u0669]+\\s${escape(ERA[lang].hijri)}`, 'g');
}

/** The text with each Hijri year in `color`; plain text when there is none. */
export function tintHijriYear(text: string, lang: Lang, color: string): ReactNode {
  const re = hijriYearPattern(lang);
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const at = m.index ?? 0;
    if (at > last) parts.push(text.slice(last, at));
    parts.push(
      <Text key={at} testID="hijri-year" style={{ color }}>
        {m[0]}
      </Text>,
    );
    last = at + m[0].length;
  }
  if (parts.length === 0) return text;
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
