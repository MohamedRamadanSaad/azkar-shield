import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { bookSpans, chapterOfPage, cleanCatalog, cleanChapters, cleanIndex, cleanInfo, cleanLibrary, cleanSame, listLang, DEFAULT_LIBRARY, dropMark, joinLists, markAt, marksOf, onSubject, putMark, readable, readAt, searchBook, searchTitles, type BookChapter } from '../../src/domain/library';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import { LIBRARY_TEXT } from '../../src/i18n/library';
import { BEFORE_TEXT } from '../../src/i18n/libraryBefore';
import { SHELVES_TEXT } from '../../src/i18n/libraryShelves';
import { aboutBook, bookInfo, bringBook, drawnPage, isWhole, newBooks, newCatalog, readBook, removeBook, sameBooks, savedBooks, savedCatalog, sendComment } from '../../src/services/library';
import { setLibrary } from '../../src/ui/library/useLibrary';
import { BackHandler, Linking, Share } from 'react-native';
import { AppShell } from '../../src/ui/AppShell';
import { ReaderScreen } from '../../src/ui/library/ReaderScreen';
import { AllBooksScreen, LibraryScreen } from '../../src/ui/library/LibraryScreens';
import { BookScreen } from '../../src/ui/library/BookScreen';
import { backTo } from '../../src/ui/navHistory';
import { at, renderWithApp } from '../helpers';

jest.mock('../../src/services/library', () => ({
  coverUrl: (b: { id: number }) => `https://x/covers/${b.id}.webp`,
  pageUri: (b: { id: number }, p: number) => `file:///${b.id}-${p}.webp`,
  savedBooks: jest.fn(), newBooks: jest.fn(), bringBook: jest.fn(), readBook: jest.fn(), bookNow: () => null, removeBook: jest.fn(),
  savedCatalog: jest.fn(), newCatalog: jest.fn(), isWhole: jest.fn(), drawnPage: jest.fn(), keepDrawn: jest.fn(), aboutBook: jest.fn(), bookInfo: jest.fn(), sendComment: jest.fn(), sameBooks: jest.fn(async () => new Map()),
  pageOf: (b: { id: number }) => `https://site/books/${b.id}`,
}));

const raw = {
  v: 1,
  books: [
    { id: 1, lib: 'hadith', also: ['mutun'], topic: 'hadith', title: 'عمدة الأحكام', by: 'المقدسي', kind: 'text', ver: 5, bytes: 600000, toc: [['كتاب الطهارة'], ['باب السواك'], ['كتاب الصلاة']] },
    { id: 2, lib: 'child', title: 'قصص الأنبياء', by: 'يزن الغانم', kind: 'pages', ver: 3, bytes: 9000000, n: 40, shape: 1.41, toc: [['المقدمة', 3], ['قصة آدم', 11], ['قصة نوح', 17]] },
    { id: 3, lib: 'child', part: 'parents', title: 'وصايا للوالدين', by: 'الجار الله', kind: 'text', ver: 1, bytes: 70000, toc: [['مقدمة']] },
  ],
};
const chapters: BookChapter[] = [
  { t: 'كتاب الطهارة', b: [['p', '١- عن عمر رضي الله عنه: «إنما الأعمال بالنيات»⟦1⟧ وقال تعالى: ﴿وَمَا أُمِرُوا﴾'], ['n', 1, 'رواه البخاري، كتاب السواك.']] },
  { t: 'باب السواك', b: [['h', 'فضله'], ['p', 'لولا أن أشق على أمتي لأمرتهم بالسِّواك'], ['v', 'أول البيت', 'آخره']] },
  { t: 'كتاب الصلاة', b: [['p', 'المواقيت']] },
];
const books = cleanIndex(raw)!;
const BASE = 'https://d1.islamhouse.com/data/';
const rows = [
  [1, 'عمدة الأحكام', 'المقدسي', 'ht', 0, 1.4, 1, 0, 'ar/ih_books/omda.pdf'],
  [70, 'شرح الواسطية', 'ابن عثيمين', 'a', 320, 1.4, 1, 0, 'ar/ih_books/w1.pdf', 'ar/ih_books/w2.pdf'],
  [71, 'كتاب محفوظ الحقوق', 'ابن عثيمين', 'a', 90, 1.4, 0, 1],
  [72, 'مجلة', '', 'z', 0, 1.4, 0, 0, 'ar/ih_books/m.pdf'],
];
const list = cleanCatalog({ v: 1, base: BASE, books: rows }, 'ar')!;
const english = cleanCatalog({ v: 1, base: BASE, books: [[90, 'The Creed', 'A. Author', 'a', 40, 1.5, 1, 0, 'en/ih_books/creed.pdf']] }, 'en')!;
const v = SHELVES_TEXT.ar;
const bring = jest.mocked(bringBook);
const read = jest.mocked(readBook);
const shell = () => <AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />;
const w = LIBRARY_TEXT.ar;
const last = (svc: { saveSettings: jest.Mock }) => svc.saveSettings.mock.calls[svc.saveSettings.mock.calls.length - 1][0].library;
const withKept = (kept: Record<number, number>, more = {}) => ({ ...DEFAULT_SETTINGS, library: { ...DEFAULT_LIBRARY, kept, ...more } });
const press = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};
// The phone's back button: the newest listener answers first, as on Android.
let listeners: (() => boolean | null | undefined)[] = [];
const hardware = () => { for (let i = listeners.length - 1; i >= 0; i -= 1) if (listeners[i]()) return; };
beforeEach(() => {
  listeners = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, fn) => {
    listeners.push(fn as never);
    return { remove: () => { listeners = listeners.filter((l) => l !== (fn as never)); } };
  });
  setLibrary({});
  jest.mocked(savedBooks).mockReset().mockResolvedValue(null);
  jest.mocked(newBooks).mockReset().mockResolvedValue(books);
  bring.mockReset().mockResolvedValue(undefined);
  read.mockReset().mockResolvedValue(chapters);
  jest.mocked(removeBook).mockReset();
  jest.mocked(savedCatalog).mockReset().mockResolvedValue(null);
  jest.mocked(newCatalog).mockReset().mockImplementation(async (l) => (l === 'en' ? english : list));
  jest.mocked(isWhole).mockReset().mockReturnValue(true);
  jest.mocked(drawnPage).mockReset().mockImplementation(async (b, p) => `file:///drawn/${b.id}-${p}.jpg`);
  jest.mocked(aboutBook).mockReset().mockResolvedValue('');
  jest.mocked(bookInfo).mockReset().mockResolvedValue(cleanInfo(null, 'https://site'));
  jest.mocked(sendComment).mockReset().mockResolvedValue(null);
});

