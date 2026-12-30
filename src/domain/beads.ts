/**
 * «ذكر من الحصن» (Mohamed, 30 Dec): a dhikr chosen from Hisn al-Muslim opens on the misbaha with the count the book
 * gives it. First those the book says more than once, each once; a search looks in the whole book.
 */
import { HISN } from '../data/hisn';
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
