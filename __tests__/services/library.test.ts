/** The library's files on the phone: a book is here only when it is whole. */
const mockDisk = new Map<string, string>();
const mockGot: string[] = [];
let mockAnswer: (url: string) => string | null = () => 'x'.repeat(900);
jest.mock('expo-file-system', () => {
  const join = (parts: unknown[]) => parts.map((p) => (typeof p === 'string' ? p : (p as { uri: string }).uri)).join('/');
  class File {
    uri: string;
    constructor(...p: unknown[]) { this.uri = join(p); }
    get name() { return this.uri.split('/').pop()!; }
    get parentDirectory() { return new Directory(this.uri.split('/').slice(0, -1).join('/')); }
    get exists() { return mockDisk.has(this.uri); }
    get size() { return mockDisk.get(this.uri)?.length ?? 0; }
    async text() { return mockDisk.get(this.uri)!; }
    delete() { mockDisk.delete(this.uri); }
    async move(to: File) { mockDisk.set(to.uri, mockDisk.get(this.uri)!); mockDisk.delete(this.uri); }
    static async downloadFileAsync(url: string, to: File) {
      mockGot.push(url);
      const x = mockAnswer(url);
      if (x === null) throw new Error('offline');
      mockDisk.set(to.uri, x);
      return to;
    }
  }
  class Directory {
    uri: string;
    constructor(...p: unknown[]) { this.uri = join(p); }
    get exists() { return true; }
    create() {}
    get name() { return this.uri.split('/').pop()!; }
    list() {
      const under = [...mockDisk.keys()].filter((k) => k.startsWith(`${this.uri}/`)).map((k) => k.slice(this.uri.length + 1).split('/'));
      return [...new Map(under.map((p) => [p[0], p.length > 1 ? new Directory(this, p[0]) : new File(this, p[0])])).values()];
    }
    delete() { for (const k of [...mockDisk.keys()]) if (k.startsWith(`${this.uri}/`)) mockDisk.delete(k); }
  }
  return { File, Directory, Paths: { document: new Directory('doc'), cache: new Directory('cache') } };
});
const mockPdf = { count: jest.fn(async (_p: string) => 12), draw: jest.fn(async (_p: string, _n: number, _w: number, out: string) => { mockDisk.set(out, 'jpg'); return true; }) };
jest.mock('../../modules/prayer-vibration', () => ({ prayerVibration: { pdfCount: (p: string) => mockPdf.count(p), pdfPage: (p: string, n: number, w: number, o: string) => mockPdf.draw(p, n, w, o) } }));
import { cleanCatalog, cleanIndex } from '../../src/domain/library';
import { aboutBook, bookInfo, bringBook, coverUrl, drawnPage, isWhole, keepDrawn, newBooks, newCatalog, readBook, removeBook, savedBooks, savedCatalog, sendComment } from '../../src/services/library';

const raw = { books: [
  { id: 1, lib: 'hadith', title: 'أ', by: 'ب', kind: 'text', ver: 2, bytes: 9, toc: [['باب']] },
  { id: 2, lib: 'child', title: 'ت', by: 'ث', kind: 'pages', ver: 1, bytes: 9, n: 9, shape: 1.4, toc: [['أول', 1]] },
] };
const [text, pages] = cleanIndex(raw)!;
beforeEach(() => {
  mockDisk.clear();
  mockGot.length = 0;
});

it('brings a text book once, reads it, and refuses a page of the site in its place', async () => {
  mockAnswer = () => '<!doctype html>';
  await expect(bringBook(text)).rejects.toThrow();
  expect([isWhole(text), mockDisk.size, await readBook(text)]).toEqual([false, 0, null]);
  mockAnswer = () => JSON.stringify({ ch: [{ t: 'باب', b: [['p', 'كلام']] }] });
  mockDisk.set('doc/library/1/1.json', 'old');
  await Promise.all([bringBook(text), bringBook(text)]);
  expect(mockGot.filter((u) => u.endsWith('/books/1.json?v=2'))).toHaveLength(2);
  // The older version gave way.
  expect([...mockDisk.keys()]).toEqual(['doc/library/1/2.json']);
  expect((await readBook(text))![0].t).toBe('باب');
  removeBook(1);
  expect([isWhole(text), await readBook(text)]).toEqual([false, null]);
});

