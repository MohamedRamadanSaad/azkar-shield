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
    list() { return [...mockDisk.keys()].filter((k) => k.startsWith(`${this.uri}/`)).map((k) => new File(k)); }
    delete() { for (const k of [...mockDisk.keys()]) if (k.startsWith(`${this.uri}/`)) mockDisk.delete(k); }
  }
  return { File, Directory, Paths: { document: new Directory('doc') } };
});
import { cleanIndex } from '../../src/domain/library';
import { bringBook, isWhole, newBooks, readBook, removeBook, savedBooks } from '../../src/services/library';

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
