/**
 * The Quran words quoted in the word sheet's explanations and notes are the Complex's own, letter for letter
 * (islamic-reviewer, 19 Dec: «مَنۡۜ رَاقٖ», «قَالَت طَّآئِفَةٞ» and «فِرۡقٖ» were typed with U+0656/U+065E, which the
 * interface font draws as other marks). In Arabic they stand between ﴿ ﴾; a mnemonic or a verse word stays in «».
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TAJWEED_EXPLAIN } from '../../src/data/tajweedInfo';
import { FATIHA_TEXT, WORD_NOTE_TEXT } from '../../src/data/tajweedNotes';

const mushaf = JSON.parse(readFileSync(join(__dirname, '..', '..', 'scripts', 'quran', 'mushaf.json'), 'utf8')) as { lines: { k: string; p?: [number, string][] }[] }[];
const words: string[] = [];
for (const pg of mushaf) for (const l of pg.lines) if (l.k === 'txt') for (const [, t] of l.p!) words.push(...t.replace(/\u00a0/g, ' ').split(' ').filter((w) => w && !w.startsWith('\u06dd')));
// Every word of the Quran in order, one space apart (ayah numbers left out), so a quote may run over an ayah's end.
const quran = ` ${words.join(' ')} `;

/** Quotes that are not Quran text: mnemonics, letter names, how a word is said, the poems' names. */
const NOT_QURAN = new Set(['ال', 'ينمو', 'قطب جد', 'ابْغِ حَجَّكَ وَخَفْ عَقِيمَهُ', 'لِسۡمُ', 'أَلِسۡمُ', 'نقص عسلكم', 'حي طهر', 'لام', 'ميم', 'سين', 'عين', 'صاد', 'طا', 'ها', 'يا', 'حا', 'را', 'الحروف المقطعة', 'تحفة الأطفال', 'المقدمة الجزرية', 'تجويد الكلمة', 'الحمد لله مصليًا على', '\u0644\u0653', '\u0639\u0653', '\u0671\u0644\u0644\u0651\u064e\u0647']);
const MARKED = /[\u064b-\u0652\u0653\u0670\u06e1\u08f0-\u08f2]/;

const texts = (lang: string) => [
  ...Object.values(TAJWEED_EXPLAIN[lang as 'ar']),
  ...Object.values(WORD_NOTE_TEXT[lang as 'ar']),
  ...Object.values(FATIHA_TEXT[lang as 'ar']),
];
const quotes = (s: string) => [...s.matchAll(/﴿([^﴾]+)﴾|«\u00a0?([^»]+?)\u00a0?»|„([^“]+)“/g)].map((m) => ({ q: (m[1] ?? m[2] ?? m[3]).trim(), quran: m[1] !== undefined }));

describe('Quran words in the word sheet’s texts', () => {
  for (const lang of ['ar', 'en', 'fr', 'de', 'pt', 'ur']) {
    it(`are the Complex's own, letter for letter (${lang})`, () => {
      let n = 0;
      for (const s of texts(lang))
        for (const { q } of quotes(s)) {
          if (NOT_QURAN.has(q) || !MARKED.test(q)) continue;
          n++;
          // Whole words only: a quote starts and ends at a word boundary (islamic-reviewer, 19 Dec).
          // A pause mark may follow the word in the mushaf (e.g. «ٱلۡقِطۡرِۖ»).
          const whole = new RegExp(` ${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\u06d6-\u06dc]* `);
          expect({ q, found: whole.test(quran) }).toEqual({ q, found: true });
        }
      expect(n).toBeGreaterThan(20);
    });
  }

  it('stand between ﴿ ﴾ in Arabic, and only Quran words do', () => {
    let n = 0;
    for (const s of texts('ar'))
      for (const { q, quran: inBrackets } of quotes(s)) {
        const isQuran = !NOT_QURAN.has(q) && (MARKED.test(q) || q === 'طه') && /[\u0600-\u06ff]/.test(q);
        if (isQuran) n++;
        expect({ q, inBrackets }).toEqual({ q, inBrackets: isQuran });
      }
    expect(n).toBeGreaterThan(40);
  });

  it('uses no U+0656 or U+065E for a tanween anywhere in these texts', () => {
    for (const lang of ['ar', 'en', 'fr', 'de', 'pt', 'ur']) for (const s of texts(lang)) expect(/[\u0656\u065e]/.test(s)).toBe(false);
  });
});
