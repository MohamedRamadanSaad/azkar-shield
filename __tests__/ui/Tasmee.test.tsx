import { StyleSheet } from 'react-native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { DEFAULT_QURAN } from '../../src/domain/quranSettings';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { DEFAULT_TASMEE, type TasmeeEvent } from '../../src/domain/tasmee';
import type { Settings } from '../../src/domain/types';
import { pageOf } from '../../src/domain/wird';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import { renderWithApp, wordTint } from '../helpers';
import { takeBackStep } from '../../src/ui/backSteps';

// The engine and the microphone are native: here a fake session the test drives.
const mockFake: { onEvents: ((e: TasmeeEvent[]) => void) | null; have: boolean; passage: unknown; stopped: number; switched: unknown[] } = { onEvents: null, have: false, passage: undefined, stopped: 0, switched: [] };
jest.mock('../../src/services/tasmee', () => ({
  haveEngine: () => mockFake.have,
  haveFile: () => mockFake.have,
  deleteEngine: jest.fn(),
  releaseEngine: jest.fn(async () => undefined),
  downloadEngine: jest.fn(async (_files: unknown, onProgress: (d: number, t: number) => void) => {
    onProgress(10, 20);
    mockFake.have = true;
  }),
  TasmeeDownloadError: class extends Error {},
  startTasmee: jest.fn(async (passage: unknown, _pron: boolean, onEvents: (e: TasmeeEvent[]) => void) => {
    mockFake.passage = passage;
    mockFake.onEvents = onEvents;
    return { pause: jest.fn(), resume: jest.fn(() => true), stop: jest.fn(async () => void (mockFake.stopped += 1)), switchTo: jest.fn((p: unknown) => void mockFake.switched.push(p)) };
  }),
}));

// The phone's buzz (a native vibrator): counted here.
const mockBuzz = jest.fn();
jest.mock('../../src/services/haptics', () => ({ buzz: (...a: unknown[]) => mockBuzz(...a) }));

const layout = async () => fireEvent(await screen.findByTestId('mushaf-view'), 'layout', { nativeEvent: { layout: { width: 400, height: 760 } } });
const lastSaved = (services: { saveSettings: jest.Mock }) => services.saveSettings.mock.calls[services.saveSettings.mock.calls.length - 1][0] as Settings;
const ready: Settings = { ...DEFAULT_SETTINGS, quran: { ...DEFAULT_QURAN, tasmee: { ...DEFAULT_TASMEE, ready: true, record: 'no' } } };
const emit = (events: TasmeeEvent[]) => act(async () => mockFake.onEvents?.(events));

beforeEach(() => {
  mockBuzz.mockClear();
  mockFake.onEvents = null;
  mockFake.have = false;
  mockFake.stopped = 0;
  mockFake.switched = [];
});