it('a cut book of pages is not whole, and goes on from where it stopped', async () => {
  mockAnswer = (u) => (/\/5\.webp/.test(u) ? null : 'x'.repeat(900));
  await expect(bringBook(pages)).rejects.toThrow();
  expect(isWhole(pages)).toBe(false);
  await new Promise((r) => setTimeout(r, 5));
  const had = mockDisk.size;
  mockGot.length = 0;
  mockAnswer = () => 'x'.repeat(900);
  const heard: number[] = [];
  await bringBook(pages, (p) => heard.push(p));
  expect([isWhole(pages), mockGot.length, heard[heard.length - 1]]).toEqual([true, 9 - had, 1]);
  expect(heard).toEqual([...heard].sort((a, b) => a - b));
});

it('keeps the list for the next opening, and an answer that is not a list changes nothing', async () => {
  const reply = (body: unknown, ok = true) => { global.fetch = jest.fn(async () => ({ ok, json: async () => body })) as never; };
  expect(await savedBooks()).toBeNull();
  reply(raw);
  expect((await newBooks()).map((b) => b.id)).toEqual([1, 2]);
  reply({ error: 1 });
  await expect(newBooks()).rejects.toThrow();
  reply(raw, false);
  await expect(newBooks()).rejects.toThrow();
  expect((await savedBooks())!.map((b) => b.id)).toEqual([1, 2]);
});

it('adds the books their owners sent, says so of them, and goes on without that list when it is not there', async () => {
  const own = { ...raw.books[1], id: 9000001, from: 'owner', url: 'https://elsewhere.example/' };
  let added: unknown = { v: 1, books: [own, { ...own, id: 1 }, { id: 'x' }] };
  global.fetch = jest.fn(async (url: string) => {
    if (!url.endsWith('/added.json')) return { ok: true, json: async () => raw };
    return { ok: true, json: async () => { if (added === null) throw new SyntaxError('<!doctype'); return added; } };
  }) as never;
  const got = await newBooks();
  expect(got.map((b) => [b.id, b.owner, b.url])).toEqual([[1, false, ''], [2, false, ''], [9000001, true, '']]);
  expect((await savedBooks())!.map((b) => b.id)).toEqual([1, 2, 9000001]);
  for (added of [null, {}, []]) expect((await newBooks()).map((b) => b.id)).toEqual([1, 2]);
});

const BASE = 'https://d1.islamhouse.com/data/';
const rawList = { v: 1, base: BASE, books: [[70, 'شرح', 'ع', 'a', 12, 1.4, 1, 0, 'ar/ih_books/w1.pdf', 'ar/ih_books/w2.pdf'], [71, 'x', '', 'a', 3, 1.4, 0, 1]] };
const [source, bare] = cleanCatalog(rawList, 'ar')!;

