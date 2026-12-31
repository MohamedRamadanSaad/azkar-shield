/**
 * رياض الصالحين (Mohamed, 11 Dec): from «المزيد», the chapters by book, favourites,
 * notes, search, and a chapter with its hadiths, guidance and listening.
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { Share } from 'react-native';
import { AppShell } from '../../src/ui/AppShell';
import { PLACE_REST_MS, RiyadhChapterScreen } from '../../src/ui/screens/RiyadhChapterScreen';
import { RiyadhBookScreen, RiyadhScreen } from '../../src/ui/screens/RiyadhScreen';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { at, renderWithApp } from '../helpers';

jest.mock('../../src/services/riyadhAudio', () => {
  let cb: ((s: string) => void) | null = null;
  return {
    playRiyadhAudio: jest.fn(async () => cb?.('playing')),
    stopRiyadhAudio: jest.fn(() => cb?.('idle')),
    resumeRiyadhAudio: jest.fn(() => cb?.('playing')),
    say: (s: string) => cb?.(s),
    onRiyadhAudio: (f: ((s: string) => void) | null) => {
      cb = f;
    },
  };
});
// eslint-disable-next-line @typescript-eslint/no-require-imports
const audio = require('../../src/services/riyadhAudio') as { playRiyadhAudio: jest.Mock; stopRiyadhAudio: jest.Mock; resumeRiyadhAudio: jest.Mock; say: (s: string) => void };

const press = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};
const saved = (svc: { saveSettings: jest.Mock }) => svc.saveSettings.mock.calls[svc.saveSettings.mock.calls.length - 1][0];
const shell = () => <AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />;

describe('رياض الصالحين', () => {
  it('opens from «المزيد» on the contents: the books, then a book’s chapters, then a chapter, and back', async () => {
    await renderWithApp(shell(), { now: at(13) });
    await press('tab-more');
    await press('more-riyadh');
    expect(screen.getAllByText('رياض الصالحين').length).toBeGreaterThan(0);
    // The contents (Mohamed, 11 Dec 13:04): the books, not the 372 chapters.
    expect(screen.getByTestId('riyadh-booktitle-0').props.children).toBe('عن الكتاب');
    expect(screen.getByTestId('riyadh-booktitle-1').props.children).toBe('الأبواب الأولى');
    expect(screen.getByTestId('riyadh-booktitle-2').props.children).toBe('كتاب الأدب');
    expect(screen.getByText('٨٣ بابًا، الأحاديث من ١ إلى ٦٨٠')).toBeTruthy();
    expect(screen.queryByTestId('riyadh-row-5')).toBeNull();
    await press('riyadh-book-1');
    expect(screen.getByTestId('riyadh-bookhead').props.children).toBe('الأبواب الأولى');
    expect(screen.getByTestId('riyadh-arabic-title-5').props.children).toContain('باب الإخلاص');
    await press('riyadh-row-5');
    expect(screen.getByTestId('riyadh-arabic-chapter-title').props.children).toContain('باب الإخلاص');
    expect(screen.getByTestId('riyadh-hadith-1')).toBeTruthy();
    await press('riyadh-next');
    expect(screen.getByTestId('riyadh-arabic-chapter-title').props.children).toContain('باب التوبة');
    // Back goes up one level at a time: the chapter's book, then the contents.
    await press('top-back');
    expect(screen.getByTestId('riyadh-bookhead').props.children).toBe('الأبواب الأولى');
    await press('top-back');
    expect(screen.getByTestId('riyadh-book-2')).toBeTruthy();
  });

  it('marks رياض الصالحين as new until it is opened once: a dot on «المزيد» and a «جديد» badge', async () => {
    const settings = { ...DEFAULT_SETTINGS, wird: { ...DEFAULT_SETTINGS.wird, seen: true }, library: { ...DEFAULT_SETTINGS.library, seen: true } };
    const { services } = await renderWithApp(shell(), { now: at(13), settings });
    expect(screen.getByTestId('tab-more-dot')).toBeTruthy();
    await press('tab-more');
    expect(screen.getByTestId('more-riyadh-badge')).toBeTruthy();
    await press('more-riyadh');
    await waitFor(() => expect(saved(services).riyadh.seen).toBe(true));
    expect(screen.queryByTestId('tab-more-dot')).toBeNull();
    await press('tab-more');
    expect(screen.queryByTestId('more-riyadh-badge')).toBeNull();
  });

  it('marks ورد الختمة as new only until it is opened once, plan or no plan (Mohamed, 11 Dec)', async () => {
    const settings = { ...DEFAULT_SETTINGS, library: { ...DEFAULT_SETTINGS.library, seen: true }, riyadh: { ...DEFAULT_SETTINGS.riyadh, seen: true } };
    const { services } = await renderWithApp(shell(), { now: at(13), settings });
    expect(screen.getByTestId('tab-more-dot')).toBeTruthy();
    await press('tab-more');
    expect(screen.getByTestId('more-wird-badge')).toBeTruthy();
    await press('more-wird');
    await waitFor(() => expect(saved(services).wird.seen).toBe(true));
    expect(saved(services).wird.plan).toBeNull();
    expect(screen.queryByTestId('tab-more-dot')).toBeNull();
    await press('tab-more');
    expect(screen.queryByTestId('more-wird-badge')).toBeNull();
  });

  it('has a side menu with the books as drop-downs, the open chapter marked, and search', async () => {
    await renderWithApp(shell(), { now: at(13) });
    await press('tab-more');
    await press('more-riyadh');
    await press('riyadh-book-2');
    await press('riyadh-row-89');
    // Opens on the chapter's book, open, with the chapter marked.
    await press('riyadh-menu');
    expect(screen.getByTestId('riyadh-drawer')).toBeTruthy();
    expect(screen.getByTestId('drawer-book-2').props.accessibilityState).toMatchObject({ expanded: true });
    expect(screen.getByTestId('drawer-ch-89').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.queryByTestId('drawer-ch-5')).toBeNull();
    // A book opens and closes like a drop-down.
    await press('drawer-book-1');
    expect(screen.getByTestId('drawer-ch-5')).toBeTruthy();
    await press('drawer-book-1');
    expect(screen.queryByTestId('drawer-ch-5')).toBeNull();
    // Choosing a chapter opens it and closes the menu.
    await press('drawer-book-1');
    await press('drawer-ch-5');
    expect(screen.queryByTestId('riyadh-drawer')).toBeNull();
    expect(screen.getByTestId('riyadh-arabic-chapter-title').props.children).toContain('باب الإخلاص');
    // The search finds a chapter by its words.
    await press('riyadh-menu');
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('drawer-search'), 'الحياء');
    });
    expect(screen.getByTestId('drawer-ch-88')).toBeTruthy();
    expect(screen.queryByTestId('drawer-book-2')).toBeNull();
    await press('drawer-close');
    await waitFor(() => expect(screen.queryByTestId('riyadh-drawer')).toBeNull());
  });

  it('opens a book with its chapters, and counts them in Arabic', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<RiyadhBookScreen book={2} onOpen={onOpen} />, { now: at(13) });
    expect(screen.getByTestId('riyadh-bookhead').props.children).toBe('كتاب الأدب');
    expect(screen.getByText('١٦ بابًا، الأحاديث من ٦٨١ إلى ٧٢٧')).toBeTruthy();
    await press('riyadh-row-88');
    expect(onOpen).toHaveBeenCalledWith(88);
  });

  it('opens a book from the contents', async () => {
    const onBook = jest.fn();
    await renderWithApp(<RiyadhScreen onOpen={jest.fn()} onBook={onBook} onMenu={() => undefined} />, { now: at(13) });
    await press('riyadh-book-15');
    expect(onBook).toHaveBeenCalledWith(15);
  });

  it('stars a chapter and a hadith, and lists them in the favourites', async () => {
    const onOpen = jest.fn();
    const { services } = await renderWithApp(<RiyadhChapterScreen page={5} onOpen={onOpen} />, { now: at(13) });
    await press('riyadh-chapter-star');
    await press('riyadh-hstar-1');
    await waitFor(() => expect(saved(services).riyadh.favPages).toEqual([5]));
    await waitFor(() => expect(saved(services).riyadh.favHadiths).toEqual([1]));
    await waitFor(() => expect(saved(services).riyadh.last).toBe(5));
  });

  describe('the reader’s place (a user, 31 Dec): the hadith itself, not its chapter', () => {
    const layout = (id: string, y: number) => fireEvent(screen.getByTestId(id), 'layout', { nativeEvent: { layout: { x: 0, y, width: 300, height: 400 } } });
    /** Hadith 2 of the first chapter sits in its group, 900 down the page. */
    const lay = async () => {
      await act(async () => {
        for (const [n, y] of [[1, 200], [2, 900], [3, 1700]]) {
          layout(`riyadh-hadith-${n}`, 0);
          fireEvent(screen.getByTestId(`riyadh-hadith-${n}`).parent!, 'layout', { nativeEvent: { layout: { x: 0, y, width: 300, height: 400 } } });
        }
        fireEvent(screen.getByTestId('riyadh-chapter'), 'contentSizeChange', 300, 9000);
      });
    };

    it('puts the bookmark on a hadith, moves it, and takes it off', async () => {
      const { services } = await renderWithApp(<RiyadhChapterScreen page={5} onOpen={jest.fn()} />, { now: at(13) });
      await press('riyadh-mark-2');
      await waitFor(() => expect(saved(services).riyadh.mark).toEqual({ p: 5, h: 2 }));
      expect(screen.getByTestId('riyadh-mark-here-2').props.children).toBe('علامتك هنا');
      await press('riyadh-mark-3');
      await waitFor(() => expect(saved(services).riyadh.mark).toEqual({ p: 5, h: 3 }));
      expect(screen.queryByTestId('riyadh-mark-here-2')).toBeNull();
      await press('riyadh-mark-3');
      await waitFor(() => expect(saved(services).riyadh.mark).toBeNull());
    });

    it('keeps where the reading stopped inside the chapter', async () => {
      const { services } = await renderWithApp(<RiyadhChapterScreen page={5} onOpen={jest.fn()} />, { now: at(13) });
      await lay();
      await act(async () => {
        fireEvent(screen.getByTestId('riyadh-chapter'), 'scroll', { nativeEvent: { contentOffset: { x: 0, y: 1150 } } });
        await new Promise((ok) => setTimeout(ok, PLACE_REST_MS + 80));
      });
      await waitFor(() => expect(saved(services).riyadh.at).toEqual({ h: 2, y: 250 }));
    });

    it('the contents open the bookmark and the last place at the hadith', async () => {
      const onOpen = jest.fn();
      const settings = { ...DEFAULT_SETTINGS, riyadh: { ...DEFAULT_SETTINGS.riyadh, last: 5, at: { h: 2, y: 250 }, mark: { p: 5, h: 3 } } };
      await renderWithApp(<RiyadhScreen onOpen={onOpen} onBook={jest.fn()} onMenu={jest.fn()} />, { now: at(13), settings });
      expect(screen.getByTestId('riyadh-continue-arabic').props.children).toContain('الحديث ٢');
      expect(screen.getByTestId('riyadh-mark-arabic').props.children).toContain('علامتك: الحديث ٣');
      await press('riyadh-continue');
      expect(onOpen).toHaveBeenLastCalledWith(5, 2, 250);
      await press('riyadh-mark');
      expect(onOpen).toHaveBeenLastCalledWith(5, 3);
    });
  });

  it('saves a note on a chapter, shows it, and deletes it', async () => {
    const { services } = await renderWithApp(<RiyadhChapterScreen page={5} onOpen={jest.fn()} />, { now: at(13) });
    await press('riyadh-note');
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('riyadh-note-input'), 'أراجع نيتي');
    });
    await press('riyadh-note-save');
    await waitFor(() => expect(saved(services).riyadh.notes).toEqual({ '5': 'أراجع نيتي' }));
    expect(screen.getByTestId('riyadh-note-shown')).toBeTruthy();
    await press('riyadh-note');
    await press('riyadh-note-delete');
    await waitFor(() => expect(saved(services).riyadh.notes).toEqual({}));
  });

  it('lists the favourites and the notes', async () => {
    const settings = { ...DEFAULT_SETTINGS, riyadh: { ...DEFAULT_SETTINGS.riyadh, favPages: [6], favHadiths: [1], notes: { '7': 'الصبر' } } };
    const onOpen = jest.fn();
    await renderWithApp(<RiyadhScreen onOpen={onOpen} onBook={jest.fn()} onMenu={() => undefined} />, { now: at(13), settings });
    await press('riyadh-tab-fav');
    expect(screen.getByTestId('riyadh-row-6')).toBeTruthy();
    await press('riyadh-hit-1');
    expect(onOpen).toHaveBeenCalledWith(5, 1);
    await press('riyadh-tab-notes');
    expect(screen.getByTestId('riyadh-row-7')).toBeTruthy();
    expect(screen.getByText('الصبر')).toBeTruthy();
  });

  it('searches chapter titles and the hadiths', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<RiyadhScreen onOpen={onOpen} onBook={jest.fn()} onMenu={() => undefined} />, { now: at(13) });
    // The search opens from its tile in the header, as in حصن المسلم.
    expect(screen.queryByTestId('riyadh-search')).toBeNull();
    await press('riyadh-search-open');
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('riyadh-search'), 'انما الاعمال بالنيات');
    });
    await press('riyadh-hit-1');
    expect(onOpen).toHaveBeenCalledWith(5, 1);
  });

  it('listens to the chapter and stops', async () => {
    await renderWithApp(<RiyadhChapterScreen page={5} onOpen={jest.fn()} />, { now: at(13) });
    await press('riyadh-listen');
    expect(audio.playRiyadhAudio).toHaveBeenCalledWith(expect.stringMatching(/\.mp3$/), { title: expect.stringMatching(/الإخلاص/), artist: 'رياض الصالحين، بصوت الشيخ حمد الدريهم' });
    await press('riyadh-listen');
    expect(audio.stopRiyadhAudio).toHaveBeenCalled();
  });

  it('paused from the locked screen, the button goes on instead of starting again (28 Dec)', async () => {
    await renderWithApp(<RiyadhChapterScreen page={5} onOpen={jest.fn()} />, { now: at(13) });
    audio.playRiyadhAudio.mockClear();
    await press('riyadh-listen');
    await act(async () => audio.say('paused'));
    expect(screen.getByText('استمع إلى الباب')).toBeTruthy();
    await press('riyadh-listen');
    expect(audio.resumeRiyadhAudio).toHaveBeenCalledTimes(1);
    expect(audio.playRiyadhAudio).toHaveBeenCalledTimes(1);
    expect(screen.getByText('إيقاف الاستماع')).toBeTruthy();
  });

  it('in English: the Arabic of each hadith above its translation', async () => {
    const settings = { ...DEFAULT_SETTINGS, language: 'en' as const };
    await renderWithApp(<RiyadhChapterScreen page={5} onOpen={jest.fn()} />, { now: at(13), settings });
    expect(screen.getByTestId('riyadh-arabic-q-1')).toBeTruthy();
    expect(JSON.stringify(screen.getByTestId('riyadh-qt-1').props.children)).toMatch(/[A-Za-z]/);
  });

  it('shares a hadith with the badge’s number and its source, not the site’s typo, and keeps «وفي رواية» with it', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
    await renderWithApp(<RiyadhChapterScreen page={44} onOpen={jest.fn()} />, { now: at(13) });
    await press('riyadh-share-326');
    const msg = share.mock.calls[0][0].message as string;
    expect(msg).not.toMatch(/^\s*15\/321/);
    expect(msg).toContain('الحديث ٣٢٦');
    expect(msg).toContain('النووي');
    share.mockClear();
    await renderWithApp(<RiyadhChapterScreen page={200} onOpen={jest.fn()} />, { now: at(13) });
    expect(screen.getByTestId('riyadh-arabic-qx-1102-0')).toBeTruthy();
    await press('riyadh-share-1102');
    expect(share.mock.calls[0][0].message).toMatch(/وفي رواية/);
    share.mockRestore();
  });

  it('copies and shares in the app’s language: the Arabic, then its translation (a user’s report, 31 Dec)', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
    const copy = jest.spyOn(Clipboard, 'setStringAsync').mockResolvedValue(true);
    for (const [language, words] of [['en', /[A-Za-z]{4}/], ['ur', /[ےہگچپ]/], ['ar', null]] as const) {
      share.mockClear();
      copy.mockClear();
      const { unmount } = await renderWithApp(<RiyadhChapterScreen page={5} onOpen={jest.fn()} />, { now: at(13), settings: { ...DEFAULT_SETTINGS, language } });
      await press('riyadh-copy-1');
      await press('riyadh-share-1');
      const said = copy.mock.calls[0][0];
      expect(share.mock.calls[0][0].message).toBe(said);
      const parts = said.split('\n\n');
      expect(parts[0]).toMatch(/[ء-ي]{3}/);
      expect(parts).toHaveLength(words ? 3 : 2);
      if (words) expect(parts[1]).toMatch(words);
      await unmount();
    }
    share.mockRestore();
    copy.mockRestore();
  });

  it('changes the text size within its limits', async () => {
    const { services } = await renderWithApp(<RiyadhChapterScreen page={5} onOpen={jest.fn()} />, { now: at(13) });
    for (let i = 0; i < 6; i++) await press('riyadh-larger');
    await waitFor(() => expect(saved(services).riyadh.font).toBe(4));
  });
});
