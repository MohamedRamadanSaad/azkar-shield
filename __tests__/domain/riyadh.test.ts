/**
 * رياض الصالحين: the data as the site has it, and the reader's favourites and notes.
 */
import { RIYADH_PAGES } from '../../src/data/riyadh';
import { RIYADH_PAGES as EN } from '../../src/data/riyadh.en';
import { RIYADH_BOOKS_EN, RIYADH_SOURCE, RIYADH_TITLES_EN, RIYADH_TOC } from '../../src/data/riyadhToc';
import {
  bareTitle,
  blockText,
  bookIndexOf,
  cleanRiyadh,
  placeAt,
  DEFAULT_RIYADH,
  exportNotes,
  groupByBook,
  hadithNumber,
  pageHadiths,
  riyadhBooks,
  importNotes,
  searchHadiths,
  searchTitles,
  setNote,
  toggleIn,
  withoutNumber,
  type RiyadhSpan,
} from '../../src/domain/riyadh';
import { searchable } from '../../src/domain/hisn';

describe('the book', () => {
  it('has the introduction pages and the 372 chapters, in order', () => {
    const chapters = RIYADH_TOC.filter((e) => e.n !== undefined);
    expect(chapters).toHaveLength(372);
    expect(chapters.map((e) => e.n)).toEqual(Array.from({ length: 372 }, (_, i) => i + 1));
    expect(RIYADH_TOC[0].p).toBe(1);
    expect(RIYADH_PAGES).toHaveLength(RIYADH_TOC.length);
    expect(RIYADH_PAGES.map((p) => p.p)).toEqual(RIYADH_TOC.map((e) => e.p));
  });

  it('numbers the 1896 hadiths 1…1896 in order, one hadith block each', () => {
    const nums = RIYADH_PAGES.flatMap((p) => pageHadiths(p).map((h) => h.n));
    expect(nums).toEqual(Array.from({ length: 1896 }, (_, i) => i + 1));
    expect(RIYADH_SOURCE.hadiths).toBe(1896);
    // The site's own typo «3/134» for 1134 is numbered by its place, its text left as it is.
    const p209 = pageHadiths(RIYADH_PAGES.find((p) => p.p === 209)!);
    expect(p209.find((h) => h.n === 1134) && blockText(p209.find((h) => h.n === 1134)!.b)).toMatch(/^3\/134/);
  });

  it('keeps the first hadith word for word, with the Prophet’s words marked', () => {
    const first = pageHadiths(RIYADH_PAGES.find((p) => p.p === 5)!).find((h) => h.n === 1)!.b;
    expect(searchable(blockText(first))).toContain('انما الاعمال بالنيات');
    expect(searchable(blockText(first))).toContain('متفق علي صحته');
    const marked = first.slice(1).find((s) => typeof s !== 'string' && s[0] === 'n') as readonly [string, string];
    expect(searchable(marked[1]).startsWith('«انما الاعمال')).toBe(true);
  });

  it('groups the chapters under their books, the introduction first', () => {
    const groups = groupByBook(RIYADH_TOC);
    expect(groups[0].book).toBeNull();
    expect(groups[1].book).toBe('');
    expect(groups[1].items[0].n).toBe(1);
    expect(groups.slice(2).map((g) => g.book)).toEqual(expect.arrayContaining(['كتاب الأدب', 'كتاب الفضائل', 'كتاب المنثورات والمُلَح']));
    expect(groups.slice(2).every((g) => g.book!.startsWith('كتاب'))).toBe(true);
  });

  it('has the site’s eighteen books, each heading on the page it opens', () => {
    const books = riyadhBooks(RIYADH_TOC);
    const named = books.filter((b) => b.book);
    // The site put five headings at the end of the page before; they open their own books now.
    expect(named.map((b) => b.book)).toEqual(
      expect.arrayContaining(['كتاب آداب السفر', 'كتاب الصلاة عَلَى رَسُول الله صلى الله عليه وسلم', 'كتاب الأذكــار', 'كتاب الدّعوات', 'كتاب الأمور المنهي عنها']),
    );
    expect(named).toHaveLength(18);
    expect(books.find((b) => b.book === 'كتاب حمد الله تعالى وشكره')).toMatchObject({ chapters: 1, first: 1393, last: 1396 });
    expect(books.find((b) => b.book === 'كتاب آداب السفر')).toMatchObject({ chapters: 14, first: 956, last: 990 });
    // Every chapter is in exactly one book, and the books follow one another.
    expect(books.reduce((n, b) => n + b.chapters, 0)).toBe(372);
    for (const [a, b] of books.slice(1).map((b, i) => [books[i], b])) if (a.last && b.first) expect(b.first).toBe(a.last + 1);
    expect(named.every((b) => RIYADH_BOOKS_EN[b.book!])).toBe(true);
    // No book heading is left at the end of a page.
    for (const pg of RIYADH_PAGES) expect(blockText(pg.b[pg.b.length - 1]).trim()).not.toMatch(/^كتاب [^(]{0,100}$/);
  });

  it('finds the contents entry of a page', () => {
    const books = riyadhBooks(RIYADH_TOC);
    expect(bookIndexOf(books, 1)).toBe(0);
    expect(bookIndexOf(books, 5)).toBe(1);
    expect(books[bookIndexOf(books, 170)].book).toBe('كتاب آداب السفر');
    expect(bookIndexOf(books, 9999)).toBe(0);
  });

  it('has an English page and title for every chapter', () => {
    expect(EN).toHaveLength(RIYADH_PAGES.length);
    expect(RIYADH_TOC.filter((e) => e.n !== undefined).every((e) => !!RIYADH_TITLES_EN[e.p])).toBe(true);
  });

  it('numbers each English hadith as its Arabic one (the English site writes «74/1», book number first)', () => {
    const arH = new Map(RIYADH_PAGES.map((p) => [p.p, pageHadiths(p).map((h) => h.n)]));
    let shared = 0;
    for (const p of EN) {
      const en = pageHadiths(p).map((h) => h.n);
      const ar = arH.get(p.p) ?? [];
      expect(en.every((n) => ar.includes(n))).toBe(true);
      expect([...en].sort((a, b) => a - b)).toEqual(en);
      shared += en.length;
    }
    expect(shared).toBeGreaterThan(1880);
    expect(pageHadiths(EN.find((p) => p.p === 11)!)[0].n).toBe(74);
  });

  it('shows the verses in the Madinah mushaf’s text, and only verses as verses', () => {
    const spans = RIYADH_PAGES.flatMap((p) => p.b.flatMap((b) => b.slice(1))).filter((s) => typeof s !== 'string') as (readonly [string, string])[];
    const mushaf = spans.filter((s) => s[0] === 'm');
    expect(mushaf.length).toBeGreaterThan(650);
    // عبس ٣٧ with its sukun and tanween, as the reviewer found it missing on the site.
    expect(mushaf.some((s) => s[1].includes('يَوۡمَئِذࣲ شَأۡنࣱ'))).toBe(true);
    // A book's name in brackets is not shown as a verse.
    expect(spans.some((s) => s[0] === 'b' && s[1].includes('جامع العلوم والحكم'))).toBe(true);
    expect(spans.some((s) => (s[0] === 'm' || s[0] === 'v') && s[1].includes('جامع العلوم'))).toBe(false);
  });

  it('streams each chapter from the site', () => {
    const withAudio = RIYADH_PAGES.filter((p) => p.a);
    expect(withAudio.length).toBeGreaterThan(300);
    expect(withAudio.every((p) => /^https:\/\/.+\.mp3$/.test(p.a!))).toBe(true);
  });
});

describe('reading helpers', () => {
  it('reads the hadith numbers and drops them from the text', () => {
    const b = ['q', '12/345 ــ وعن أبي هريرة'] as const;
    expect(hadithNumber(b)).toEqual({ inChapter: 12, inBook: 345 });
    expect(withoutNumber(b.slice(1) as RiyadhSpan[])).toEqual(['وعن أبي هريرة']);
    expect(bareTitle('12 ــ باب التوبة')).toBe('باب التوبة');
  });

  it('finds chapters by words or number, and hadiths by words or number', () => {
    expect(searchTitles(RIYADH_TOC, 'التوبه').some((e) => e.n === 2)).toBe(true);
    expect(searchTitles(RIYADH_TOC, '3').some((e) => e.n === 3)).toBe(true);
    expect(searchHadiths(RIYADH_PAGES, 'انما الاعمال بالنيات')[0].hadith).toBe(1);
    expect(searchHadiths(RIYADH_PAGES, '1100')[0]).toMatchObject({ hadith: 1100 });
  });
});

describe('favourites and notes', () => {
  it('cleans what was saved, whatever it holds', () => {
    expect(cleanRiyadh(undefined)).toEqual(DEFAULT_RIYADH);
    expect(cleanRiyadh({ favPages: [5, 5, 'x', -1], favHadiths: [1, 2.5], notes: { 5: 'نية', x: 'y', 6: '   ' }, last: 6, font: 99 })).toEqual({
      favPages: [5],
      favHadiths: [1],
      notes: { '5': 'نية' },
      last: 6,
      at: null,
      mark: null,
      font: 4,
      seen: false,
    });
    expect(cleanRiyadh({ seen: true }).seen).toBe(true);
  });

  it('adds and removes, and saves an empty note as none', () => {
    expect(toggleIn([1, 2], 2)).toEqual([1]);
    expect(toggleIn([1], 2)).toEqual([1, 2]);
    expect(setNote({ '5': 'a' }, 5, ' ')).toEqual({});
    expect(setNote({}, 7, 'الصبر')).toEqual({ '7': 'الصبر' });
  });

  it('exports and imports, merging without losing anything', () => {
    const mine = { ...DEFAULT_RIYADH, notes: { '5': 'mine' }, favPages: [5] };
    const file = exportNotes({ ...DEFAULT_RIYADH, notes: { '7': 'theirs' }, favPages: [7], favHadiths: [3] });
    expect(importNotes(mine, file)).toEqual({ ...mine, notes: { '5': 'mine', '7': 'theirs' }, favPages: [5, 7], favHadiths: [3] });
    expect(importNotes(mine, '{"kind":"other"}')).toBeNull();
    expect(importNotes(mine, 'not json')).toBeNull();
  });
});

describe('the reader’s place and bookmark', () => {
  it('is the last hadith begun above the top of the screen, and how far into it', () => {
    const tops = new Map([[3, 1700], [1, 200], [2, 900]]);
    expect(placeAt(tops, 0)).toEqual({ h: null, y: 0 });
    expect(placeAt(tops, 120)).toEqual({ h: null, y: 120 });
    expect(placeAt(tops, 890)).toEqual({ h: 2, y: 0 });
    expect(placeAt(tops, 1650)).toEqual({ h: 2, y: 750 });
    expect(placeAt(tops, 5000)).toEqual({ h: 3, y: 3300 });
  });
  it('is read back only when whole', () => {
    expect(cleanRiyadh({ last: 5, at: { h: 2, y: 30 }, mark: { p: 5, h: 3 } })).toMatchObject({ at: { h: 2, y: 30 }, mark: { p: 5, h: 3 } });
    expect(cleanRiyadh({ at: { h: 2, y: 30 }, mark: { p: 'x', h: 3 } })).toMatchObject({ at: null, mark: null });
    expect(cleanRiyadh({ last: 5, at: { h: 2 } }).at).toBeNull();
  });
});
