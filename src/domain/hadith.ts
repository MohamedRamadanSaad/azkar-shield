/**
 * موسوعة الأحاديث النبوية (HadeethEnc.com): authentic hadiths, each with its
 * explanation, word meanings, benefits, grade and references, filed in a tree
 * of categories. The texts are shown exactly as the encyclopedia publishes
 * them (its terms forbid any change). The Arabic is always shown; in another
 * app language the encyclopedia's own translation sits beside it where it has one.
 */
import { searchable } from './hisn';

export interface HadithCategory {
  readonly id: number;
  /** 0 for the seven roots (القرآن، الحديث، العقيدة، الفقه، الفضائل، الدعوة، السيرة). */
  readonly parent: number;
  readonly title: string;
}

export interface HadithMeaning {
  readonly word: string;
  readonly meaning: string;
}

export interface Hadith {
  readonly id: number;
  /** A short line from the hadith, used as its title in lists. */
  readonly title: string;
  /** The narrator line the text starts with, e.g. «عن أبي هريرة رضي الله عنه قال:». */
  readonly intro: string;
  readonly text: string;
  /** Who narrated it, e.g. «متفق عليه». */
  readonly attribution: string;
  /** صحيح، حسن… */
  readonly grade: string;
  readonly explanation: string;
  /** فوائد الحديث. */
  readonly hints: readonly string[];
  readonly meanings: readonly HadithMeaning[];
  /** The books it comes from, one per line. */
  readonly reference: string;
  readonly categories: readonly number[];
}

/** The encyclopedia's translation of one hadith. A part it leaves empty is shown in Arabic. */
export interface HadithTranslation {
  readonly title: string;
  readonly text: string;
  readonly attribution: string;
  readonly grade: string;
  readonly explanation: string;
  readonly hints: readonly string[];
  readonly meanings: readonly HadithMeaning[];
}

/** One language of the encyclopedia: its version (its terms ask to show it), topic titles and hadiths. */
export interface HadithTranslations {
  readonly lang: string;
  readonly version: string;
  readonly updated: string;
  readonly url: string;
  readonly categoryTitles: Readonly<Record<number, string>>;
  readonly hadiths: Readonly<Record<number, HadithTranslation>>;
}

export interface HadithIndex {
  readonly byId: ReadonlyMap<number, Hadith>;
  readonly category: ReadonlyMap<number, HadithCategory>;
  readonly children: ReadonlyMap<number, readonly HadithCategory[]>;
  /** Every hadith filed in a category or any category under it, in id order. */
  readonly inCategory: (id: number) => readonly Hadith[];
}

export function buildIndex(hadiths: readonly Hadith[], categories: readonly HadithCategory[]): HadithIndex {
  const byId = new Map(hadiths.map((h) => [h.id, h]));
  const category = new Map(categories.map((c) => [c.id, c]));
  const children = new Map<number, HadithCategory[]>();
  for (const c of categories) {
    const list = children.get(c.parent) ?? [];
    list.push(c);
    children.set(c.parent, list);
  }
  const direct = new Map<number, Hadith[]>();
  for (const h of hadiths) {
    for (const c of h.categories) {
      const list = direct.get(c) ?? [];
      list.push(h);
      direct.set(c, list);
    }
  }
  const cache = new Map<number, readonly Hadith[]>();
  const inCategory = (id: number): readonly Hadith[] => {
    const hit = cache.get(id);
    if (hit) return hit;
    const seen = new Set<number>();
    const walk = (cid: number) => {
      for (const h of direct.get(cid) ?? []) seen.add(h.id);
      for (const child of children.get(cid) ?? []) walk(child.id);
    };
    walk(id);
    const list = [...seen].sort((a, b) => a - b).map((hid) => byId.get(hid)!);
    cache.set(id, list);
    return list;
  };
  return { byId, category, children, inCategory };
}

/** The path from the root down to a category, e.g. الفضائل والآداب › فقه الأدعية والأذكار. */
export function categoryPath(index: HadithIndex, id: number): readonly HadithCategory[] {
  const out: HadithCategory[] = [];
  let c = index.category.get(id);
  while (c && out.length < 12) {
    out.unshift(c);
    c = c.parent ? index.category.get(c.parent) : undefined;
  }
  return out;
}

/**
 * Hadiths whose title or text matches (titles first), in the order given. A
 * plain number finds the hadith with that id. With a translation, its titles
 * and texts are searched too, so a query in the app language finds them.
 */
export function searchHadiths(
  list: readonly Hadith[],
  query: string,
  limit = 200,
  tr?: Readonly<Record<number, HadithTranslation>>,
): readonly Hadith[] {
  const q = searchable(query);
  if (!q) return list;
  const byTitle: Hadith[] = [];
  const byText: Hadith[] = [];
  for (const h of list) {
    const x = tr?.[h.id];
    if (String(h.id) === q || searchable(h.title).includes(q) || (x && searchable(x.title).includes(q))) byTitle.push(h);
    else if (searchable(h.text).includes(q) || (x && searchable(x.text).includes(q))) byText.push(h);
    if (byTitle.length >= limit) break;
  }
  return [...byTitle, ...byText].slice(0, limit);
}

export interface TextPart {
  readonly text: string;
  /** The narrator line before the hadith. */
  readonly intro?: boolean;
  /** Words of the Prophet ﷺ, between « and ». */
  readonly quote?: boolean;
}

/**
 * Splits a hadith for display only: the narrator line, then plain text and the
 * quoted words of the Prophet ﷺ. Joining the parts gives back the text exactly.
 */
export function textParts(h: Pick<Hadith, 'text' | 'intro'>): readonly TextPart[] {
  const parts: TextPart[] = [];
  let rest = h.text;
  if (h.intro && rest.startsWith(h.intro)) {
    parts.push({ text: h.intro, intro: true });
    rest = rest.slice(h.intro.length);
  }
  const re = /«[^»]*»/g;
  let at = 0;
  for (let m = re.exec(rest); m; m = re.exec(rest)) {
    if (m.index > at) parts.push({ text: rest.slice(at, m.index) });
    parts.push({ text: m[0], quote: true });
    at = m.index + m[0].length;
  }
  if (at < rest.length) parts.push({ text: rest.slice(at) });
  return parts;
}

/** Colour family of a grade chip: صحيح green, حسن amber, anything else neutral. */
export function gradeTone(grade: string): 'sahih' | 'hasan' | 'other' {
  if (grade.includes('صحيح')) return 'sahih';
  if (grade.includes('حسن')) return 'hasan';
  return 'other';
}

/** Saved hadith ids: positive integers, each once, newest last, at most `max`. */
export function cleanHadithIds(raw: unknown, max = 2000): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (const v of raw) if (Number.isInteger(v) && v > 0 && !out.includes(v)) out.push(v);
  return out.slice(-max);
}