describe('the library’s list and books', () => {
  it('takes only whole entries: a page of the site, a book with no index or a page past the end is left out', () => {
    expect(cleanIndex('<html>')).toBeNull();
    expect(books.map((b) => b.id)).toEqual([1, 2, 3]);
    expect(cleanIndex({ books: [{ ...raw.books[0], toc: [] }, { ...raw.books[0], id: '../x' }, { ...raw.books[1], lib: 'other' }, raw.books[0], raw.books[0]] })).toHaveLength(1);
    expect(cleanIndex({ books: [{ ...raw.books[1], toc: [['أ', 1], ['ب', 99]] }] })![0].toc).toEqual([{ t: 'أ', p: 1 }]);
    expect(cleanChapters({ ch: chapters })).toEqual(chapters);
    expect(cleanChapters({ ch: [{ t: 'أ', b: [['p']] }] })).toBeNull();
  });

  it('takes the source’s list: only its own files, each on its shelves, ours first with their file at the source', () => {
    expect(cleanCatalog('<html>', 'ar')).toBeNull();
    expect(cleanCatalog({ base: 'https://evil.example/', books: rows }, 'ar')).toBeNull();
    expect(cleanCatalog({ base: BASE, books: [[5, '\u200e\u2068أ\u2069', '', '', 9, 9, 1, 0, '../x.pdf', 'https://evil.example/a.pdf', 'ar/a.pdf'], [0, 'x'], ['7', 'x', '', '', 1, 1, 1, 0]] }, 'ar')!.map((b) => [b.id, b.title, b.shape, b.files, b.subjects])).toEqual([[5, 'أ', 1.414, [`${BASE}ar/a.pdf`], ['o']]]);
    const all = joinLists(books, list);
    expect(all.map((b) => b.id)).toEqual([1, 2, 3, 70, 71, 72]);
    expect([all[0].kind, all[0].files]).toEqual(['text', [`${BASE}ar/ih_books/omda.pdf`]]);
    expect(all.map(readable)).toEqual([true, true, true, true, false, false]);
    expect(onSubject(all, 'a').map((b) => b.id)).toEqual([70, 71]);
    expect(onSubject(all, 't').map((b) => b.id)).toEqual([1]);
    // The search finds a book of the list by its author, and does not repeat its name as a chapter.
    expect(searchTitles(all, 'عثيمين').map((x) => [x.book.id, x.at])).toEqual([[70, undefined], [71, undefined]]);
    expect(cleanLibrary({ lang: 'xx', saved: [70, 70, 'x', -1] })).toMatchObject({ lang: null, saved: [70] });
  });

  it('knows the chapter of a page, the parts of a paragraph, and finds words in titles, in the text and then in the footnotes', () => {
    expect([1, 11, 16, 40].map((p) => chapterOfPage(books[1], p))).toEqual([0, 1, 1, 2]);
    expect(bookSpans(chapters[0].b[0][1] as string).map((s) => s.k)).toEqual(['plain', 'saying', 'ref', 'plain', 'verse']);
    expect(bookSpans(chapters[0].b[0][1] as string).map((s) => s.s).join('|')).toContain('«إنما الأعمال بالنيات»|1|');
    expect(searchTitles(books, 'السواك')).toEqual([{ book: books[0], at: 1 }]);
    const hits = searchBook(1, chapters, 'السواك');
    // The words of the hadith first; the footnote opens at the paragraph it is on.
    expect(hits.map((h) => [h.at, h.block])).toEqual([[1, 1], [0, 0]]);
    expect(hits[0].snippet).toContain('بالسِّواك');
  });

  it('keeps his places, marks and notes, and repairs a broken settings file', () => {
    let l = putMark(putMark(readAt(DEFAULT_LIBRARY, 2, 17), 2, { id: 5, at: 9, x: 0.5, y: 0.5, note: ' هنا ' }), 2, { id: 6, at: 3, x: 0.2, y: 0.2, note: '' });
    expect(l).toMatchObject({ last: { id: 2, at: 17 }, at: { 2: 17 }, tapped: true });
    // In the order of the pages; a press near a mark finds it, one elsewhere does not.
    expect(marksOf(l, 2).map((m) => [m.id, m.note])).toEqual([[6, ''], [5, 'هنا']]);
    expect([markAt(marksOf(l, 2), 9, { x: 0.53, y: 0.49 })?.id, markAt(marksOf(l, 2), 9, { x: 0.53, y: 0.7 })?.id, markAt(marksOf(l, 2), 8, { x: 0.5, y: 0.5 })?.id]).toEqual([5, undefined, undefined]);
    expect(readAt(l, 2, 17)).toBe(l);
    expect(readAt(l, 2, 17, 4).pos).toEqual({ 2: 4 });
    l = dropMark(dropMark(l, 2, 5), 2, 6);
    expect(l.marks).toEqual({});
    expect(cleanLibrary({ font: 99, last: { id: 'x' }, marks: { 2: [{ id: 1, at: 2, x: 7, y: 0.1, note: 3 }, 'x'], x: [] }, kept: { 4: 'x', 5: 9 } })).toEqual({ ...DEFAULT_LIBRARY, marks: { 2: [{ id: 1, at: 2, note: '' }] }, kept: { 5: 9 } });
    expect(cleanIndex({ books: [{ ...raw.books[0], url: 'https://islamhouse.com/ar/books/1/' }, { ...raw.books[1], url: 'https://evil.example/' }] })!.map((x) => x.url)).toEqual(['https://islamhouse.com/ar/books/1/', '']);
    expect(mergeSettings({}).library).toEqual(DEFAULT_LIBRARY);
  });
});

