/**
 * A dhikr of the book that holds Quran, in the parts it is drawn in (Mohamed, 31 Dec: «البسملة فوق في النص والآيات
 * بينها أرقام»): what to do, the basmala or the isti'adha, the ayat with their numbers, and the rest. The book's words
 * are not changed: its braces and stars, which mark the ayat, become the mushaf's marks when it is drawn.
 */
import { BASMALA } from './basmala';

export interface Ayah {
  readonly text: string;
  readonly n: number;
}
export type DhikrBlock =
  /** What to do before the ayat or after them. */
  | { readonly kind: 'lead'; readonly text: string }
  /** The basmala or the isti'adha, on its own line. */
  | { readonly kind: 'open'; readonly text: string }
  | { readonly kind: 'ayat'; readonly ayat: readonly Ayah[]; readonly sura?: number }
  | { readonly kind: 'say'; readonly text: string };

const REFUGE = 'أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ';
const plain = (s: string) => s.replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').trim();
/** The first ayah's number by its first words, where the book does not write it; checked against the mushaf in the tests. */
const FIRST: readonly (readonly [string, number])[] = [
  ['الله لا اله الا هو الحي القيوم', 255],
  ['امن الرسول بما انزل', 285],
  ['هو الاول والاخر', 3],
  ['ربنا ءاتنا في الدنيا', 201],
];
const SURAS: Readonly<Record<string, number>> = { 'قل هو الله احد': 112, 'قل اعوذ برب الفلق': 113, 'قل اعوذ برب الناس': 114 };

/** «{…}» in the book, or «(… * …)» where it wrote parentheses round the ayat of a sura. */
const QURAN = /\{([^{}]*)\}|\(((?:[^()*]*\*)+[^()*]*)\)/g;

function ayatOf(inside: string, whole: boolean): { ayat: readonly Ayah[]; sura?: number } | null {
  const written = [...inside.matchAll(/([^()]+)\((\d+)\)/g)];
  if (written.length) return { ayat: written.map((x) => ({ text: x[1].trim(), n: Number(x[2]) })) };
  const texts = inside.split('*').map((x) => x.trim());
  const sura = whole ? SURAS[plain(texts[0])] : undefined;
  const first = sura ? 1 : FIRST.find(([words]) => plain(texts[0]).startsWith(words))?.[1];
  return first ? { ayat: texts.map((text, i) => ({ text, n: first + i })), ...(sura ? { sura } : {}) } : null;
}

/** Ayat inside other words stay in their line, between the mushaf's brackets. */
const inLine = (text: string): readonly DhikrBlock[] => [{ kind: 'say', text: text.replace(/\{([^{}]*)\}/g, (_, x: string) => `﴿${x.trim().replace(/\s*\*\s*/g, ' ۝ ')}﴾`) }];

function parse(text: string): readonly DhikrBlock[] {
  const out: DhikrBlock[] = [];
  let at = 0;
  for (const m of text.matchAll(QURAN)) {
    let before = text.slice(at, m.index).trim();
    const open = [BASMALA, REFUGE].find((x) => before.endsWith(x));
    if (open) before = before.slice(0, -open.length).trim();
    if (before && !before.endsWith(':')) return inLine(text);
    const ayat = ayatOf(m[1] ?? m[2], open === BASMALA);
    if (!ayat) return inLine(text);
    if (before) out.push({ kind: 'lead', text: before });
    if (open) out.push({ kind: 'open', text: open });
    out.push({ kind: 'ayat', ...ayat });
    at = m.index + m[0].length;
  }
  const rest = text.slice(at).trim();
  if (!out.length) return [{ kind: 'say', text }];
  if (rest && !/^(ثُمَّ|سورة) /.test(rest)) return inLine(text);
  if (rest) out.push({ kind: rest.startsWith('سورة') ? 'say' : 'lead', text: rest });
  return out;
}

const known = new Map<string, readonly DhikrBlock[]>();
export function dhikrBlocks(text: string): readonly DhikrBlock[] {
  let b = known.get(text);
  if (!b) known.set(text, (b = parse(text)));
  return b;
}

/** The suras said one after another in a dhikr (al-Ikhlas and al-Mu'awwidhatan): its counter goes by them. Empty when it is one thing. */
export function dhikrSuras(text: string): readonly number[] {
  const all = dhikrBlocks(text).flatMap((b) => (b.kind === 'ayat' && b.sura ? [b.sura] : []));
  return all.length > 1 ? all : [];
}

/** The whole on one run of text, for a row of a list: the mushaf's brackets and marks in place of the book's braces and stars. */
export const bookLine = (text: string): string => dhikrBlocks(text).map((b) => (b.kind === 'ayat' ? b.ayat.map((a) => a.text).join(' ۝ ') : b.text)).join(' ');
