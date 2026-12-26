/** The academies in every language of the app (Mohamed, 24 Dec: they were missing from the English app). */
import { COUNTRIES, searchCountries } from '../../src/domain/academy';
import { countryIn } from '../../src/data/countryNames';
import { SAHABA } from '../../src/data/sahaba';
import { sahabiIn, sahabiName } from '../../src/data/sahabaI18n';
import { academyText, MUTUN, setAcademyLang } from '../../src/i18n/academy';

const ARABIC = /[\u0621-\u064a\u0660-\u0669،]/;
/** What must not be left from the Arabic: any of its script, or in Urdu the letters and digits Urdu writes differently. */
const left = (lang: string) => (lang === 'ur' ? /[\u0629\u0643\u0649\u064a\u0660-\u0669]/ : ARABIC);
const OTHERS = ['en', 'fr', 'de', 'pt', 'ur'] as const;
afterEach(() => setAcademyLang('ar'));

/** Every word of a table; a word that takes numbers or names is asked with plain ones. */
const words = (x: unknown, path = ''): [string, string][] => {
  if (typeof x === 'string') return [[path, x]];
  if (typeof x === 'function') return [1, 2, 5].map((n) => [path, String((x as (...a: unknown[]) => unknown)(n, String(n), String(n), String(n)))]);
  return Object.entries(x as object).flatMap(([k, v]) => words(v, `${path}.${k}`));
};

it.each(OTHERS)('says every word of the academies in %s, with no Arabic left but the dhikr', (lang) => {
  setAcademyLang('ar');
  const arabic = words(academyText).map(([path]) => path);
  setAcademyLang(lang);
  const said = words(academyText);
  expect(said.map(([path]) => path)).toEqual(arabic);
  for (const [path, text] of said) {
    expect(`${path}: ${text}`).not.toMatch(/undefined|\[object|·/);
    if (path !== '.dhikr.text') expect([path, left(lang).test(text)]).toEqual([path, false]);
    if (path !== '.comma') expect([path, text.trim()]).toEqual([path, text]);
    expect([path, text !== '']).toEqual([path, true]);
  }
  expect(academyText.join.matn).toHaveLength(MUTUN.length);
});

it.each(OTHERS)('tells every companion and names every country in %s', (lang) => {
  const all = SAHABA.map((x) => sahabiIn(x, lang));
  expect(all).toHaveLength(60);
  expect(new Set(all.map((x) => x.name)).size).toBe(60);
  for (const [i, x] of all.entries()) {
    for (const part of [x.name, x.title, x.story, x.source]) expect([SAHABA[i].name, part !== '' && !left(lang).test(part)]).toEqual([SAHABA[i].name, true]);
    // The number of the hadith stays the same.
    expect(x.source.match(/\d+/g) ?? []).toEqual((SAHABA[i].source.match(/[٠-٩]+/g) ?? []).map((n) => [...n].map((d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).join('')));
  }
  expect(sahabiName('اسم لا نعرفه', lang)).toBe('اسم لا نعرفه');
  expect(new Set(COUNTRIES.map((c) => countryIn(c, lang))).size).toBe(COUNTRIES.length);
  expect(searchCountries(countryIn(COUNTRIES[0], lang).toLowerCase(), (c) => countryIn(c, lang))[0][0]).toBe('EG');
});

it('finds a country without its accents', () => {
  expect(searchCountries('algerie', (c) => countryIn(c, 'fr')).map((c) => c[0])).toEqual(['DZ']);
  expect(searchCountries('الجزائر', (c) => countryIn(c, 'fr')).map((c) => c[0])).toEqual(['DZ']);
});
