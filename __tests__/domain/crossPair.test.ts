/**
 * «الحكم بين كلمتين» (Mohamed, 20 Dec, design أ): a rule whose letter is in one word and whose cause is the
 * next word's first letter opens the word sheet on both words. Checked on the whole mushaf from the app's
 * own database (assets/quran/quran.db), the words cut as the page gives them to the long press.
 */
import { ayahWordsOn } from '../../src/ui/mushaf/MushafPage';
import { crossPair, pairAt, type CrossPair, type SheetWord } from '../../src/domain/wordTajweed';
import type { MushafLine } from '../../src/services/quranText';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: new (p: string, o: object) => { prepare(sql: string): { all(...a: unknown[]): unknown[] } } };
const db = new DatabaseSync(`${__dirname}/../../assets/quran/quran.db`, { readOnly: true });

type Row = { page: number; kind: string; pieces: string; width: number; shown: string | null; tajweed: string | null };
const rows = db.prepare("SELECT page, kind, pieces, width, shown, tajweed FROM mushaf WHERE riwaya = 'hafs' ORDER BY page, line").all() as Row[];
const pages = new Map<number, MushafLine[]>();
for (const r of rows) {
  if (r.kind !== 'txt') continue;
  const l = { k: 'txt', p: JSON.parse(r.pieces), w: r.width, ...(r.shown ? { d: JSON.parse(r.shown), dw: r.width } : {}), ...(r.tajweed ? { j: JSON.parse(r.tajweed) } : {}) } as MushafLine;
  pages.set(r.page, [...(pages.get(r.page) ?? []), l]);
}
const gOf = (sura: number, aya: number) => (db.prepare("SELECT g, page FROM ayahs WHERE riwaya = 'hafs' AND sura = ? AND aya = ?").all(sura, aya) as { g: number; page: number }[])[0];
/** An ayah's words as the long press gets them (on the ayah's first page). */
const wordsOf = (sura: number, aya: number): SheetWord[] => {
  const { g, page } = gOf(sura, aya);
  return ayahWordsOn(pages.get(page) ?? [], g);
};
const bare = (w: string) => w.replace(/[\p{M}\u0640\u00A0]/gu, '').replace(/ٱ/g, 'ا').split('\u06DD')[0].trim();
const at = (ws: readonly SheetWord[], word: string, from = 0) => ws.findIndex((w, i) => i >= from && bare(w.text) === word);
const pairOf = (sura: number, aya: number, first: string, second: string): { ws: SheetWord[]; i: number; p: CrossPair | null } => {
  const ws = wordsOf(sura, aya);
  let i = at(ws, first);
  while (i >= 0 && bare(ws[i + 1]?.text ?? '') !== second) i = at(ws, first, i + 1);
  expect(i).toBeGreaterThanOrEqual(0);
  return { ws, i, p: pairAt(ws, i) };
};
const letters = (ws: readonly SheetWord[], i: number, [w, s, e]: readonly [0 | 1, number, number]) => ws[i + w].text.slice(s, e);

