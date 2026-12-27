import { linePlace, linesOf } from '../../src/ui/mushaf/MushafPage';
import { keepInView } from '../../src/ui/mushaf/MushafView';
import type { MushafLine } from '../../src/services/quranText';

// Mohamed, 27 Dec: «وأنا بسمع المفروض لما الآية تكون تحت المصحف يعمل سكرول لوحده».
const sample = require('../../scripts/quran/sample.json') as { pages: { page: number; lines: MushafLine[] }[] };
const page = sample.pages.find((p) => p.page === 582)!;

describe('the page moves with what is recited or heard', () => {
  it('knows the line of a word, and the lines of an ayah', () => {
    const texts = page.lines.map((l, i) => ({ l, i })).filter((x) => x.l.k === 'txt');
    const g = (texts[0].l as Extract<MushafLine, { k: 'txt' }>).p[0][0];
    expect(linesOf(page.lines, { g, w: 0 })).toEqual([texts[0].i, texts[0].i]);
    const last = texts.at(-1)!;
    const lastG = (last.l as Extract<MushafLine, { k: 'txt' }>).p.at(-1)![0];
    expect(linesOf(page.lines, { g: lastG })![1]).toBe(last.i);
    expect(linesOf(page.lines, { g: 0 })).toBeNull();
    expect(linePlace(page.lines, 582, 908, 'plain')).toEqual({ top: 4, pitch: 60 });
  });

  it('stays while the place and the two lines after it show, and brings it up when it goes below', () => {
    // Fifteen lines of 60 in a room of 500.
    expect(keepInView(0, [3, 3], 60, 0, 500)).toBeNull();
    expect(keepInView(0, [8, 8], 60, 0, 500)).toBe(480 - 125);
    expect(keepInView(0, [8, 8], 60, 355, 500)).toBeNull();
    // He went back to the top: the page goes back too.
    expect(keepInView(0, [1, 1], 60, 355, 500)).toBe(0);
    // An ayah taller than the room: its beginning is what matters.
    expect(keepInView(0, [2, 14], 60, 100, 500)).toBeNull();
  });
});
