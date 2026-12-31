/**
 * «ذكر من الحصن» (Mohamed, 30 Dec): a dhikr chosen from Hisn al-Muslim opens on the misbaha with the count the book
 * gives it. First those the book says more than once, each once; a search looks in the whole book.
 */
import { HISN } from '../data/hisn';
import { dhikrBlocks } from './dhikrBlocks';
import { searchable, type HisnChapter } from './hisn';

export interface BeadsDhikr {
  readonly key: string;
  readonly text: string;
  readonly count: number;
  readonly chapter: HisnChapter;
}

/** Said in the prayer, done rather than said, or a hadith told: in their chapters, not for the beads. */
const NOT_BEADS: Readonly<Record<number, readonly number[] | 'all'>> = { 17: 'all', 19: 'all', 29: [0, 13], 32: 'all', 34: 'all', 43: 'all', 85: 'all', 131: 'all' };
const fits = (c: HisnChapter, i: number) => {
  const no = NOT_BEADS[c.id];
  return !no || (no !== 'all' && !no.includes(i));
};
const of = (c: HisnChapter, i: number): BeadsDhikr => ({ key: `${c.id}-${i}`, text: c.items[i].text, count: c.items[i].count, chapter: c });
const once = (list: readonly BeadsDhikr[]) => {
  const seen = new Set<string>();
  return list.filter((d) => {
    const same = `${searchable(d.text)} ${d.count}`;
    return seen.has(same) ? false : !!seen.add(same);
  });
};
const ALL = HISN.flatMap((c) => c.items.map((_, i) => i).filter((i) => fits(c, i)).map((i) => of(c, i)));
/** Those said many times first, the shortest before the longer: what the beads are used for most. */
export const BEADS_AZKAR: readonly BeadsDhikr[] = once(ALL.filter((d) => d.count > 1).sort((a, b) => Number(b.count >= 10) - Number(a.count >= 10) || Math.floor(a.text.length / 30) - Math.floor(b.text.length / 30)));

export function findBeads(query: string): readonly BeadsDhikr[] {
  const q = searchable(query);
  if (!q) return BEADS_AZKAR;
  return once([...ALL].filter((d) => searchable(d.text).includes(q) || searchable(d.chapter.title).includes(q)).sort((a, b) => b.count - a.count)).slice(0, 60);
}

/** Those he keeps on the misbaha's button, to open at once (Mohamed, 31 Dec: up to seven). */
export const MAX_PINS = 7;
export function pinOf(key: string): BeadsDhikr | null {
  const m = /^(\d{1,3})-(\d{1,3})$/.exec(key);
  const c = m ? HISN[Number(m[1]) - 1] : undefined;
  const i = Number(m?.[2]);
  return c?.items[i] ? of(c, i) : null;
}
export const cleanPins = (raw: unknown): readonly string[] => (Array.isArray(raw) ? [...new Set(raw.filter((k): k is string => typeof k === 'string' && pinOf(k) !== null))].slice(0, MAX_PINS) : []);
/** Puts it last, or takes it away; a full list stays as it is. */
export const flipPin = (pins: readonly string[], key: string): readonly string[] => (pins.includes(key) ? pins.filter((k) => k !== key) : pins.length >= MAX_PINS ? pins : [...pins, key]);

/** The book's dhikr that a tasbeeh on the counter is: the one he pinned, or the first with these words and this count. */
export function beadsOf(text: string, count: number, pins: readonly string[]): BeadsDhikr | null {
  const words = searchable(text);
  const same = (d: BeadsDhikr | null): d is BeadsDhikr => !!d && d.count === count && searchable(d.text) === words;
  return pins.map(pinOf).find(same) ?? ALL.find(same) ?? null;
}

/** Its first words, without vowel marks, to stand under an icon; of the Quran in it, not of the basmala before it. */
export function shortWords(text: string): string {
  const ayat = dhikrBlocks(text).find((b) => b.kind === 'ayat');
  const words = (ayat?.kind === 'ayat' ? ayat.ayat[0].text : text).replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[^\u0621-\u064A\s]/g, ' ').trim().split(/\s+/);
  let out = words[0] ?? '';
  for (const w of words.slice(1, 5)) {
    if (out.length + w.length > 21) break;
    out += ` ${w}`;
  }
  return out;
}