it('brings a book of the source as its own file, refuses what is not a PDF, draws a page once, and lets go of the drawn pages of other books', async () => {
  expect([coverUrl(source), coverUrl(bare)]).toEqual(['https://sabil-elmomneen.org/library/small/70.webp', null]);
  mockAnswer = () => '<!doctype html>';
  mockPdf.count.mockResolvedValueOnce(0);
  await expect(bringBook(source)).rejects.toThrow();
  expect([isWhole(source), mockDisk.size]).toEqual([false, 0]);
  await bringBook(source);
  expect([isWhole(source), mockGot[mockGot.length - 1], [...mockDisk.keys()]]).toEqual([true, `${BASE}ar/ih_books/w1.pdf`, ['doc/library/70/0.pdf']]);
  const [a, b] = await Promise.all([drawnPage(source, 3, 900), drawnPage(source, 3, 900)]);
  expect([a, b, await drawnPage(source, 3, 900), mockPdf.draw.mock.calls.length]).toEqual(['cache/library/70/3-900.jpg', a, a, 1]);
  expect(mockPdf.draw).toHaveBeenCalledWith('doc/library/70/0.pdf', 3, 900, 'cache/library/70/3-900.jpg');
  mockDisk.set('cache/library/5/1-900.jpg', 'old');
  keepDrawn(70);
  expect([mockDisk.has('cache/library/5/1-900.jpg'), mockDisk.has('cache/library/70/3-900.jpg')]).toEqual([false, true]);
  mockPdf.draw.mockResolvedValueOnce(false);
  expect(await drawnPage(source, 4, 900)).toBeNull();
  // A book with no file at the source is never asked for.
  await expect(bringBook(bare)).rejects.toThrow();
});

it('keeps the source’s list of each language; a page of the site in its place changes nothing; it is old after three days', async () => {
  mockAnswer = () => JSON.stringify(rawList);
  expect(await savedCatalog('ar')).toBeNull();
  expect((await newCatalog('ar')).map((x) => x.id)).toEqual([70, 71]);
  expect(await savedCatalog('ar')).toMatchObject({ old: false, books: [{ id: 70 }, { id: 71 }] });
  mockAnswer = () => '<!doctype html>';
  await expect(newCatalog('ar')).rejects.toThrow();
  expect((await savedCatalog('ar'))!.books).toHaveLength(2);
  const clock = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 4 * 86_400_000);
  expect((await savedCatalog('ar'))!.old).toBe(true);
  clock.mockRestore();
  expect(await savedCatalog('en')).toBeNull();
});

it('sends a comment with the book’s name and page, and says what went wrong; what is written of a book may not come', async () => {
  const reply = (status: number, body: unknown = {}) => { global.fetch = jest.fn(async () => ({ ok: status < 300, status, json: async () => body })) as never; };
  reply(201);
  expect(await sendComment(source, ' كتاب نافع جدًا ', '', 'ar')).toBeNull();
  const [url, init] = jest.mocked(global.fetch).mock.calls[0] as [string, { body: string }];
  expect([url, JSON.parse(init.body)]).toEqual(['https://sabil-elmomneen.org/api/submissions', { kind: 'BOOK_COMMENT', lang: 'ar', subject: 'تعليق على كتاب: شرح', message: 'كتاب نافع جدًا\n\nhttps://sabil-elmomneen.org/books/70', website: '' }]);
  reply(429);
  expect(await sendComment(source, 'كتاب نافع جدًا', 'a@b.co', 'ar')).toBe('tooMany');
  global.fetch = jest.fn(async () => { throw new Error('offline'); }) as never;
  expect([await sendComment(source, 'كتاب نافع جدًا', '', 'ar'), await aboutBook(source)]).toEqual(['failed', '']);
  reply(200, { 70: 'وصف' });
  expect(await aboutBook(source)).toBe('وصف');
});

it('asks the site for what is known of a book once, and with no network knows nothing', async () => {
  global.fetch = jest.fn(async () => { throw new Error('offline'); }) as never;
  expect(await bookInfo(source)).toMatchObject({ about: '', intro: null, index: [], firstPages: [] });
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ about: 'شرح', firstPages: ['/api/library/books/70/pages/3.webp'] }) })) as never;
  expect(await bookInfo(source)).toMatchObject({ about: 'شرح', firstPages: [{ page: 3, uri: 'https://sabil-elmomneen.org/api/library/books/70/pages/3.webp' }] });
  await bookInfo(source);
  expect(jest.mocked(global.fetch).mock.calls).toEqual([['https://sabil-elmomneen.org/api/library/books/70']]);
});
