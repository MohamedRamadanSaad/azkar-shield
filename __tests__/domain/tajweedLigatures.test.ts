/**
 * No tajweed colour cuts inside a letter's shape (Mohamed, 20 Dec: «إِلَّآ», «أَلَآ», «لَّا» drawn as a lam
 * and an alef apart, «أي حرف مينفعش يظهر إلا بشكله الصحيح»). Android shapes each coloured span on its own,
 * so a cut inside a ligature of the KFGQPC font (lam-alef, the name of Allah, a letter fused with its
 * tatweel…) or between a letter and its marks changes what is drawn. Where a cut may fall was found with
 * HarfBuzz and the font itself (scripts/quran/ligature-cuts.py --sample); the cuts in the data were moved
 * by scripts/quran/ligature_safe.py, and the check over all 604 pages runs in the build.
 */
import { joinedPieces, tajweedPieces } from '../../src/domain/tajweed';
import { tokensOf } from '../../src/ui/mushaf/MushafPage';
import type { MushafLine } from '../../src/services/quranText';

/* eslint-disable @typescript-eslint/no-require-imports */
const sample = require('../../scripts/quran/sample.json') as { pages: { page: number; lines: MushafLine[] }[] };
const unsafe = require('../../scripts/quran/ligature-sample.json') as Record<string, number[]>;
/* eslint-enable @typescript-eslint/no-require-imports */

const ZWJ = '\u200D';
/** Where the app's pieces cut a word, as indexes into the word itself (the joiners left out). */
const cutsOf = (word: string, runs: readonly (readonly [number, number, number])[]) => {
  const out: number[] = [];
  let at = 0;
  const pieces = joinedPieces(tajweedPieces(word, runs));
  pieces.forEach(([t], i) => {
    at += t.split(ZWJ).join('').length;
    if (i < pieces.length - 1) out.push(at);
  });
  return { out, pieces };
};

const words = sample.pages.flatMap((p) =>
  p.lines.flatMap((l) => (l.k === 'txt' && l.j ? tokensOf(l.d ?? l.p, l.j).filter((t) => t.runs?.length).map((t) => ({ page: p.page, ...t })) : [])),
);

describe('tajweed colours keep every letter in its shape', () => {
  it('has the coloured words of the sample pages, each with the places found by HarfBuzz', () => {
    expect(words.length).toBeGreaterThan(600);
    for (const w of words) expect({ word: w.text, known: w.text in unsafe }).toEqual({ word: w.text, known: true });
  });

  it('never cuts where the font would draw another shape, nor between a letter and its marks', () => {
    const bad: string[] = [];
    for (const w of words) {
      const { out, pieces } = cutsOf(w.text, w.runs!);
      const no = new Set(unsafe[w.text]);
      for (const c of out) if (no.has(c)) bad.push(`p${w.page} ${w.text} @${c}`);
      for (const [t] of pieces) if (/^\p{Mn}/u.test(t.split(ZWJ).join(''))) bad.push(`p${w.page} ${w.text}: a piece starts with a mark`);
    }
    expect(bad).toEqual([]);
  });

  it('keeps lam and alef in one piece on page 3 («إِلَّآ», «أَلَآ», «لَّا»), coloured with the alef\'s madd', () => {
    const page3 = words.filter((w) => w.page === 3);
    const lamAlef = page3.filter((w) => /ل\p{Mn}*[اآأإٱ]/u.test(w.text));
    expect(lamAlef.length).toBeGreaterThan(5);
    for (const w of lamAlef) {
      for (const [t] of joinedPieces(tajweedPieces(w.text, w.runs!))) {
        const plain = t.split(ZWJ).join('');
        // A piece never ends on a lam whose alef opens the next piece.
        expect({ word: w.text, piece: plain, splitsLamAlef: /ل\p{Mn}*$/u.test(plain) && w.text.includes(`${plain}`) && /^[اآأإٱ]/u.test(w.text.slice(w.text.indexOf(plain) + plain.length)) }).toEqual({ word: w.text, piece: plain, splitsLamAlef: false });
      }
    }
    const illa = page3.find((w) => /^إ\p{Mn}*ل\p{Mn}*[اآ]/u.test(w.text));
    expect(illa).toBeDefined();
    const coloured = joinedPieces(tajweedPieces(illa!.text, illa!.runs!)).filter(([, r]) => r >= 0).map(([t]) => t.split(ZWJ).join(''));
    expect(coloured.some((t) => t.startsWith('ل'))).toBe(true);
  });
});