describe('«التسميع» on the mushaf page (design أ)', () => {
  it('first use: the explanation, the microphone, then the one download', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />);
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    expect(await screen.findByText('سمّع حفظك على هاتفك')).toBeTruthy();
    expect(screen.getByText('التسميع مبني على رواية حفص عن عاصم.')).toBeTruthy();
    expect(screen.getByTestId('tasmee-notice').props.children).toBe('ملاحظات آلية من الجهاز، قد تخطئ وقد تفوتها أخطاء، ولا تغني عن القراءة على معلّم متقن.');
    await fireEvent.press(screen.getByTestId('tasmee-intro-next'));
    await fireEvent.press(await screen.findByTestId('tasmee-mic-allow'));
    // About 33 MB: the light listener and the reference.
    expect(await screen.findByText('٣٣ ميغابايت تقريبًا')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tasmee-download'));
    expect(await screen.findByText('ماذا تسمّع؟')).toBeTruthy();
    await waitFor(() => expect(lastSaved(services).quran.tasmee.ready).toBe(true));
  });

  it('recites the page: words lit and hidden on the page, a note on tap, then the summary and the history', async () => {
    mockFake.have = true;
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: ready });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    // Al-Fatiha, one sura: the engine is told the ayahs to expect.
    expect(mockFake.passage).toEqual({ surah: 1, fromAyah: 1, toAyah: 7 });
    expect(await screen.findByTestId('tasmee-bar')).toBeTruthy();
    expect(screen.getByTestId('tasmee-status').props.children).toBe('أتعرف على موضعك… واصل القراءة');
    await emit([
      // The engine counts words from 1: its word 2 of ayah 2 is the page's second word (1), its word 1 the first (0).
      { type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 2, word: 2 }, span: { start: { surah: 1, ayah: 1, word: 1 }, end: { surah: 1, ayah: 2, word: 2 } } }] },
      { type: 'checker', id: 'a', state: 'confirmed', errorClass: 'wrong_word', location: { surah: 1, ayah: 2, word: 1 } },
    ]);
    // A different word stops the page there too (Mohamed, 20 Dec), in both modes.
    expect(screen.getByTestId('tasmee-status').props.children).toBe('كلمة مختلفة');
    expect(screen.getByTestId('tasmee-held-card')).toBeTruthy();
    // The card says the rule and the word, with no explanation, in both modes (Mohamed, 27 Dec); the reader carries on, and the marked word opens its note.
    expect(screen.getByTestId('tasmee-held-text').props.children).toBe('ٱلۡحَمۡدُ');
    await fireEvent.press(screen.getByTestId('tasmee-held-go'));
    await fireEvent.press(await screen.findByTestId('tasmee-word-1-0'));
    expect(await screen.findByText('كلمة مختلفة')).toBeTruthy();
    expect(screen.getByText('بدت للجهاز هذه الكلمة على غير ما في المصحف.')).toBeTruthy();
    await fireEvent(screen.getByTestId('tasmee-note-backdrop'), 'press');
    await fireEvent.press(screen.getByTestId('tasmee-finish'));
    expect(await screen.findByText('انتهى التسميع')).toBeTruthy();
    expect(screen.getByTestId('tasmee-count-different').props.children).toBe('١');
    expect(screen.getByTestId('tasmee-count-notHeard').props.children).toBe('٠');
    expect(mockFake.stopped).toBe(1);
    // Stopped in ayah 2: only that far is recorded, and the summary says where the phone stopped following.
    expect(screen.getByTestId('tasmee-followed').props.children).toBe('تابعك الجهاز إلى الفاتحة، الآية ٢، وما بعده لم يُسمَّع في هذا التسميع.');
    await waitFor(() => expect(lastSaved(services).quran.tasmee.history[0]).toMatchObject({ from: 0, to: 1, memo: 1, pron: 0 }));
  });

  // Mohamed, 27 Dec: said again rightly, the mistake leaves the page; the record keeps that he slipped and corrected it.
  it('takes a corrected mistake off the page and keeps it in the record; back goes one page at a time', async () => {
    mockFake.have = true;
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: ready });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    const at = (word: number, start = 1) => ({ type: 'position' as const, state: 'locked' as const, observed: [{ word: { surah: 1, ayah: 2, word }, span: { start: { surah: 1, ayah: 2, word: start }, end: { surah: 1, ayah: 2, word } } }] });
    await emit([at(4), { type: 'checker', id: 'a', state: 'confirmed', errorClass: 'wrong_word', location: { surah: 1, ayah: 2, word: 2 } }]);
    expect(screen.getByTestId('tasmee-held-card')).toBeTruthy();
    await emit([at(1)]);
    await emit([at(2)]);
    await emit([at(3)]);
    expect(screen.queryByTestId('tasmee-held-card')).toBeNull();
    expect(screen.queryByTestId('tasmee-note-card')).toBeNull();
    await fireEvent.press(screen.getByTestId('tasmee-finish'));
    expect((await screen.findByTestId('tasmee-count-fixed')).props.children).toBe('١');
    expect(screen.getByTestId('tasmee-count-different').props.children).toBe('٠');
    expect(screen.getByTestId('tasmee-place-fixed')).toHaveTextContent('✓ صحّحتها');
    await waitFor(() => expect(lastSaved(services).quran.tasmee.history[0]).toMatchObject({ memo: 0, fixed: 1, notes: [{ k: 'different', g: 1, w: 1, f: true }] }));

    // «التسميعات السابقة»: details, then back to the list, then to the choices, then the sheet closes.
    await act(async () => void takeBackStep());
    expect(screen.queryByTestId('tasmee-summary')).toBeNull();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-history-open'));
    await fireEvent.press(await screen.findByTestId('tasmee-record-details-0'));
    expect(await screen.findByTestId('tasmee-details-back')).toBeTruthy();
    await act(async () => void takeBackStep());
    expect(screen.getByTestId('tasmee-record-0')).toBeTruthy();
    await act(async () => void takeBackStep());
    expect(screen.getByTestId('tasmee-begin')).toBeTruthy();
    await act(async () => void takeBackStep());
    expect(screen.queryByTestId('tasmee-begin')).toBeNull();
    expect(takeBackStep()).toBe(false);
  });

  // Mohamed, 19 Dec: «يوقنون مفيهاش ر اصلا ليه الملاحظه ده». A haraka note says what it is about, and the
  // paragraph on the rāʾ's two ways stays under tafkhim notes on words with a rāʾ.
  it('explains a haraka note on «يُوقِنُونَ» without the paragraph on the rāʾ', async () => {
    mockFake.have = true;
    const pronOn: Settings = { ...ready, quran: { ...ready.quran, tasmee: { ...ready.quran.tasmee, pron: true } } };
    await renderWithApp(<MushafScreen page={2} onBack={jest.fn()} />, { settings: pronOn });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    await emit([
      { type: 'position', state: 'locked', observed: [{ word: { surah: 2, ayah: 4, word: 12 }, span: { start: { surah: 2, ayah: 1, word: 1 }, end: { surah: 2, ayah: 4, word: 12 } } }] },
      { type: 'checker', id: 'h', state: 'confirmed', errorClass: 'short_vowel', location: { surah: 2, ayah: 4, word: 12 } },
    ]);
    await fireEvent.press(await screen.findByTestId('tasmee-word-10-11'));
    expect(await screen.findByText('الحركات وحروف المد')).toBeTruthy();
    expect(screen.getByText('بدت للجهاز حركةٌ أو حرفُ مدٍّ في هذه الكلمة على غير ما يُقرأ به.')).toBeTruthy();
    expect(screen.queryByTestId('tasmee-two-ways')).toBeNull();
    expect(screen.queryByText(/كتفخيم الراء/)).toBeNull();
  });

  // Mohamed, 19 Dec: «لما اعدي كلمات في الآية وأنساها بيكمل عادي، المفروض يقف ويعمل فيبريشن».
  describe('a word left out', () => {
    const P = (ayah: number, word: number, fromAyah = ayah, fromWord = word): TasmeeEvent => ({
      type: 'position',
      state: 'locked',
      observed: [{ word: { surah: 1, ayah, word }, span: { start: { surah: 1, ayah: fromAyah, word: fromWord }, end: { surah: 1, ayah, word } } }],
    });
    const skip: TasmeeEvent = { type: 'checker', id: 'o', state: 'suspected', errorClass: 'omitted_word', location: { surah: 1, ayah: 2, word: 3 } };
    // A word's tint layer; a veiled word's is the veil, the same as on the last ayah not reached yet.
    const tintOf = (g: number, w: number) => StyleSheet.flatten(screen.getByTestId(`tint-${g}-${w}`, { includeHiddenElements: true }).props.style).backgroundColor;
    const veiled = (g: number, w: number) => tintOf(g, w) === tintOf(6, 0);
    const start = async (settings: Settings) => {
      mockFake.have = true;
      await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings });
      await layout();
      await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
      await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
      await fireEvent.press(screen.getByTestId('tasmee-begin'));
      await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    };

    it('stops there, buzzes once, keeps what follows veiled, and goes on when the reader goes back', async () => {
      await start(ready);
      await emit([P(2, 2, 1, 1)]);
      await emit([P(2, 4, 2, 4), skip]);
      expect(screen.getByTestId('tasmee-status').props.children).toBe('كلمة لم تُسمَع');
      // «مراجعة الحفظ»: the word left out is not written on the card, only the ayah it is in.
      expect(screen.getByTestId('tasmee-held-text').props.children).toBe('ارجع إلى الآية ٢');
      expect(veiled(1, 2)).toBe(true);
      expect(veiled(1, 3)).toBe(true);
      expect(veiled(1, 1)).toBe(false);
      // A clear double pulse, not a tick (Mohamed, 21 Dec).
      expect(mockBuzz).toHaveBeenCalledTimes(1);
      expect(mockBuzz).toHaveBeenLastCalledWith('interval');
      // The reader reads on: nothing after the word left out is lit, and one more buzz to go back (Mohamed, 21 Dec).
      await emit([P(3, 2, 3, 1)]);
      expect(veiled(2, 0)).toBe(true);
      expect(mockBuzz).toHaveBeenCalledTimes(2);
      // Reading on further: no third.
      await emit([P(3, 3, 3, 2)]);
      expect(mockBuzz).toHaveBeenCalledTimes(2);
      // Back to the word: following goes on from it.
      await emit([P(2, 3, 2, 3)]);
      expect(screen.queryByTestId('tasmee-held-card')).toBeNull();
      expect(screen.getByTestId('tasmee-status').props.children).toBe('أستمع…');
      expect(mockBuzz).toHaveBeenCalledTimes(2);
    });

    it('carries on from where the reader is with «تابِع من موضعك»', async () => {
      await start(ready);
      await emit([P(2, 2, 1, 1)]);
      await emit([P(3, 1, 2, 4), skip]);
      await fireEvent.press(screen.getByTestId('tasmee-held-go'));
      expect(screen.queryByTestId('tasmee-held-card')).toBeNull();
      expect(screen.getByTestId('tasmee-status').props.children).toBe('أستمع…');
    });

    it('names the sura when the passage spans two', async () => {
      mockFake.have = true;
      // Page 106: the end of al-Nisa and the start of al-Ma'ida.
      await renderWithApp(<MushafScreen page={106} onBack={jest.fn()} />, { settings: ready });
      await layout();
      await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
      await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
      await fireEvent.press(screen.getByTestId('tasmee-begin'));
      await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
      const at = (word: number) => ({ surah: 5, ayah: 1, word });
      await emit([{ type: 'position', state: 'locked', observed: [{ word: at(1), span: { start: { surah: 4, ayah: 176, word: 1 }, end: at(1) } }] }]);
      await emit([
        { type: 'position', state: 'locked', observed: [{ word: at(4), span: { start: at(4), end: at(4) } }] },
        { type: 'checker', id: 'o', state: 'suspected', errorClass: 'omitted_word', location: at(2) },
      ]);
      expect(screen.getByTestId('tasmee-held-text').props.children).toBe('ارجع إلى الآية ١ من سورة المائدة');
    });

    // «أظهر الكلمة» (19 Dec): the word left out shows, and its ayah is not counted as recited from memory.
    it('shows the word on request, and does not count its ayah from memory', async () => {
      mockFake.have = true;
      const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: ready });
      await layout();
      await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
      await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
      await fireEvent.press(screen.getByTestId('tasmee-begin'));
      await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
      await emit([P(2, 2, 1, 1)]);
      await emit([P(2, 4, 2, 4), skip]);
      expect(veiled(1, 2)).toBe(true);
      await fireEvent.press(screen.getByTestId('tasmee-held-show'));
      expect(veiled(1, 2)).toBe(false);
      expect(screen.queryByTestId('tasmee-held-show')).toBeNull();
      // The word is now on the card; the stop stays until the reader reads it.
      expect(String(screen.getByTestId('tasmee-held-text').props.children).length).toBeGreaterThan(0);
      expect(screen.getByTestId('tasmee-held-card')).toBeTruthy();
      await emit([P(2, 3, 2, 3), { type: 'checker', id: 'o', state: 'resolved', errorClass: 'omitted_word', location: { surah: 1, ayah: 2, word: 3 } }, P(3, 3, 2, 3)]);
      expect(screen.queryByTestId('tasmee-held-card')).toBeNull();
      await fireEvent.press(screen.getByTestId('tasmee-finish'));
      await waitFor(() => expect(lastSaved(services).quran.tasmee.history[0]).toMatchObject({ prompted: 1, hide: true }));
      // Ayahs 1 and 3 count; ayah 2, with the word shown, does not.
      expect(lastSaved(services).quran.tasmee.done).toEqual([
        [0, 0],
        [2, 2],
      ]);
    });

    it('writes the word on the card with the text shown, and does not buzz with the option off', async () => {
      const quiet: Settings = { ...ready, quran: { ...ready.quran, tasmee: { ...ready.quran.tasmee, hide: false, buzz: false } } };
      await start(quiet);
      await emit([P(2, 2, 1, 1)]);
      await emit([P(2, 4, 2, 4), skip]);
      expect(screen.getByTestId('tasmee-held-card')).toBeTruthy();
      expect(String(screen.getByTestId('tasmee-held-text').props.children).length).toBeGreaterThan(0);
      expect(mockBuzz).not.toHaveBeenCalled();
    });

    it('buzzes once for a different word, not again while it stands', async () => {
      await start(ready);
      const diff: TasmeeEvent = { type: 'checker', id: 'd', state: 'confirmed', errorClass: 'wrong_word', location: { surah: 1, ayah: 2, word: 2 } };
      await emit([P(2, 3, 1, 1), diff]);
      // The same place heard again: no second buzz while the reader has not read on.
      await emit([P(2, 3, 1, 1)]);
      expect(mockBuzz).toHaveBeenCalledTimes(1);
      expect(mockBuzz).toHaveBeenLastCalledWith('interval');
    });

    it('buzzes once more when the reader reads on past a different word that still stands (Mohamed, 21 Dec)', async () => {
      await start(ready);
      const diff: TasmeeEvent = { type: 'checker', id: 'd', state: 'confirmed', errorClass: 'wrong_word', location: { surah: 1, ayah: 2, word: 2 } };
      await emit([P(2, 2, 1, 1), diff]);
      expect(mockBuzz).toHaveBeenCalledTimes(1);
      await emit([P(3, 1, 2, 2)]);
      expect(mockBuzz).toHaveBeenCalledTimes(2);
      await emit([P(3, 3, 3, 1)]);
      expect(mockBuzz).toHaveBeenCalledTimes(2);
    });
  });

  // Mohamed, 20 Dec: the engine always gets the words to expect. «من حيث تبدأ» listens freely until the place
  // is found, then is told the part of the page and sura from there, and the next sura at its end.
  it('tells the engine the passage once the place is found, and the next sura at the end of one', async () => {
    mockFake.have = true;
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: ready });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-free'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    expect(mockFake.passage).toBeNull();
    await emit([{ type: 'position', state: 'acquiring', observed: [] }]);
    expect(mockFake.switched).toEqual([]);
    await emit([{ type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 7, word: 3 }, span: { start: { surah: 1, ayah: 7, word: 1 }, end: { surah: 1, ayah: 7, word: 3 } } }] }]);
    expect(mockFake.switched).toEqual([{ surah: 1, fromAyah: 7, toAyah: 7 }]);
    await emit([{ type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 7, word: 8 }, span: { start: { surah: 1, ayah: 7, word: 3 }, end: { surah: 1, ayah: 7, word: 8 } } }] }]);
    expect(mockFake.switched).toHaveLength(1);
    await emit([{ type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 7, word: 9 }, span: { start: { surah: 1, ayah: 7, word: 8 }, end: { surah: 1, ayah: 7, word: 9 } } }] }]);
    expect(mockFake.switched).toEqual([
      { surah: 1, fromAyah: 7, toAyah: 7 },
      { surah: 2, fromAyah: 1, toAyah: 5 },
    ]);
  });

  // Mohamed, 19 Dec: «لما نقلت للصفحه الي بعد كده الصفحه كانت ظاهره». A page tasmee carries on to the next
  // page, in the same mode, without the summary in between.
  it('carries a page tasmee on to the next page when its last word is reached', async () => {
    mockFake.have = true;
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: ready });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    expect(mockFake.passage).toEqual({ surah: 1, fromAyah: 1, toAyah: 7 });
    await emit([{ type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 7, word: 9 }, span: { start: { surah: 1, ayah: 1, word: 1 }, end: { surah: 1, ayah: 7, word: 9 } } }] }]);
    await waitFor(() => expect(mockFake.passage).toEqual({ surah: 2, fromAyah: 1, toAyah: 5 }));
    expect(mockFake.stopped).toBe(1);
    expect(screen.queryByText('انتهى التسميع')).toBeNull();
    expect(await screen.findByTestId('tasmee-bar')).toBeTruthy();
  });

  // Islamic review, 19 Dec: a tasmee carried on over pages ends with one summary of all its pages.
  it('sums up every page of a tasmee carried on, with the pages in its title', async () => {
    mockFake.have = true;
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: ready });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    await emit([
      { type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 3, word: 2 }, span: { start: { surah: 1, ayah: 1, word: 1 }, end: { surah: 1, ayah: 3, word: 2 } } }] },
      { type: 'checker', id: 'p1', state: 'confirmed', errorClass: 'wrong_word', location: { surah: 1, ayah: 2, word: 1 } },
    ]);
    // The different word stops the page (20 Dec); the reader carries on.
    await fireEvent.press(await screen.findByTestId('tasmee-held-go'));
    await emit([{ type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 7, word: 9 }, span: { start: { surah: 1, ayah: 3, word: 2 }, end: { surah: 1, ayah: 7, word: 9 } } }] }]);
    await waitFor(() => expect(mockFake.passage).toEqual({ surah: 2, fromAyah: 1, toAyah: 5 }));
    await emit([
      { type: 'position', state: 'locked', observed: [{ word: { surah: 2, ayah: 2, word: 3 }, span: { start: { surah: 2, ayah: 1, word: 1 }, end: { surah: 2, ayah: 2, word: 3 } } }] },
      { type: 'checker', id: 'p2', state: 'confirmed', errorClass: 'omitted_word', location: { surah: 2, ayah: 2, word: 2 } },
    ]);
    await fireEvent.press(screen.getByTestId('tasmee-finish'));
    expect(await screen.findByText('انتهى التسميع')).toBeTruthy();
    expect(screen.getByTestId('tasmee-summary-pages').props.children).toBe('الصفحات ١–٢');
    expect(screen.getByText('الفاتحة ١ – البقرة ٢')).toBeTruthy();
    expect(screen.getByTestId('tasmee-count-different').props.children).toBe('١');
    expect(screen.getByTestId('tasmee-count-notHeard').props.children).toBe('١');
    expect(screen.getAllByTestId('tasmee-quran-place')).toHaveLength(2);
    // Each page keeps its own record in the history.
    await waitFor(() => expect(lastSaved(services).quran.tasmee.history.map((h) => [h.from, h.to])).toEqual([[7, 8], [0, 6]]));
  });

  it('starts a new summary when the reader starts a new tasmee', async () => {
    mockFake.have = true;
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: ready });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    await emit([{ type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 2, word: 2 }, span: { start: { surah: 1, ayah: 1, word: 1 }, end: { surah: 1, ayah: 2, word: 2 } } }] }]);
    await fireEvent.press(screen.getByTestId('tasmee-finish'));
    expect(await screen.findByText('انتهى التسميع')).toBeTruthy();
    expect(screen.queryByTestId('tasmee-summary-pages')).toBeNull();
  });

  // Mohamed, 18 Dec: «لون الكلمة اللي بتتقرا قريب أو شبه اللي بعدها». The current word was the
  // ayah highlight, a pale green next to the veil's pale green; now amber.
  it('shows the word being read in a colour of its own, apart from the hidden words after it', async () => {
    mockFake.have = true;
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: ready });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    // The reader is on the second word of ayah 3 (its first alone is not yet the reader in it, 20 Dec); ayah 4 is still hidden.
    await emit([{ type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 3, word: 2 }, span: { start: { surah: 1, ayah: 1, word: 1 }, end: { surah: 1, ayah: 3, word: 2 } } }] }]);
    // The tint is a layer in the word's box, the width of the word.
    const bgOf = (id: string) => wordTint(screen.getByTestId(id, { includeHiddenElements: true }));
    // The current word is the ayah's second, not its first: found by its tint among the page's words.
    const tints = screen.container.queryAll((n) => n.type === 'Text').map((t) => wordTint(t as never));
    expect(tints.filter((c) => c === '#F0C75A')).toHaveLength(1);
    const current = tints.find((c) => c === '#F0C75A');
    const hidden = bgOf('ayah-3');
    expect(current).toBe('#F0C75A');
    expect(hidden).toBeDefined();
    expect(hidden).not.toBe(current);
  });

  // Mohamed, 18 Dec (page 106, Galaxy S24 Ultra): «الحروف ساعات بتبقى مختفية… داخلة في بعضها». The veiled
  // words showed through (a transparent colour did not always take on the phone), and the veil or the amber
  // of one word, painted on its whole box, lay over the marks of the word drawn before it.
  it('hides veiled words by opacity, and keeps every tint to its own word', async () => {
    mockFake.have = true;
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: ready });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    await emit([{ type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 3, word: 1 }, span: { start: { surah: 1, ayah: 1, word: 1 }, end: { surah: 1, ayah: 3, word: 1 } } }] }]);
    const hidden = screen.getByTestId('ayah-3', { includeHiddenElements: true });
    const style = StyleSheet.flatten(hidden.props.style);
    expect(style.opacity).toBe(0);
    expect(style.color).not.toBe('transparent');
    // The box itself carries no colour; the tint layer stops short of the mark room on both sides.
    for (const id of ['ayah-2', 'ayah-3']) {
      const word = screen.getByTestId(id, { includeHiddenElements: true });
      const box = word.parent as unknown as { props: { style: unknown }; children: { props: { style: unknown } }[] };
      expect(StyleSheet.flatten(box.props.style as never).backgroundColor).toBeUndefined();
      const tint = box.children.map((c) => StyleSheet.flatten(c.props?.style as never) as { position?: string; left?: number; right?: number }).find((x) => x?.position === 'absolute');
      expect(tint?.left).toBeGreaterThan(0);
      expect(tint?.right).toBe(tint?.left);
      expect(-(StyleSheet.flatten(box.props.style as never).marginHorizontal as number)).toBeCloseTo(tint?.left as number);
    }
  });

  it('opens from an ayah, and stays with Hafs', async () => {
    mockFake.have = true;
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: ready });
    await layout();
    await fireEvent.press(await screen.findByTestId('ayah-3'));
    await fireEvent.press(await screen.findByTestId('menu-tasmee'));
    expect(await screen.findByTestId('tasmee-choice-from')).toBeTruthy();
    expect(screen.getByTestId('tasmee-choice-from').props.accessibilityState.selected).toBe(true);
  });

  // Design أ of the whole tasmee (Mohamed, 19 Dec): a quiet companion over the mushaf.
  describe('design أ: start sheet, floating bar, note card, summary cards', () => {
    it('keeps the options off the first view of the start sheet', async () => {
      mockFake.have = true;
      await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: ready });
      await layout();
      await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
      expect(await screen.findByTestId('tasmee-mode-review')).toBeTruthy();
      expect(screen.getByTestId('tasmee-mode-follow')).toBeTruthy();
      expect(screen.queryByTestId('tasmee-pron')).toBeNull();
      expect(screen.getByTestId('tasmee-choice-hint').props.children).toBe('الفاتحة ١–٧');
      await fireEvent.press(screen.getByTestId('tasmee-options-open'));
      expect(await screen.findByTestId('tasmee-pron')).toBeTruthy();
      expect(screen.getByText('خيارات التسميع')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('tasmee-options-back'));
      expect(await screen.findByTestId('tasmee-begin')).toBeTruthy();
    });

    it('shows where the reader is, and a note as a card that goes when the engine drops it', async () => {
      mockFake.have = true;
      await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: ready });
      await layout();
      await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
      await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
      await fireEvent.press(screen.getByTestId('tasmee-begin'));
      await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
      // The note card's place is kept for the whole tasmee, so the page does not change height (Islamic review, 19 Dec).
      const slotHeight = () => StyleSheet.flatten(screen.getByTestId('tasmee-note-slot').props.style).height;
      const before = slotHeight();
      expect(before).toBeGreaterThan(0);
      expect(screen.queryByTestId('tasmee-note-card')).toBeNull();
      await emit([
        { type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 2, word: 2 }, span: { start: { surah: 1, ayah: 1, word: 1 }, end: { surah: 1, ayah: 2, word: 2 } } }] },
        { type: 'checker', id: 'a', state: 'confirmed', errorClass: 'wrong_word', location: { surah: 1, ayah: 2, word: 1 } },
      ]);
      expect(slotHeight()).toBe(before);
      expect(screen.getByTestId('tasmee-bar-title').props.children).toBe('الآية ٢ (٢ من ٧)');
      // A different word stops the page (20 Dec): the card is the stop's, in the same place.
      expect(await screen.findByTestId('tasmee-held-card')).toBeTruthy();
      // Corrected: the engine drops the note, and the stop goes with it.
      await emit([{ type: 'checker', id: 'a', state: 'resolved', errorClass: 'wrong_word', location: { surah: 1, ayah: 2, word: 1 } }]);
      await waitFor(() => expect(screen.queryByTestId('tasmee-held-card')).toBeNull());
      // An addition shows as a note card above the bar, and does not stop the page.
      await emit([{ type: 'checker', id: 'x', state: 'confirmed', errorClass: 'added_word', location: { surah: 1, ayah: 2, word: 2 } }]);
      expect(await screen.findByTestId('tasmee-note-card')).toBeTruthy();
      expect(screen.queryByTestId('tasmee-held-card')).toBeNull();
    });

    it('opens the note from its card, and sums up in cards', async () => {
      mockFake.have = true;
      // «تلاوة مع المتابعة»: the text shown, so the stop's card names the word and opens its note.
      const follow: Settings = { ...ready, quran: { ...ready.quran, tasmee: { ...ready.quran.tasmee, hide: false } } };
      await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: follow });
      await layout();
      await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
      await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
      await fireEvent.press(screen.getByTestId('tasmee-begin'));
      await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
      await emit([
        { type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 2, word: 2 }, span: { start: { surah: 1, ayah: 1, word: 1 }, end: { surah: 1, ayah: 2, word: 2 } } }] },
        { type: 'checker', id: 'a', state: 'confirmed', errorClass: 'wrong_word', location: { surah: 1, ayah: 2, word: 1 } },
      ]);
      await fireEvent.press(await screen.findByTestId('tasmee-held-open'));
      expect(await screen.findByText('بدت للجهاز هذه الكلمة على غير ما في المصحف.')).toBeTruthy();
      await fireEvent(screen.getByTestId('tasmee-note-backdrop'), 'press');
      await fireEvent.press(screen.getByTestId('tasmee-finish'));
      expect(await screen.findByTestId('tasmee-summary-head')).toBeTruthy();
      expect(screen.getByText('آيتان')).toBeTruthy();
      expect(screen.getByText('مواضع للمراجعة: ١')).toBeTruthy();
      expect(screen.getByTestId('tasmee-not-judgment').props.children).toBe('ما يقوله الجهاز ليس حكمًا على تلاوتك.');
      expect(screen.getByText('أعد هذا المقطع')).toBeTruthy();
    });

    it('shows no card for a note on a word Hafs reads in two ways, and says so in the note and the summary', async () => {
      mockFake.have = true;
      const page = pageOf(4771);
      await renderWithApp(<MushafScreen page={page} onBack={jest.fn()} />, { settings: ready });
      await layout();
      await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
      await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
      await fireEvent.press(screen.getByTestId('tasmee-begin'));
      await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
      // al-Tur 37, «ٱلۡمُصَۣيۡطِرُونَ» heard with sīn: the engine calls it another word.
      await emit([
        { type: 'position', state: 'locked', observed: [{ word: { surah: 52, ayah: 37, word: 7 }, span: { start: { surah: 52, ayah: 37, word: 1 }, end: { surah: 52, ayah: 37, word: 7 } } }] },
        { type: 'checker', id: 's', state: 'confirmed', errorClass: 'wrong_word', location: { surah: 52, ayah: 37, word: 7 } },
      ]);
      await waitFor(() => expect(screen.getByTestId('tasmee-status').props.children).toBe('أستمع…'));
      expect(screen.queryByTestId('tasmee-note-card')).toBeNull();
      await fireEvent.press(screen.getByTestId('tasmee-finish'));
      expect(await screen.findByTestId('tasmee-summary-two-ways')).toBeTruthy();
      // Opened from the summary, the note says it too.
      await fireEvent.press(screen.getByTestId('tasmee-quran-place'));
      expect(await screen.findByTestId('tasmee-two-ways')).toBeTruthy();
    });
  });
});
