/**
 * The fifteen places of prostration (a reader's report of al-Hajj 18, 2 Jan 2027): the Complex's font draws each of their words
 * whole with the line over it, so a word lengthened with a tatweel loses the line.
 */
import kashida from '../../scripts/quran/kashida.json';
import mushaf from '../../scripts/quran/mushaf.json';
import { SAJDAS } from '../../src/data/quranMeta';

type Piece = readonly [number, string];
const LINE = '\u06E4';
const words = (p: readonly Piece[]) => p.flatMap(([g, t]) => t.split(/[ \u00A0]/).filter((w) => w.includes(LINE)).map((w) => [g, w] as const));
const drawn = (mushaf as unknown as { page: number; lines: { k: string; p?: Piece[] }[] }[]).flatMap(({ page, lines }) =>
  lines.flatMap((l, i) => (l.k === 'txt' ? [{ page, own: l.p!, shown: (kashida as unknown as Record<string, Record<string, { p: Piece[] }>>)[page]?.[i]?.p ?? l.p! }] : [])),
);

it('draws every word under a sajda line as the Complex writes it, never lengthened', () => {
  const places = drawn.filter((l) => words(l.own).length);
  expect(places.map((l) => l.page)).toEqual([176, 251, 272, 293, 309, 334, 341, 365, 379, 416, 454, 480, 528, 589, 598]);
  places.forEach((l) => expect(words(l.shown)).toEqual(words(l.own)));
  expect(places.flatMap((l) => words(l.shown))).toHaveLength(26);
});

it('has the sign of the sajda at the end of each of the fifteen', () => {
  const signs = drawn.flatMap((l) => l.shown.filter(([, t]) => t.includes('\u06E9')).map(([g]) => g));
  expect(signs).toEqual(SAJDAS);
});
