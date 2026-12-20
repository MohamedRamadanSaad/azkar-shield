/**
 * «الحكم بين كلمتين» (Mohamed, 20 Dec, design أ): a rule whose letter is in one word and whose cause is the
 * next word's first letter opens the word sheet on both words. Checked on the whole mushaf from the app's
 * own database (assets/quran/quran.db), the words cut as the page gives them to the long press.
 */
import { ayahWordsOn } from '../../src/ui/mushaf/MushafPage';
import { afterLazim, crossPair, pairAt, type CrossPair, type SheetWord } from '../../src/domain/wordTajweed';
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

const BEARERS: Record<string, number> = { nun: 3258, tanween: 5379, mim: 1318, letter: 176, none: 2969 };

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

  it('a tanween on a nun is a tanween, not a nun sakina (Islamic review, 20 Dec): «ثَمَنࣰا قَلِيلࣰا», «عَوَانُۢ بَيۡنَ»', () => {
    const a = pairOf(2, 41, 'ثمنا', 'قليلا');
    expect(a.p).toMatchObject({ rule: 'ikhfa', bearer: 'tanween', onLetter: 'ن' });
    const b = pairOf(2, 68, 'عوان', 'بين');
    expect(b.p).toMatchObject({ rule: 'iqlab', bearer: 'tanween', onLetter: 'ن' });
    // …and «مِنۢ بَعۡدِ» stays a nun.
    expect(pairOf(2, 27, 'من', 'بعد').p).toMatchObject({ bearer: 'nun' });
  });

  it('the line under the letter stops before a small pause sign («عَيۡنࣰاۖ», البقرة ٦٠)', () => {
    const { ws, i, p } = pairOf(2, 60, 'عينا', 'قد');
    expect(p?.bearer).toBe('tanween');
    expect(letters(ws, i, p!.on)).not.toMatch(/[\u06D6-\u06DC]/);
  });

  it('a tanween on a nun is a tanween (Hafs review): «مُؤۡمِنࣱ فَتَحۡرِيرُ», «أَعۡيُنࣱ لَّا», «حَسَنࣰاۖ فَإِنَّ»', () => {
    expect(pairOf(4, 92, 'مؤمن', 'فتحرير').p).toMatchObject({ rule: 'ikhfa', bearer: 'tanween', onLetter: 'ن' });
    expect(pairOf(7, 179, 'أعين', 'لا').p).toMatchObject({ rule: 'idghaam_no_ghunnah', bearer: 'tanween', onLetter: 'ن' });
    expect(pairOf(35, 8, 'حسنا', 'فإن').p).toMatchObject({ rule: 'ikhfa', bearer: 'tanween', onLetter: 'ن', pause: true });
  });

  it('the tanween’s letter, not its seat (Hafs review): «أَبَدَۢا بِمَا» on the dal, «شَيۡـࣰٔا وَلَا» on the hamza', () => {
    const a = pairOf(2, 95, 'أبدا', 'بما');
    expect(a.p).toMatchObject({ rule: 'iqlab', bearer: 'tanween', onLetter: 'د' });
    expect(letters(a.ws, a.i, a.p!.on)).toBe('دَۢ');
    const b = pairOf(4, 58, 'سميعا', 'بصيرا');
    expect(b.p).toMatchObject({ rule: 'iqlab', bearer: 'tanween', onLetter: 'ع' });
    const c = pairOf(2, 48, 'شيا', 'ولا');
    expect(c.p).toMatchObject({ bearer: 'tanween', onLetter: 'ء' });
    expect(letters(c.ws, c.i, c.p!.on)[0]).toBe('\u0640');
    expect(letters(c.ws, c.i, c.p!.on)).toContain('\u0654');
  });

  it('the cause by its letter when its colour is a madd’s (Hafs review): «مِن ذَٰلِكَ», «إِلَٰهࣱ وَٰحِدࣱ», «مِّن نَّٰصِرِينَ»', () => {
    expect(pairOf(4, 12, 'من', 'ذلك').p).toMatchObject({ rule: 'ikhfa', bearer: 'nun', causeLetter: 'ذ' });
    expect(pairOf(2, 163, 'إله', 'وحد').p).toMatchObject({ rule: 'idghaam_ghunnah', bearer: 'tanween', causeLetter: 'و' });
    expect(pairOf(3, 22, 'من', 'نصرين').p).toMatchObject({ rule: 'idghaam_ghunnah', bearer: 'nun', causeLetter: 'ن' });
  });

  it('after ۘ the second word alone says where its colour comes from (Hafs review): «مَثَلࣰاۘ يُضِلُّ»', () => {
    const { ws, i } = pairOf(2, 26, 'مثلا', 'يضل');
    expect(bare(afterLazim(ws, i + 1) ?? '')).toBe('مثلا');
    expect(afterLazim(ws, i)).toBeNull();
    const d = pairOf(2, 27, 'من', 'بعد');
    expect(afterLazim(d.ws, d.i + 1)).toBeNull();
  });

  it('the alif with the round zero is not read (Hafs re-review): the pair is on the letter before it', () => {
    const a = pairOf(2, 11, 'قالوا', 'إنما');
    expect(a.p).toMatchObject({ rule: 'madd_munfasil', onLetter: 'و', causeLetter: 'إ' });
    expect(letters(a.ws, a.i, a.p!.on)[0]).toBe('و');
    expect(letters(a.ws, a.i, a.p!.on)).not.toContain('ا');
    const b = pairOf(2, 61, 'عصوا', 'وكانوا');
    expect(b.p).toMatchObject({ rule: 'idghaam_mithlayn', bearer: 'letter', onLetter: 'و', causeLetter: 'و' });
    expect(letters(b.ws, b.i, b.p!.on)).not.toContain('ا');
    const c = pairOf(2, 278, 'الربوا', 'إن');
    expect(c.p).toMatchObject({ rule: 'madd_munfasil', onLetter: 'و' });
    expect(letters(c.ws, c.i, c.p!.on)).toContain('\u0670');
    expect(letters(c.ws, c.i, c.p!.on)).not.toContain('ا');
    const d = pairOf(4, 135, 'تلوۥا', 'أو');
    expect(d.p).toMatchObject({ rule: 'madd_munfasil' });
    expect(letters(d.ws, d.i, d.p!.on)).not.toContain('ا');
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
    const bearers: Record<string, number> = {};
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
          bearers[p.bearer ?? 'none'] = (bearers[p.bearer ?? 'none'] ?? 0) + 1;
        }
      }
    }
    expect(count).toEqual({
      ikhfa: 3223,
      idghaam_ghunnah: 3907,
      idghaam_no_ghunnah: 1027,
      idghaam_shafawi: 828,
      ikhfa_shafawi: 490,
      iqlab: 480,
      madd_munfasil: 2969,
      idghaam_mithlayn: 144,
      idghaam_mutajanisayn: 20,
      idghaam_mutaqaribayn: 12,
    });
    expect(pause).toBe(935);
    // What each pair's «السبب» names (Islamic review, 20 Dec: tanween first).
    expect(bearers).toEqual(BEARERS);
  });
});