describe('«المكتبة الإسلامية» and «المتون» (Mohamed, 29 Dec)', () => {
  it('sits in «المزيد» with «جديد»; a shelf, its books, a book’s page, then reading brings it; it is read chapter by chapter, with its index, and back goes step by step', async () => {
    let done = () => undefined as void;
    bring.mockImplementation((_b, on) => {
      on!(0.5);
      return new Promise((ok) => { done = ok; });
    });
    const { services } = await renderWithApp(shell(), { now: at(13) });
    await press('tab-more');
    expect(screen.queryByTestId('more-mutun')).toBeNull();
    await press('more-library');
    await waitFor(() => expect(screen.getByTestId('shelf-t')).toBeTruthy());
    await waitFor(() => expect(last(services).seen).toBe(true));
    // Every subject that has books is a shelf; all of its books are on a page of their own.
    expect(screen.queryByTestId('shelf-l')).toBeNull();
    await press('shelf-all-t');
    await waitFor(() => expect(screen.getByTestId('library-all')).toBeTruthy());
    expect(screen.getByTestId('all-count').props.children).toBe('كتاب واحد');
    await press('book-1');
    await waitFor(() => expect(screen.getByTestId('library-book')).toBeTruthy());
    expect([screen.getByTestId('book-start-text').props.children, !!screen.getByTestId('book-once')]).toEqual([v.read, true]);
    await press('book-start');
    expect(screen.getByTestId('book-start-text').props.children).toBe(`${v.bringing} ٥٠٪`);
    expect(screen.queryByTestId('library-reader')).toBeNull();
    await act(async () => done());
    await waitFor(() => expect(screen.getByTestId('library-reader')).toBeTruthy());
    expect(last(services).kept).toEqual({ 1: 5 });
    await act(async () => { hardware(); });
    await waitFor(() => expect(screen.getByTestId('library-book')).toBeTruthy());
    await press('chapter-0');
    await waitFor(() => expect(screen.getByTestId('library-reader')).toBeTruthy());
    // The whole screen: no header of the app and no tab bar.
    expect([screen.queryByTestId('tab-more'), screen.queryByTestId('top-back')]).toEqual([null, null]);
    expect(screen.getByText(w.footnotes)).toBeTruthy();
    await press('reader-next');
    await waitFor(() => expect(screen.getByTestId('reader-title-arabic').props.children).toBe('باب السواك'));
    expect(screen.getByTestId('reader-book-arabic').props.children).toBe('عمدة الأحكام، كتاب الطهارة');
    await waitFor(() => expect(last(services).last).toEqual({ id: 1, at: 1 }));
    // A press on a paragraph: a mark, then a note on it.
    await act(async () => { fireEvent.press(screen.getByTestId('para-1'), { nativeEvent: { pageY: 300 } }); });
    await press('spot-mark');
    await waitFor(() => expect(last(services).marks[1]).toEqual([expect.objectContaining({ at: 1, b: 1, note: '', w: 'لولا أن أشق على أمتي لأمرتهم بالسِّواك' })]));
    await act(async () => { fireEvent.press(screen.getByTestId('para-1'), { nativeEvent: { pageY: 300 } }); });
    expect(screen.queryByTestId('spot-mark')).toBeNull();
    await press('spot-note');
    await act(async () => { fireEvent.changeText(screen.getByTestId('reader-note-input'), 'للحفظ'); });
    await press('reader-note-save');
    await waitFor(() => expect(last(services).marks[1]).toEqual([expect.objectContaining({ note: 'للحفظ' })]));
    // The index, then his marks, from the side.
    await press('library-menu');
    await press('chapter-2');
    await waitFor(() => expect(screen.getByTestId('reader-title-arabic').props.children).toBe('كتاب الصلاة'));
    await press('library-menu');
    await press('drawer-tab-marks');
    await press(`go-mark-${last(services).marks[1][0].id}`);
    await waitFor(() => expect(screen.getByTestId('reader-title-arabic').props.children).toBe('باب السواك'));
    // The phone's back button, step by step: out of the reading (not through each chapter), the shelf, the library, «المزيد», home.
    const back = async () => { await act(async () => { hardware(); }); };
    await back();
    await waitFor(() => expect(screen.getByTestId('library-book')).toBeTruthy());
    expect([!!screen.getByText(w.resume), !!screen.getByTestId('book-marks')]).toEqual([true, true]);
    await back();
    await waitFor(() => expect(screen.getByTestId('library-all')).toBeTruthy());
    await back();
    await waitFor(() => expect(screen.getByTestId('library-screen')).toBeTruthy());
    await back();
    await waitFor(() => expect(screen.getByTestId('more-sheet')).toBeTruthy());
    await back();
    expect(screen.queryByTestId('more-sheet')).toBeNull();
    expect(screen.getByTestId('home-screen')).toBeTruthy();
  });

  it('the header’s arrow forgets what was opened after the page it goes to, so the phone’s back goes on back', () => {
    expect(backTo({ route: 'c', history: ['home', 'a', 'b'] }, 'a')).toEqual({ route: 'a', history: ['home'] });
    expect(backTo({ route: 'c', history: ['home'] }, 'a')).toEqual({ route: 'a', history: ['home'] });
  });

  it('names the author, the publisher and the source, and opens the book’s own page there', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    setLibrary({ books: cleanIndex({ books: [{ ...raw.books[0], pub: 'دار', url: 'https://islamhouse.com/ar/books/1/' }] })!, state: 'fresh' });
    await renderWithApp(<BookScreen id={1} onRead={jest.fn()} onBook={jest.fn()} onAll={jest.fn()} />, { now: at(13) });
    expect([!!screen.getByText('دار'), !!screen.getByText('المصدر')]).toEqual([true, true]);
    await press('book-source-open');
    expect(open).toHaveBeenCalledWith('https://islamhouse.com/ar/books/1/');
    open.mockRestore();
  });

  it('a book its owner sent says so, and «طلب نشر كتاب» opens the site’s page', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    setLibrary({ books: cleanIndex({ books: [{ ...raw.books[0], from: 'owner' }] })!, state: 'fresh' });
    const view = await renderWithApp(<BookScreen id={1} onRead={jest.fn()} onBook={jest.fn()} onAll={jest.fn()} />, { now: at(13) });
    expect([!!screen.getByText('صاحب الكتاب'), screen.queryByTestId('book-source-open')]).toEqual([true, null]);
    await view.unmount();
    // Beside the dark-mode button, on the library's own page.
    await renderWithApp(shell(), { now: at(13) });
    await press('tab-more');
    await press('more-library');
    await waitFor(() => expect(screen.getByTestId('library-screen')).toBeTruthy());
    await press('library-ask');
    expect(open).toHaveBeenCalledWith('https://sabil-elmomneen.org/books/add');
    open.mockRestore();
  });

  it('a book that cannot come says so and is not opened', async () => {
    bring.mockRejectedValue(new Error('offline'));
    const onRead = jest.fn();
    setLibrary({ books, state: 'fresh' });
    await renderWithApp(<BookScreen id={2} onRead={onRead} onBook={jest.fn()} onAll={jest.fn()} />, { now: at(13) });
    await press('book-start');
    await waitFor(() => expect(screen.getByTestId('library-failed')).toBeTruthy());
    expect([onRead.mock.calls.length, screen.getByTestId('book-start-text').props.children]).toEqual([0, v.read]);
  });

  it('a book of the source’s list: read here, its volumes from the source, kept for later, shared, and its author’s books', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    jest.mocked(aboutBook).mockResolvedValue('شرح لطيف على العقيدة الواسطية');
    const [onRead, onAll] = [jest.fn(), jest.fn()];
    setLibrary({ books, lists: { ar: list }, state: 'fresh' });
    const { services } = await renderWithApp(<BookScreen id={70} onRead={onRead} onBook={jest.fn()} onAll={onAll} />, { now: at(13) });
    await waitFor(() => expect(screen.getByTestId('book-about-arabic').props.children).toBe('شرح لطيف على العقيدة الواسطية'));
    expect([!!screen.getByText('الجزء ١'), !!screen.getByText('الجزء ٢'), screen.queryByTestId('chapter-0')]).toEqual([true, true, null]);
    await press('book-file-1');
    expect(open).toHaveBeenLastCalledWith(`${BASE}ar/ih_books/w2.pdf`);
    await press('book-save');
    await waitFor(() => expect(last(services).saved).toEqual([70]));
    await press('book-save');
    await waitFor(() => expect(last(services).saved).toEqual([]));
    await press('book-share');
    expect(share).toHaveBeenCalledWith({ message: 'شرح الواسطية\nhttps://site/books/70' });
    await press('book-author');
    expect(onAll).toHaveBeenCalledWith({ by: 'ابن عثيمين' });
    // Of several volumes, it is the first that is read here.
    expect(screen.getByTestId('book-start-text').props.children).toBe('اقرأ الجزء ١');
    await press('book-start');
    await waitFor(() => expect(onRead).toHaveBeenCalledWith(1, undefined, undefined));
    expect(last(services).kept).toEqual({ 70: 0 });
    open.mockRestore();
    share.mockRestore();
  });

  it('shows whose a book is, when it was written, its introduction and its index before it is brought', async () => {
    const b = BEFORE_TEXT.ar;
    const long = `الحمد لله وبعد\n${'فهذا شرح مختصر للعقيدة. '.repeat(40)}`;
    jest.mocked(bookInfo).mockResolvedValue(cleanInfo({
      about: 'شرح مختصر للعقيدة الواسطية', authorBio: 'عالم من علماء القصيم', edition: { number: 2, year: { hijri: 1425, gregorian: 2004 } }, listed: '2013-01-10',
      introduction: { title: 'المقدمة', text: long, more: true, pages: [], date: { hijri: 1408 } },
      index: [{ level: 0, title: 'المقدمة', page: 5 }, { level: 1, title: 'الإيمان بالله', page: 9 }, { level: 7, title: '' }, ...Array.from({ length: 20 }, (_, i) => ({ level: 0, title: `الباب ${i}` }))],
    }, 'https://site'));
    const onRead = jest.fn();
    setLibrary({ books, lists: { ar: list }, state: 'fresh' });
    await renderWithApp(<BookScreen id={70} onRead={onRead} onBook={jest.fn()} onAll={jest.fn()} />, { now: at(13) });
    await waitFor(() => expect(screen.getByText(b.intro)).toBeTruthy());
    expect([!!screen.getByText('الثانية، ١٤٢٥ هـ، ٢٠٠٤ م'), !!screen.getByText('١٤٠٨ هـ'), !!screen.getByText('٢٠١٣ م'), !!screen.getByText('عالم من علماء القصيم')]).toEqual([true, true, true, true]);
    expect(screen.queryByText(b.onlyPart)).toBeNull();
    await press('intro-whole');
    expect([!!screen.getByText(b.onlyPart), !!screen.getByText(b.less)]).toEqual([true, true]);
    expect(screen.queryByTestId('head-15')).toBeNull();
    await press('index-all');
    expect(screen.getByTestId('head-15')).toBeTruthy();
    expect(bring).not.toHaveBeenCalled();
    // A heading with a page brings the book and opens it there.
    await press('head-1');
    await waitFor(() => expect(onRead).toHaveBeenCalledWith(9, undefined, undefined));
  });

  it('where the words are not known, pictures of the pages stand in their place and open large; other addresses are not taken', async () => {
    const at70 = (n: number) => `/api/library/books/70/pages/${n}.webp`;
    jest.mocked(bookInfo).mockResolvedValue(cleanInfo({ introduction: { more: false, pages: [at70(3), at70(4)] }, indexPages: [at70(90), 'https://evil.example/x.webp'], listed: 'x', edition: { number: 40, year: { hijri: 1425 } } }, 'https://site'));
    setLibrary({ books, lists: { ar: list }, state: 'fresh' });
    await renderWithApp(<BookScreen id={70} onRead={jest.fn()} onBook={jest.fn()} onAll={jest.fn()} />, { now: at(13) });
    await waitFor(() => expect(screen.getByTestId('print-3')).toBeTruthy());
    expect([!!screen.getByTestId('print-90'), screen.queryByTestId('book-first'), screen.queryByText(BEFORE_TEXT.ar.edition)]).toEqual([true, null, null]);
    await press('print-90');
    expect(screen.getByTestId('prints-large')).toBeTruthy();
    await press('prints-close');
    expect(screen.queryByTestId('prints-large')).toBeNull();
  });

  it('a book whose rights are reserved is only its page at the source', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    setLibrary({ books, lists: { ar: list }, state: 'fresh' });
    await renderWithApp(<BookScreen id={71} onRead={jest.fn()} onBook={jest.fn()} onAll={jest.fn()} />, { now: at(13) });
    expect([screen.getByTestId('book-only').props.children, screen.queryByTestId('book-start'), screen.queryByTestId('book-files')]).toEqual([v.reserved, null, null]);
    await press('book-at-source');
    expect(open).toHaveBeenCalledWith('https://islamhouse.com/ar/books/71/');
    open.mockRestore();
  });

  it('«علّق» checks what is written, says when it did not arrive, and thanks him when it did', async () => {
    setLibrary({ books, lists: { ar: list }, state: 'fresh' });
    await renderWithApp(<BookScreen id={70} onRead={jest.fn()} onBook={jest.fn()} onAll={jest.fn()} />, { now: at(13) });
    await press('book-comment');
    const wrong = () => screen.getByTestId('comment-wrong').props.children;
    const type = (id: string, x: string) => act(async () => { fireEvent.changeText(screen.getByTestId(id), x); });
    await type('comment-words', 'قصير');
    await press('comment-send');
    expect(wrong()).toBe(v.short);
    await type('comment-words', 'كتاب نافع جزاكم الله خيرًا');
    await type('comment-email', 'x@y');
    await press('comment-send');
    expect([wrong(), jest.mocked(sendComment).mock.calls.length]).toEqual([v.badEmail, 0]);
    await type('comment-email', '');
    jest.mocked(sendComment).mockResolvedValueOnce('tooMany');
    await press('comment-send');
    await waitFor(() => expect(wrong()).toBe(v.tooMany));
    await press('comment-send');
    await waitFor(() => expect(screen.getByTestId('comment-sent')).toBeTruthy());
    expect(jest.mocked(sendComment)).toHaveBeenLastCalledWith(list[1], 'كتاب نافع جزاكم الله خيرًا', '', 'ar');
  });

  it('the pages of the source’s file are drawn on the phone; a press on the number goes to another page', async () => {
    setLibrary({ books, lists: { ar: list }, state: 'fresh' });
    const { services } = await renderWithApp(<ReaderScreen id={70} at={5} onOpen={jest.fn()} onMissing={jest.fn()} onBack={jest.fn()} onIndex={jest.fn()} />, { now: at(13), settings: withKept({ 70: 0 }) });
    await waitFor(() => expect(jest.mocked(drawnPage).mock.calls.some(([b, p]) => b.id === 70 && p === 5)).toBe(true));
    await press('reader-to');
    await act(async () => { fireEvent.changeText(screen.getByTestId('to-page'), '٣٢١'); });
    expect(screen.getByTestId('to-page-go').props.accessibilityState?.disabled ?? screen.getByTestId('to-page-go').props['aria-disabled']).toBe(true);
    await act(async () => { fireEvent.changeText(screen.getByTestId('to-page'), '٢١٠'); });
    await press('to-page-go');
    expect(screen.getByTestId('reader-place').props.children).toBe('٢١٠ / ٣٢٠');
    await waitFor(() => expect(last(services).last).toEqual({ id: 70, at: 210 }));
  });

  it('a longer title over another chapter does not send him back to the page he opened (Mohamed, 31 Dec)', async () => {
    setLibrary({ books, lists: { ar: list }, state: 'fresh' });
    // The list's own scroll view hears it in the end, whichever way the list is made.
    const go = jest.spyOn(jest.requireActual('@react-native/virtualized-lists/Lists/VirtualizedList').default.prototype, 'scrollToOffset').mockImplementation(() => undefined);
    await renderWithApp(<ReaderScreen id={2} at={12} onOpen={jest.fn()} onMissing={jest.fn()} onBack={jest.fn()} onIndex={jest.fn()} />, { now: at(13), settings: withKept({ 2: 3 }) });
    const bar = async (height: number) => {
      await act(async () => { fireEvent(screen.getByTestId('reader-top'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height } } }); });
      await act(async () => { await new Promise((ok) => setTimeout(ok, 40)); });
    };
    // While it opens, the page is put under the bar once the bar is measured.
    await bar(84);
    expect(go).toHaveBeenCalled();
    go.mockClear();
    await act(async () => { fireEvent(screen.getByTestId('library-pages'), 'scrollBeginDrag', { nativeEvent: {} }); });
    await bar(58);
    await bar(84);
    expect(go).not.toHaveBeenCalled();
    go.mockRestore();
  });

  it('a page that cannot be drawn says so, and a file that left the phone goes back to the book’s page', async () => {
    setLibrary({ books, lists: { ar: list }, state: 'fresh' });
    jest.mocked(drawnPage).mockResolvedValue(null);
    jest.mocked(isWhole).mockReturnValue(false);
    const gone = jest.fn();
    await renderWithApp(<ReaderScreen id={70} at={1} onOpen={jest.fn()} onMissing={gone} onBack={jest.fn()} onIndex={jest.fn()} />, { now: at(13), settings: withKept({ 70: 0 }) });
    await waitFor(() => expect(screen.getAllByTestId('page-lost').length).toBeGreaterThan(0));
    expect(gone).toHaveBeenCalled();
  });

  it('the books of another language by one press, kept while the app stays in its own; what is on the phone or saved follows the language chosen', async () => {
    const onAll = jest.fn();
    const { services } = await renderWithApp(<LibraryScreen onAll={onAll} onBook={jest.fn()} onPlace={jest.fn()} />, { now: at(13), settings: withKept({ 1: 5, 90: 0 }, { saved: [70] }) });
    await waitFor(() => expect(screen.getByTestId('shelf-saved')).toBeTruthy());
    expect(screen.getByTestId('shelf-here')).toBeTruthy();
    await press('shelf-all-here');
    expect(onAll).toHaveBeenCalledWith({ mine: 'here' });
    await press('library-lang-en');
    await waitFor(() => expect(screen.getByTestId('shelf-here')).toBeTruthy());
    // The English book of the phone, and nothing of the Arabic ones.
    expect([last(services).lang, last(services).langIn, screen.queryByTestId('shelf-saved'), screen.queryByTestId('shelf-t')]).toEqual(['en', 'ar', null, null]);
    expect(screen.queryByTestId('book-1')).toBeNull();
  });

  it('a language chosen in the library while the app was in another one is left with it', () => {
    const l = { ...DEFAULT_LIBRARY, lang: 'ur' as const, langIn: 'ur' as const };
    expect([listLang(l, 'ur'), listLang(l, 'ar'), listLang({ ...l, langIn: null }, 'ar'), listLang({ ...l, langIn: 'ar' }, 'ar')]).toEqual(['ur', 'ar', 'ar', 'ur']);
  });

  it('his notes and his marks stand side by side with their numbers; each opens its list, with a search in what he wrote', async () => {
    setLibrary({ books, lists: { ar: list }, state: 'fresh' });
    const onRead = jest.fn();
    const mine = [{ id: 1, at: 0, b: 1, note: 'أراجعه مع ابني يوم الجمعة' }, { id: 2, at: 1, note: '', w: 'لولا أن أشق' }, { id: 3, at: 2, b: 0, note: 'مواقيت الصَّلاة' }];
    await renderWithApp(<BookScreen id={1} onRead={onRead} onBook={jest.fn()} onAll={jest.fn()} />, { now: at(13), settings: withKept({ 1: 5 }, { marks: { 1: mine } }) });
    await waitFor(() => expect(screen.getByTestId('book-marks')).toBeTruthy());
    expect([screen.getByTestId('my-notes-count').props.children, screen.getByTestId('my-marks-count').props.children]).toEqual(['٢', '١']);
    expect(screen.queryByTestId('go-mark-1')).toBeNull();
    await press('my-notes');
    expect([!!screen.getByTestId('go-mark-1'), screen.queryByTestId('go-mark-2')]).toEqual([true, null]);
    await act(async () => { fireEvent.changeText(screen.getByTestId('my-marks-search'), 'الصلاه'); });
    expect(screen.queryByTestId('go-mark-1')).toBeNull();
    await press('go-mark-3');
    expect(onRead).toHaveBeenCalledWith(2, 0, undefined);
    await press('my-marks');
    expect(screen.getByTestId('go-mark-2')).toBeTruthy();
  });

  it('a book the source has in other languages asks which of them come, this one chosen already', async () => {
    jest.mocked(sameBooks).mockResolvedValue(cleanSame({ same: { 70: { en: 90, xx: 5 }, 71: {}, x: { en: 3 }, 72: null } }));
    setLibrary({ books, lists: { ar: list, en: english }, state: 'fresh' });
    const onRead = jest.fn();
    await renderWithApp(<BookScreen id={70} onRead={onRead} onBook={jest.fn()} onAll={jest.fn()} />, { now: at(13) });
    await act(async () => undefined);
    await press('book-start');
    expect(jest.mocked(bringBook)).not.toHaveBeenCalled();
    const on = (l: string) => screen.getByTestId(`book-lang-${l}`).props.accessibilityState.checked;
    expect([on('ar'), on('en')]).toEqual([true, false]);
    await press('book-lang-en');
    await press('book-langs-go');
    await waitFor(() => expect(onRead).toHaveBeenCalled());
    await waitFor(() => expect(jest.mocked(bringBook).mock.calls.map(([b]) => b.id)).toEqual([70, 90]));
    jest.mocked(sameBooks).mockResolvedValue(new Map());
  });

  it('a book of another language that is on the phone is found in that language’s kept list', async () => {
    jest.mocked(savedCatalog).mockImplementation(async (l) => (l === 'en' ? { books: english, old: false } : null));
    await renderWithApp(<LibraryScreen onAll={jest.fn()} onBook={jest.fn()} onPlace={jest.fn()} />, { now: at(13), settings: withKept({ 90: 0 }) });
    await waitFor(() => expect(jest.mocked(savedCatalog).mock.calls.some(([l]) => l === 'en')).toBe(true));
    await press('library-lang-en');
    await waitFor(() => expect(screen.getByTestId('shelf-here')).toBeTruthy());
    expect(jest.mocked(newCatalog).mock.calls.map(([l]) => l)).toEqual(['ar']);
  });

  it('every book of a shelf has a search inside it, and an author’s books are together', async () => {
    const onBook = jest.fn();
    const view = await renderWithApp(<AllBooksScreen subject="a" onBook={onBook} />, { now: at(13) });
    await waitFor(() => expect(screen.getByTestId('book-71')).toBeTruthy());
    await act(async () => { fireEvent.changeText(screen.getByTestId('all-search'), 'الواسطيه'); });
    await waitFor(() => expect(screen.queryByTestId('book-71')).toBeNull());
    await press('book-70');
    expect(onBook).toHaveBeenCalledWith(70);
    await view.unmount();
    await renderWithApp(<AllBooksScreen by="المقدسي" onBook={onBook} />, { now: at(13) });
    await waitFor(() => expect(screen.getByTestId('all-count').props.children).toBe('كتاب واحد'));
  });

  it('searches every library at once: inside the books that are here, and the titles and chapters of all; a result opens at its paragraph', async () => {
    const onPlace = jest.fn();
    await renderWithApp(<LibraryScreen onAll={jest.fn()} onBook={jest.fn()} onPlace={onPlace} />, { now: at(13), settings: withKept({ 1: 5 }) });
    await waitFor(() => expect(screen.getByTestId('shelf-t')).toBeTruthy());
    await act(async () => { fireEvent.changeText(screen.getByTestId('library-search'), 'السواك'); });
    await waitFor(() => expect(screen.getByTestId('hit-1-1-1')).toBeTruthy());
    await press('hit-1-1-1');
    expect(onPlace).toHaveBeenCalledWith(1, 1, 1);
    expect(screen.getByTestId('title-1-1')).toBeTruthy();
    await act(async () => { fireEvent.changeText(screen.getByTestId('library-search'), 'نوح'); });
    await waitFor(() => expect(screen.getByTestId('title-2-2')).toBeTruthy());
    await act(async () => { fireEvent.changeText(screen.getByTestId('library-search'), 'زقزقة'); });
    await waitFor(() => expect(screen.getByTestId('library-no-results')).toBeTruthy());
  });

  it('with no internet and nothing kept it says so and tries again; with a kept list it shows it', async () => {
    jest.mocked(newBooks).mockRejectedValue(new Error('offline'));
    jest.mocked(newCatalog).mockRejectedValue(new Error('offline'));
    await renderWithApp(<LibraryScreen onAll={jest.fn()} onBook={jest.fn()} onPlace={jest.fn()} />, { now: at(13) });
    await waitFor(() => expect(screen.getByTestId('library-offline')).toBeTruthy());
    jest.mocked(savedBooks).mockResolvedValue(books);
    await press('library-retry');
    await waitFor(() => expect(screen.getByTestId('shelf-t')).toBeTruthy());
  });

  it('a printed book opens at its page and goes by its chapters; a press puts a note there, found again and removed', async () => {
    setLibrary({ books, state: 'fresh' });
    const { services } = await renderWithApp(<ReaderScreen id={2} at={11} onOpen={jest.fn()} onMissing={jest.fn()} onBack={jest.fn()} onIndex={jest.fn()} />, { now: at(13), settings: withKept({ 2: 3 }) });
    expect(screen.getByTestId('reader-title-arabic').props.children).toBe('قصة آدم');
    expect(screen.getByTestId('reader-place').props.children).toBe('١١ / ٤٠');
    await press('reader-larger');
    await act(async () => { fireEvent.press(screen.getByTestId('page-11'), { nativeEvent: { pageY: 300, locationX: 200, locationY: 300 } }); });
    await press('spot-note');
    await act(async () => { fireEvent.changeText(screen.getByTestId('reader-note-input'), 'نكمل غدًا'); });
    await press('reader-note-save');
    await waitFor(() => expect(last(services)).toMatchObject({ marks: { 2: [{ at: 11, note: 'نكمل غدًا' }] }, last: { id: 2, at: 11 } }));
    const [m] = last(services).marks[2];
    expect(screen.getByTestId(`mark-${m.id}`)).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId('page-11'), { nativeEvent: { pageY: 300, locationX: 205, locationY: 305 } }); });
    expect(screen.getByTestId('spot-note-arabic').props.children).toBe('نكمل غدًا');
    await press('spot-remove');
    await waitFor(() => expect(last(services).marks).toEqual({}));
    await press('reader-next');
    expect(screen.getByTestId('reader-title-arabic').props.children).toBe('قصة نوح');
  });

  it('a book whose file is gone is not taken as here any more', async () => {
    setLibrary({ books, state: 'fresh' });
    read.mockResolvedValue(null);
    const gone = jest.fn();
    const { services } = await renderWithApp(<ReaderScreen id={1} at={0} onOpen={jest.fn()} onMissing={gone} onBack={jest.fn()} onIndex={jest.fn()} />, { now: at(13), settings: withKept({ 1: 5 }) });
    await waitFor(() => expect(gone).toHaveBeenCalled());
    await waitFor(() => expect(last(services).kept).toEqual({}));
  });

  it('says everything in the six languages, with no mid-dot in Arabic or Urdu', () => {
    const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v).map((x) => `${k}.${x}`) : [k])).sort();
    for (const [lang, text, whole] of [...Object.entries(LIBRARY_TEXT).map(([l, x]) => [l, x, LIBRARY_TEXT.ar] as const), ...Object.entries(SHELVES_TEXT).map(([l, x]) => [l, x, SHELVES_TEXT.ar] as const), ...Object.entries(BEFORE_TEXT).map(([l, x]) => [l, x, BEFORE_TEXT.ar] as const)]) {
      expect([lang, keys(text)]).toEqual([lang, keys(whole)]);
      if (lang === 'ar' || lang === 'ur') expect(JSON.stringify(text)).not.toContain('·');
    }
    expect([1, 2, 5, 11, 86].map((n) => w.count(n, String(n)))).toEqual(['كتاب واحد', 'كتابان', '5 كتب', '11 كتابًا', '86 كتابًا']);
  });
});
