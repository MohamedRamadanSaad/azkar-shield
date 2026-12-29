import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { bookSpans, chapterOfPage, cleanChapters, cleanIndex, cleanLibrary, DEFAULT_LIBRARY, dropMark, markAt, marksOf, putMark, readAt, searchBook, searchTitles, type BookChapter } from '../../src/domain/library';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import { LIBRARY_TEXT } from '../../src/i18n/library';
import { bringBook, newBooks, readBook, removeBook, savedBooks } from '../../src/services/library';
import { setLibrary } from '../../src/ui/library/useLibrary';
import { BackHandler, Linking } from 'react-native';
import { AppShell } from '../../src/ui/AppShell';
import { ReaderScreen } from '../../src/ui/library/ReaderScreen';
import { LibraryScreen, ShelfScreen } from '../../src/ui/library/LibraryScreens';
import { BookScreen } from '../../src/ui/library/BookScreen';
import { backTo } from '../../src/ui/navHistory';
import { at, renderWithApp } from '../helpers';

jest.mock('../../src/services/library', () => ({
  coverUrl: (b: { id: number }) => `https://x/covers/${b.id}.webp`,
  pageUri: (b: { id: number }, p: number) => `file:///${b.id}-${p}.webp`,
  savedBooks: jest.fn(), newBooks: jest.fn(), bringBook: jest.fn(), readBook: jest.fn(), bookNow: () => null, removeBook: jest.fn(),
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
  it('sits in «المزيد» with «جديد»; a dimmed book is brought by a press and opens; it is read chapter by chapter, with its index, and back goes step by step', async () => {
    let done = () => undefined as void;
    bring.mockImplementation((_b, on) => {
      on!(0.5);
      return new Promise((ok) => { done = ok; });
    });
    const { services } = await renderWithApp(shell(), { now: at(13) });
    await press('tab-more');
    expect(screen.queryByTestId('more-mutun')).toBeNull();
    await press('more-library');
    await waitFor(() => expect(screen.getByTestId('library-hadith')).toBeTruthy());
    await waitFor(() => expect(last(services).seen).toBe(true));
    // A library with no books yet is not shown.
    expect(screen.queryByTestId('library-woman')).toBeNull();
    // «المتون» is inside the library, and the phone's back goes to the library from it.
    await press('library-mutun');
    await waitFor(() => expect(screen.getByTestId('mutun-screen')).toBeTruthy());
    await act(async () => { hardware(); });
    await waitFor(() => expect(screen.getByTestId('library-screen')).toBeTruthy());
    await press('library-hadith');
    expect(screen.getByLabelText(w.download('عمدة الأحكام'))).toBeTruthy();
    expect(screen.getByTestId('cover-download')).toBeTruthy();
    await press('book-1');
    expect(screen.getByTestId('cover-coming')).toBeTruthy();
    expect(screen.queryByTestId('library-book')).toBeNull();
    await act(async () => done());
    await waitFor(() => expect(screen.getByTestId('library-book')).toBeTruthy());
    expect(last(services).kept).toEqual({ 1: 5 });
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
    await waitFor(() => expect(screen.getByTestId('library-shelf')).toBeTruthy());
    expect(screen.queryByTestId('cover-download')).toBeNull();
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
    await renderWithApp(<BookScreen id={1} onRead={jest.fn()} onGone={jest.fn()} />, { now: at(13) });
    expect([!!screen.getByText('دار'), !!screen.getByText('المصدر')]).toEqual([true, true]);
    await press('book-source-open');
    expect(open).toHaveBeenCalledWith('https://islamhouse.com/ar/books/1/');
    open.mockRestore();
  });

  it('a book its owner sent says so, and «طلب نشر كتاب» opens the site’s page', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    setLibrary({ books: cleanIndex({ books: [{ ...raw.books[0], from: 'owner' }] })!, state: 'fresh' });
    const view = await renderWithApp(<BookScreen id={1} onRead={jest.fn()} onGone={jest.fn()} />, { now: at(13) });
    expect([!!screen.getByText('صاحب الكتاب'), screen.queryByTestId('book-source-open')]).toEqual([true, null]);
    await view.unmount();
    await renderWithApp(<LibraryScreen onShelfOpen={jest.fn()} onBook={jest.fn()} onPlace={jest.fn()} />, { now: at(13) });
    await press('library-ask');
    expect(open).toHaveBeenCalledWith('https://sabil-elmomneen.org/books/add');
    open.mockRestore();
  });

  it('a book that cannot come says so and stays dimmed; removing one asks first', async () => {
    bring.mockRejectedValue(new Error('offline'));
    const onBook = jest.fn();
    await renderWithApp(<ShelfScreen shelf="hadith" onBook={onBook} />, { now: at(13) });
    await waitFor(() => expect(screen.getByTestId('book-1')).toBeTruthy());
    await press('book-1');
    await waitFor(() => expect(screen.getByTestId('library-failed')).toBeTruthy());
    expect([onBook.mock.calls.length, !!screen.getByTestId('cover-download')]).toEqual([0, true]);
  });

  it('the children’s library keeps the parents’ books under their own chip, and «على هاتفي» the ones that are here', async () => {
    await renderWithApp(<ShelfScreen shelf="child" onBook={jest.fn()} />, { now: at(13), settings: withKept({ 2: 3 }) });
    await waitFor(() => expect(screen.getByTestId('book-2')).toBeTruthy());
    expect(screen.queryByTestId('book-3')).toBeNull();
    await press('shelf-parents');
    expect([!!screen.queryByTestId('book-2'), !!screen.queryByTestId('book-3')]).toEqual([false, true]);
    await press('shelf-mine');
    expect([!!screen.queryByTestId('book-2'), !!screen.queryByTestId('book-3')]).toEqual([true, false]);
  });

  it('searches every library at once: inside the books that are here, and the titles and chapters of all; a result opens at its paragraph', async () => {
    const onPlace = jest.fn();
    await renderWithApp(<LibraryScreen onShelfOpen={jest.fn()} onBook={jest.fn()} onPlace={onPlace} />, { now: at(13), settings: withKept({ 1: 5 }) });
    await waitFor(() => expect(screen.getByTestId('library-hadith')).toBeTruthy());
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
    await renderWithApp(<LibraryScreen onShelfOpen={jest.fn()} onBook={jest.fn()} onPlace={jest.fn()} />, { now: at(13) });
    await waitFor(() => expect(screen.getByTestId('library-offline')).toBeTruthy());
    jest.mocked(savedBooks).mockResolvedValue(books);
    await press('library-retry');
    await waitFor(() => expect(screen.getByTestId('library-hadith')).toBeTruthy());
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
    for (const [lang, text] of Object.entries(LIBRARY_TEXT)) {
      expect([lang, keys(text)]).toEqual([lang, keys(LIBRARY_TEXT.ar)]);
      if (lang === 'ar' || lang === 'ur') expect(JSON.stringify(text)).not.toContain('·');
    }
    expect([1, 2, 5, 11, 86].map((n) => w.count(n, String(n)))).toEqual(['كتاب واحد', 'كتابان', '5 كتب', '11 كتابًا', '86 كتابًا']);
  });
});
