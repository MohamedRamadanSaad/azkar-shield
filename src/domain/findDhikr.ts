/**
 * Finding a dhikr typed by hand among the ones the app already holds with their vowels: حصن المسلم and the azkar of the
 * morning and evening (Mohamed, 31 Dec: «ممكن يكتب غلط»). The words need not match: the letters often taken one for
 * another are made one, and the texts are compared by how alike they are. Nothing is put in the place of what he wrote:
 * the likeliest is shown with where it stands, and he says whether it is what he meant.
 */
import { AZKAR } from '../data/azkar';
import { HISN } from '../data/hisn';
import { SPELLED, SPELLED_AFTER } from '../data/spelling';

/** Letters only, the ones often confused made one: no vowels, one alif, ة as ه, ى as ي. */
export const foldWords = (s: string): string =>
  s
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
    .replace(/[^\u0621-\u064A]+/g, ' ')
    .trim();

export interface Found {
  readonly text: string;
  /** The chapter of حصن المسلم, or the dhikr's own name in the morning and evening azkar. */
  readonly title: string;
  readonly from: 'hisn' | 'azkar';
  readonly count: number;
  /** 0 to 1. */
  readonly score: number;
}

interface Entry extends Omit<Found, 'score'> {
  readonly folded: string;
  readonly grams: ReadonlyMap<string, number>;
  readonly size: number;
}

/** From this likeness on it is offered; the user's own duas stay well under it. */
export const ALIKE = 0.7;
const CANDIDATES = 6;

const gramsOf = (folded: string): Map<string, number> => {
  const m = new Map<string, number>();
  const s = ` ${folded} `;
  for (let i = 0; i + 3 <= s.length; i++) m.set(s.slice(i, i + 3), (m.get(s.slice(i, i + 3)) ?? 0) + 1);
  return m;
};

let entries: readonly Entry[] | null = null;
function all(): readonly Entry[] {
  if (entries) return entries;
  const list: Omit<Found, 'score'>[] = [
    ...AZKAR.filter((z) => z.kind !== 'opening').map((z) => ({ text: z.text.m, title: z.title.m, from: 'azkar' as const, count: z.repeat })),
    ...HISN.flatMap((c) => c.items.map((x) => ({ text: x.text, title: c.title, from: 'hisn' as const, count: x.count }))),
  ];
  const seen = new Set<string>();
  const out: Entry[] = [];
  for (const x of list) {
    const folded = foldWords(x.text);
    if (seen.has(folded) || folded.split(' ').length < 2) continue;
    seen.add(folded);
    out.push({ ...x, folded, grams: gramsOf(folded), size: folded.length });
  }
  entries = out;
  return out;
}

/** How many letters must change to make one the other. */
function distance(a: string, b: string): number {
  let was = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const now = [i];
    for (let j = 1; j <= b.length; j++) now.push(Math.min(was[j] + 1, now[j - 1] + 1, was[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    was = now;
  }
  return was[b.length];
}

/** The dhikr most like what was typed, or null when none is like it enough. */
export function findDhikr(typed: string): Found | null {
  const q = foldWords(typed);
  if (q.split(' ').length < 2) return null;
  const mine = gramsOf(q);
  const near = all()
    .map((e) => {
      let both = 0;
      for (const [g, n] of mine) both += Math.min(n, e.grams.get(g) ?? 0);
      return { e, near: (2 * both) / (q.length + e.size) };
    })
    .filter((x) => x.near > 0.35)
    .sort((a, b) => b.near - a.near)
    .slice(0, CANDIDATES);
  let best: Found | null = null;
  for (const { e } of near) {
    const score = 1 - distance(q, e.folded) / Math.max(q.length, e.size);
    if (score >= ALIKE && (!best || score > best.score)) best = { text: e.text, title: e.title, from: e.from, count: e.count, score };
  }
  return best;
}

let spelling: { readonly alone: ReadonlyMap<string, string>; readonly after: ReadonlyMap<string, string> } | null = null;
const table = () =>
  (spelling ??= {
    alone: new Map(SPELLED.split(' ').map((w) => [foldWords(w), w])),
    after: new Map(SPELLED_AFTER.split('|').map((x) => [foldWords(x), x.slice(x.indexOf(' ') + 1)])),
  });
/** «اللهم ارحم» asks: after a call to Allah such a word gets no hamza unless the books write that very pair with one. */
const CALL = /^(اللهم|ربي?|ربنا|يارب|يا الله)$/;
/** What he says of himself after a call, and the asking that itself begins with a hamza («أصلح», «أعنّي»). */
const SAID = /^ا(عوذ|سال|ستغفر|ستخير|شكو)/;
const GIVING = /^ا(عط|عن|غث|صلح|حي|لهم|نزل|كرم|سعد|حسن|فرغ|وزع|ذهب)(ني|نا|ه|ها|هم|هما|ي)?$/;
const ASKING = /^[وف]?ا[^ا]..(ني|نا|ه|ها|هم|هما|ي)?$/;

/** «أن أشرك», «لا أعلم»: after these he speaks of himself, never asks. */
const OF_ONESELF = /^(ان|لن|لا|لم|كي|بان|الا)$/;
const OWN_VERB = /^ا[^ال][^ا]{2}(ه|ها|هم|هما|ك|كم)?$/;
/** «شيئًا أعلمه»: a verb that describes the word before it, which has no «ال» and ends in its alif. */
const NAMED = /[^ندذمهل]ا$/;
const DESCRIBES = /^ا[^ال][^ا]{2}(ه|ها|هم)$/;

/**
 * The hamzas, ة and ى people leave out («اسالك», «انى», «العافيه») put right before the vowels are asked for, as
 * حصن المسلم and رياض الصالحين write the same word: the vowels come out wrong on a word written short. A word they
 * write in two ways is settled by the word before it, or left as he wrote it; no other letter is touched.
 */
export function spell(text: string): string {
  const { alone, after } = table();
  let was = '';
  let wrote = '';
  return text.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[\u0621-\u064A]+/g, (word) => {
    const key = foldWords(word);
    const joined = /^[وف]ا/.test(key) ? alone.get(key.slice(1)) : undefined;
    const called = CALL.test(was);
    const right =
      after.get(`${was} ${key}`) ??
      (called && GIVING.test(key) ? `أ${word.slice(1)}` : called && ASKING.test(key) && !SAID.test(key) ? undefined : (alone.get(key) ?? (joined && !ASKING.test(key) ? word[0] + joined : undefined)));
    const himself = (OF_ONESELF.test(was) && OWN_VERB.test(key)) || (NAMED.test(wrote) && was !== 'يا' && DESCRIBES.test(key));
    was = was === 'يا' && key === 'الله' ? 'يا الله' : key;
    wrote = word;
    if (/[أإآؤئة]/.test(word)) return word;
    if (himself && !right) return `أ${word.slice(1)}`;
    return right ?? (/^ال/.test(word) ? word : word.replace(/(...)نى$/, '$1ني'));
  });
}