describe('a rule between two words', () => {
  it('«مِن دُونِي» (الإسراء ٢): ikhfa on the nun, caused by the dal; either word opens both', () => {
    const { ws, i, p } = pairOf(17, 2, 'من', 'دوني');
    expect(p).toMatchObject({ rule: 'ikhfa', bearer: 'nun', onLetter: 'ن', causeLetter: 'د', pause: false, first: i });
    expect(letters(ws, i, p!.on)[0]).toBe('ن');
    expect(letters(ws, i, p!.cause)[0]).toBe('د');
    expect(crossPair(ws, i)?.rule).toBe('ikhfa');
    expect(crossPair(ws, i + 1)?.first).toBe(i);
  });

  it('«مِن وَالٍ» (الرعد ١١): idgham with ghunna', () => {
    expect(pairOf(13, 11, 'من', 'وال').p).toMatchObject({ rule: 'idghaam_ghunnah', bearer: 'nun', causeLetter: 'و' });
  });

  it('«مِنۢ بَعۡدِ» (البقرة ٢٧): iqlab', () => {
    expect(pairOf(2, 27, 'من', 'بعد').p).toMatchObject({ rule: 'iqlab', bearer: 'nun', causeLetter: 'ب' });
  });

  it('«عَلِيمُۢ بِذَاتِ» (آل عمران ١١٩): iqlab on a tanween, on the letter carrying it', () => {
    const { ws, i, p } = pairOf(3, 119, 'عليم', 'بذات');
    expect(p).toMatchObject({ rule: 'iqlab', bearer: 'tanween', onLetter: 'م', causeLetter: 'ب' });
    expect(letters(ws, i, p!.on)[0]).toBe('م');
  });

  it('«هُم بِضَآرِّينَ» (البقرة ١٠٢): ikhfa shafawi', () => {
    expect(pairOf(2, 102, 'هم', 'بضارين').p).toMatchObject({ rule: 'ikhfa_shafawi', bearer: 'mim', onLetter: 'م', causeLetter: 'ب' });
  });

  it('«بِمَآ أُنزِلَ» (البقرة ٤): madd munfasil on the alif, caused by the hamza', () => {
    const { ws, i, p } = pairOf(2, 4, 'بما', 'أنزل');
    expect(p).toMatchObject({ rule: 'madd_munfasil', bearer: null, onLetter: 'ا', causeLetter: 'أ' });
    expect(letters(ws, i, p!.cause)[0]).toBe('أ');
  });

  it('«قَدۡ تَّبَيَّنَ» (البقرة ٢٥٦): idgham of two letters of one point', () => {
    expect(pairOf(2, 256, 'قد', 'تبين').p).toMatchObject({ rule: 'idghaam_mutajanisayn', bearer: 'letter', onLetter: 'د', causeLetter: 'ت' });
  });

  it('across an optional pause sign the rule is the reading on’s («غِشَٰوَةࣱۖ وَلَهُمۡ», البقرة ٧)', () => {
    expect(pairOf(2, 7, 'غشوة', 'ولهم').p).toMatchObject({ rule: 'idghaam_ghunnah', bearer: 'tanween', pause: true });
  });

  it('never across ۘ (a stop to be made: «مَثَلࣰاۘ يُضِلُّ», البقرة ٢٦), nor Hafs’s sakta («مَنۡۜ رَاقࣲ», القيامة ٢٧)', () => {
    expect(pairOf(2, 26, 'مثلا', 'يضل').p).toBeNull();
    expect(pairOf(75, 27, 'من', 'راق').p).toBeNull();
  });

  it('never across an ayah’s end, and a word with no rule to its neighbour stays alone', () => {
    const ws = wordsOf(2, 2);
    expect(pairAt(ws, ws.length - 1)).toBeNull();
    const { ws: w2, i } = pairOf(2, 2, 'ذلك', 'الكتب');
    expect(crossPair(w2, i)).toBeNull();
  });

  it('over the whole mushaf: as many pairs as the layer colours across the space', () => {
    const count: Record<string, number> = {};
    let pause = 0;
    const done = new Set<string>();
    for (const [, lines] of pages) {
      const gs = new Set<number>();
      for (const l of lines) if (l.k === 'txt') for (const [g] of l.p) gs.add(g);
      for (const g of gs) {
        const ws = ayahWordsOn(lines, g);
        for (let i = 0; i + 1 < ws.length; i++) {
          const p = pairAt(ws, i);
          if (!p) continue;
          const key = `${g}:${ws[i].text}:${ws[i + 1].text}:${i}`;
          if (done.has(key)) continue;
          done.add(key);
          count[p.rule] = (count[p.rule] ?? 0) + 1;
          if (p.pause) pause++;
        }
      }
    }
    expect(count).toEqual({
      ikhfa: 3185,
      idghaam_ghunnah: 3849,
      idghaam_no_ghunnah: 1027,
      idghaam_shafawi: 827,
      ikhfa_shafawi: 488,
      iqlab: 478,
      madd_munfasil: 2445,
      idghaam_mithlayn: 122,
      idghaam_mutajanisayn: 20,
      idghaam_mutaqaribayn: 12,
    });
    expect(pause).toBe(907);
  });
});
