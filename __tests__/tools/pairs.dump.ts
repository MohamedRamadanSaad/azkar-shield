/**
 * Dumps «الحكم بين كلمتين» examples (the word sheet's pair) with the ranges its two lines mark, for
 * scripts/quran/pair-proof.py, which draws them as the native word view does. Run through jest:
 *   PAIR_DUMP=/tmp/pairs.json npx jest __tests__/tools/pairs.dump.ts --testMatch '**\/*.dump.ts'
 */
import { writeFileSync } from 'node:fs';
import { ayahWordsOn } from '../../src/ui/mushaf/MushafPage';
import { pairAt } from '../../src/domain/wordTajweed';
import { splitAyahNumber } from '../../src/ui/mushaf/QuranWord';
import type { MushafLine } from '../../src/services/quranText';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: new (p: string, o: object) => { prepare(sql: string): { all(...a: unknown[]): unknown[] } } };
const db = new DatabaseSync(`${__dirname}/../../assets/quran/quran.db`, { readOnly: true });

const EXAMPLES: readonly [number, number, string, string][] = [
  [17, 2, 'من', 'دوني'],
  [2, 4, 'من', 'قبلك'],
  [2, 41, 'ثمنا', 'قليلا'],
  [2, 27, 'من', 'بعد'],
  [2, 4, 'بما', 'أنزل'],
  [2, 102, 'هم', 'بضارين'],
  [2, 256, 'قد', 'تبين'],
  [2, 60, 'عينا', 'قد'],
  [2, 95, 'أبدا', 'بما'],
  [2, 48, 'شيا', 'ولا'],
  [2, 13, 'كما', 'ءامن'],
  [4, 12, 'من', 'ذلك'],
  [2, 11, 'قالوا', 'إنما'],
  [2, 61, 'عصوا', 'وكانوا'],
  [2, 278, 'الربوا', 'إن'],
  [4, 135, 'تلوۥا', 'أو'],
];

const bare = (w: string) => w.replace(/[\p{M}\u0640\u00A0]/gu, '').replace(/ٱ/g, 'ا').split('\u06DD')[0].trim();

it('dumps the pairs', () => {
  const out = [];
  for (const [sura, aya, a, b] of EXAMPLES) {
    const { g, page } = (db.prepare("SELECT g, page FROM ayahs WHERE riwaya = 'hafs' AND sura = ? AND aya = ?").all(sura, aya) as { g: number; page: number }[])[0];
    const lines = (db.prepare("SELECT kind, pieces, width, shown, tajweed FROM mushaf WHERE riwaya = 'hafs' AND page = ? ORDER BY line").all(page) as { kind: string; pieces: string; width: number; shown: string | null; tajweed: string | null }[])
      .filter((r) => r.kind === 'txt')
      .map((r) => ({ k: 'txt', p: JSON.parse(r.pieces), w: r.width, ...(r.shown ? { d: JSON.parse(r.shown), dw: r.width } : {}), ...(r.tajweed ? { j: JSON.parse(r.tajweed) } : {}) }) as MushafLine);
    const ws = ayahWordsOn(lines, g);
    const i = ws.findIndex((w, k) => bare(w.text) === a && bare(ws[k + 1]?.text ?? '') === b);
    const p = pairAt(ws, i);
    out.push({ sura, aya, words: [ws[i], ws[i + 1]].map((w) => ({ text: splitAyahNumber(w.text)[0], runs: w.runs ?? [] })), pair: p });
  }
  writeFileSync(process.env.PAIR_DUMP ?? '/tmp/pairs.json', JSON.stringify(out));
});
