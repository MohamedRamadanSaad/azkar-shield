/** Where he is in a dhikr made of several suras (Mohamed, 31 Dec): a tap for each, and the round is counted after the last. */
import { useState } from 'react';
import { dhikrSuras } from '../domain/dhikrBlocks';
import { useUi } from './useUi';
import { suraName } from './quranUi';

export interface SuraSteps {
  /** The one being said, of those in `total`; undefined where the dhikr is one thing. */
  readonly at: number | undefined;
  /** What the counter shows. */
  readonly parts: { readonly at: number; readonly total: number; readonly name: string; readonly round: string } | undefined;
  /** Said this one: true when the round is complete (always, where the dhikr is one thing). */
  readonly said: () => boolean;
  /** The one that comes after a tap, or 0 when a round begins again. */
  readonly next: number;
}

export function useSuras(key: string | number, text: string, left: number, total: number): SuraSteps {
  const { t, f, lang } = useUi();
  const [places, setPlaces] = useState<Readonly<Record<string, number>>>({});
  const suras = dhikrSuras(text);
  if (!suras.length) return { at: undefined, parts: undefined, said: () => true, next: 0 };
  const at = left === 0 ? suras.length : Math.min(places[key] ?? 0, suras.length - 1);
  const next = at + 1 < suras.length ? at + 1 : 0;
  return {
    at,
    next,
    parts: { at, total: suras.length, name: suraName(suras[Math.min(at, suras.length - 1)], lang), round: total > 1 ? t.azkar.listenRound(f.num(Math.min(total, total - left + 1)), f.num(total)) : t.azkar.tap },
    said: () => {
      setPlaces((p) => ({ ...p, [key]: next }));
      return next === 0;
    },
  };
}
