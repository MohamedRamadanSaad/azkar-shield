/** The Quran inside the azkar of the book: in parts, with the mushaf's own numbers, and not a word lost (Mohamed, 31 Dec). */
import { HISN } from '../../src/data/hisn';
import { BASMALA } from '../../src/domain/basmala';
import { bookLine, dhikrBlocks, dhikrSuras } from '../../src/domain/dhikrBlocks';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: new (p: string, o: object) => { prepare(sql: string): { all(...a: unknown[]): unknown[] } } };
const db = new DatabaseSync(`${__dirname}/../../assets/quran/quran.db`, { readOnly: true });
const quran = (sura: number, aya: number) => (db.prepare("SELECT text FROM ayahs WHERE riwaya = 'hafs' AND sura = ? AND aya = ?").all(sura, aya) as { text: string }[])[0].text;

const all = HISN.flatMap((c) => c.items.map((z, i) => ({ key: `${c.id}-${i}`, text: z.text })));
const at = (key: string) => all.find((x) => x.key === key)!.text;
const letters = (s: string) => s.replace(/[^\u0621-\u064A]/g, '');
/** As the Complex writes and as people type: without marks, alifs or hamzas. */
const bare = (s: string) => s.replace(/[^\u0621-\u064A\u0671\u0649]/g, '').replace(/[\u0640اأإآٱءؤئىيو]/g, '').replace(/لل/g, 'ل');

it('loses no letter of the book in any dhikr', () => {
  for (const { key, text } of all) {
    const drawn = dhikrBlocks(text).map((b) => (b.kind === 'ayat' ? b.ayat.map((a) => a.text).join(' ') : b.text)).join(' ');
    expect([key, letters(drawn)]).toEqual([key, letters(text)]);
    expect([key, letters(bookLine(text))]).toEqual([key, letters(text)]);
    expect([key, /[{}]/.test(bookLine(text)) && !/^49-/.test(key)]).toEqual([key, false]);
  }
});

it('says what to do first, then each sura under its basmala with its numbers', () => {
  const b = dhikrBlocks(at('29-0'));
  expect(b.map((x) => x.kind)).toEqual(['lead', 'open', 'ayat', 'open', 'ayat', 'open', 'ayat', 'lead']);
  expect(b[0]).toEqual({ kind: 'lead', text: 'يَجْمَعُ كَفَّيْهِ ثُمَّ يَنْفُثُ فِيهِمَا، فَيَقْرَأُ فِيهِمَا:' });
  expect(b[1]).toEqual({ kind: 'open', text: BASMALA });
  expect(b.flatMap((x) => (x.kind === 'ayat' ? [x.ayat.map((a) => a.n)] : []))).toEqual([[1, 2, 3, 4], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6]]);
  for (const key of ['25-4', '27-2', '28-2', '29-0']) expect(dhikrSuras(at(key))).toEqual([112, 113, 114]);
  expect(all.filter((x) => dhikrSuras(x.text).length)).toHaveLength(4);
});

it('gives every ayah the number the mushaf gives it', () => {
  const suraOf: Record<string, number> = { '1-3': 3, '25-5': 2, '27-1': 2, '28-1': 2, '29-1': 2, '29-2': 2, '41-3': 57, '118-0': 2 };
  let seen = 0;
  for (const { key, text } of all)
    for (const b of dhikrBlocks(text)) {
      if (b.kind !== 'ayat') continue;
      for (const a of b.ayat) {
        const real = bare(quran(b.sura ?? suraOf[key], a.n));
        expect([key, a.n, real.endsWith(bare(a.text))]).toEqual([key, a.n, true]);
        seen += 1;
      }
    }
  expect(seen).toBe(4 * 15 + 11 + 4 + 2 + 1 + 1);
});

it('leaves a few words of an ayah inside a sentence in their line, between the mushaf’s brackets', () => {
  expect(dhikrBlocks(at('21-0'))).toEqual([{ kind: 'say', text: expect.stringContaining('﴿فَتَبَارَكَ اللَّهُ أَحْسَنُ الخَالِقِينَ﴾') }]);
  expect(dhikrBlocks(at('97-0'))).toHaveLength(1);
  expect(dhikrBlocks(at('96-0'))[0]).toMatchObject({ text: expect.stringContaining(' ۝ ') });
  expect(dhikrBlocks('سُبْحَانَ اللَّهِ')).toEqual([{ kind: 'say', text: 'سُبْحَانَ اللَّهِ' }]);
});
