/**
 * «تسجيلات التسميع» and progress (design أ, Mohamed 18 Dec): the recording asked once, kept and
 * listened to with the words lighting; the two modes; the history as cards with progress; the
 * home card of the sura in progress.
 */
import { fireEvent, screen, waitFor, act, within } from '@testing-library/react-native';
import { AppState, StyleSheet } from 'react-native';
import { DEFAULT_QURAN } from '../../src/domain/quranSettings';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { DEFAULT_TASMEE, type TasmeeEvent, type TasmeeSettings } from '../../src/domain/tasmee';
import type { Settings } from '../../src/domain/types';
import { HomeScreen } from '../../src/ui/screens/HomeScreen';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import { STRINGS } from '../../src/i18n/strings';
import type { Lang } from '../../src/domain/types';
import { suraName } from '../../src/ui/quranUi';
import { at, renderWithApp } from '../helpers';

const mockFake: { onEvents: ((e: TasmeeEvent[]) => void) | null } = { onEvents: null };
jest.mock('../../src/services/tasmee', () => ({
  haveEngine: () => true,
  haveFile: () => true,
  deleteEngine: jest.fn(),
  releaseEngine: jest.fn(async () => undefined),
  downloadEngine: jest.fn(async () => undefined),
  TasmeeDownloadError: class extends Error {},
  startTasmee: jest.fn(async (_p: unknown, _pron: boolean, onEvents: (e: TasmeeEvent[]) => void) => {
    mockFake.onEvents = onEvents;
    return { pause: jest.fn(), resume: jest.fn(() => true), stop: jest.fn(async () => undefined) };
  }),
}));

// The files are native: the service stands in with a set of the recordings that exist.
const mockRec = { have: new Set<string>(), started: [] as string[], finished: [] as string[] };
jest.mock('../../src/services/tasmeeRecordings', () => {
  const real = jest.requireActual('../../src/services/tasmeeRecordings');
  return {
    ...real,
    audioFile: (id: string) => ({ uri: `file:///rec/${id}.wav` }),
    newRecordingId: () => 'r1',
    startRecording: jest.fn((id: string) => {
      mockRec.started.push(id);
      return true;
    }),
    finishRecording: jest.fn((id: string) => {
      mockRec.finished.push(id);
      mockRec.have.add(id);
      return 42000;
    }),
    hasRecording: (id: string) => mockRec.have.has(id),
    readTimeline: () => [
      [0, 0, 0],
      [1000, 1, 0],
    ],
    removeRecording: jest.fn((id: string) => void mockRec.have.delete(id)),
    removeAllRecordings: jest.fn(() => mockRec.have.clear()),
    purgeRecordings: jest.fn(() => []),
    usedSpace: () => ({ count: mockRec.have.size, bytes: mockRec.have.size * 1_900_000 }),
    exportRecording: jest.fn(async () => 'saved'),
    shareRecording: jest.fn(async () => 'shared'),
  };
});

const layout = async () => fireEvent(await screen.findByTestId('mushaf-view'), 'layout', { nativeEvent: { layout: { width: 400, height: 760 } } });
const lastSaved = (services: { saveSettings: jest.Mock }) => services.saveSettings.mock.calls[services.saveSettings.mock.calls.length - 1][0] as Settings;
const withTasmee = (t: Partial<TasmeeSettings>): Settings => ({ ...DEFAULT_SETTINGS, quran: { ...DEFAULT_QURAN, tasmee: { ...DEFAULT_TASMEE, ready: true, ...t } } });

beforeEach(() => {
  mockFake.onEvents = null;
  mockRec.have.clear();
  mockRec.started = [];
  mockRec.finished = [];
});

describe('«تسجيل التسميع»', () => {
  it('asks once before the first tasmee; «احفظ» keeps the recording, which the summary plays', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: withTasmee({}) });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    expect(await screen.findByText('هل تحفظ تسجيل التسميع؟')).toBeTruthy();
    expect(screen.getByText('سيُحفظ صوتك على هذا الهاتف فقط، ويُحذف بعد ٣٠ يومًا. يمكنك تغيير المدة أو حذفه متى شئت.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tasmee-rec-yes'));
    await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    expect(lastSaved(services).quran.tasmee.record).toBe('yes');
    expect(mockRec.started).toEqual(['r1']);
    // Up to al-Fatiha 7's sixth word (its last word would carry the tasmee on to page 2).
    await act(async () =>
      mockFake.onEvents?.([{ type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 7, word: 6 }, span: { start: { surah: 1, ayah: 1, word: 1 }, end: { surah: 1, ayah: 7, word: 6 } } }] }]),
    );
    await fireEvent.press(screen.getByTestId('tasmee-finish'));
    expect(await screen.findByText('انتهى التسميع')).toBeTruthy();
    expect(mockRec.finished).toEqual(['r1']);
    await waitFor(() => expect(lastSaved(services).quran.tasmee.history[0]).toMatchObject({ id: 'r1', ms: 42000, rec: true, hide: true }));
    // Six ayahs followed whole are in the progress, and al-Fatiha is the sura of the home card.
    expect(lastSaved(services).quran.tasmee.done).toEqual([[0, 5]]);
    expect(lastSaved(services).quran.tasmee.lastSura).toBe(1);
    await fireEvent.press(screen.getByTestId('tasmee-listen'));
    expect(await screen.findByTestId('tasmee-player')).toBeTruthy();
  });

  // Islamic review, 18 Dec: reading with the text shown is not tasmee from memory.
  it('reading «تلاوة مع المتابعة» is kept in the history but not counted as recited', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: withTasmee({ record: 'no', hide: false }) });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    await act(async () =>
      mockFake.onEvents?.([{ type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 7, word: 9 }, span: { start: { surah: 1, ayah: 1, word: 1 }, end: { surah: 1, ayah: 7, word: 9 } } }] }]),
    );
    await fireEvent.press(screen.getByTestId('tasmee-finish'));
    expect(await screen.findByText('انتهى التسميع')).toBeTruthy();
    await waitFor(() => expect(lastSaved(services).quran.tasmee.history[0]).toMatchObject({ from: 0, to: 6, hide: false }));
    expect(lastSaved(services).quran.tasmee.done).toEqual([]);
    expect(lastSaved(services).quran.tasmee.lastSura).toBe(0);
  });

  // Mohamed, 19 Dec: «مسجلش التسميع». Each link from the answer to the file the history plays.
  it('after «احفظ» a page tasmee still carries on to the next page, with a recording of its own', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: withTasmee({}) });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    await fireEvent.press(await screen.findByTestId('tasmee-rec-yes'));
    await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    const first = mockFake.onEvents;
    await act(async () =>
      mockFake.onEvents?.([{ type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 7, word: 9 }, span: { start: { surah: 1, ayah: 1, word: 1 }, end: { surah: 1, ayah: 7, word: 9 } } }] }]),
    );
    // Page 1 is kept with its recording, and page 2 starts with a new one.
    await waitFor(() => expect(mockFake.onEvents).not.toBe(first));
    expect(mockRec.finished).toEqual(['r1']);
    expect(mockRec.started).toEqual(['r1', 'r1']);
    await waitFor(() => expect(lastSaved(services).quran.tasmee.history[0]).toMatchObject({ id: 'r1', rec: true, from: 0, to: 6 }));
  });

  it('pauses when the app goes to the background, and keeps the recording when finished after', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: withTasmee({ record: 'yes' }) });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    await act(async () =>
      mockFake.onEvents?.([{ type: 'position', state: 'locked', observed: [{ word: { surah: 1, ayah: 3, word: 2 }, span: { start: { surah: 1, ayah: 1, word: 1 }, end: { surah: 1, ayah: 3, word: 2 } } }] }]),
    );
    // Every «change» listener hears the app go to the background (React Native's AppState is a mock here).
    const calls = (AppState.addEventListener as unknown as jest.Mock).mock.calls as [string, (s: string) => void][];
    await act(async () => calls.filter(([t]) => t === 'change').forEach(([, fn]) => fn('background')));
    expect(await screen.findByTestId('tasmee-resume')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tasmee-finish'));
    expect(await screen.findByText('انتهى التسميع')).toBeTruthy();
    expect(mockRec.finished).toEqual(['r1']);
    await waitFor(() => expect(lastSaved(services).quran.tasmee.history[0]).toMatchObject({ id: 'r1', rec: true }));
    expect(screen.getByTestId('tasmee-listen')).toBeTruthy();
  });

  it('asks with two choices of equal weight', async () => {
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: withTasmee({}) });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    const yes = StyleSheet.flatten(screen.getByTestId('tasmee-rec-yes').props.style);
    const no = StyleSheet.flatten(screen.getByTestId('tasmee-rec-no').props.style);
    expect(yes.backgroundColor).toBe(no.backgroundColor);
  });

  it('«لا تحفظ» records nothing and is not asked again', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: withTasmee({}) });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-choice-page'));
    await fireEvent.press(screen.getByTestId('tasmee-begin'));
    await fireEvent.press(await screen.findByTestId('tasmee-rec-no'));
    await waitFor(() => expect(mockFake.onEvents).not.toBeNull());
    expect(lastSaved(services).quran.tasmee.record).toBe('no');
    expect(mockRec.started).toEqual([]);
  });

  it('chooses the mode: «مراجعة الحفظ» hides the ayahs, «تلاوة مع المتابعة» shows them', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: withTasmee({ record: 'no' }) });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    expect(await screen.findByText('مراجعة الحفظ')).toBeTruthy();
    expect(screen.getByTestId('tasmee-mode-review').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('tasmee-mode-follow'));
    await waitFor(() => expect(lastSaved(services).quran.tasmee.hide).toBe(false));
    expect(screen.getByTestId('tasmee-mode-follow').props.accessibilityState.selected).toBe(true);
  });
});

describe('the history, the progress and the player', () => {
  const now = Date.now();
  const history: TasmeeSettings['history'] = [
    { at: now - 3600_000, from: 0, to: 6, memo: 2, pron: 1, id: 'h1', ms: 95000, rec: true, counts: { different: 1, notHeard: 1, added: 0, pron: 1 }, hide: true },
    { at: now - 2 * 86400_000, from: 7, to: 11, memo: 0, pron: 0, hide: true },
    { at: now - 3 * 86400_000, from: 12, to: 14, memo: 0, pron: 0, hide: false },
  ];
  const settings = withTasmee({ record: 'yes', history, weak: { '1:0': 3, '5:2': 2 }, done: [[0, 6], [7, 11]], lastSura: 2 });

  it('shows the week, the repeated places, the progress by sura, and the cards with their counts', async () => {
    mockRec.have.add('h1');
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-history-open'));
    expect(await screen.findByTestId('tasmee-progress-card')).toBeTruthy();
    // Al-Fatiha complete, five ayahs of al-Baqara.
    expect(screen.getByTestId('tasmee-progress-suras').props.children).toBe('١');
    // 12 of 6236 ayahs: «أقل من ١٪», never rounded up (Islamic review, 18 Dec).
    expect(screen.getByTestId('tasmee-progress-percent').props.children).toBe('أقل من ١٪');
    // The week from memory (12 ayahs) and, apart, what was read with the text (3).
    expect(within(screen.getByTestId('tasmee-stat-week')).getByText('١٢')).toBeTruthy();
    expect(within(screen.getByTestId('tasmee-stat-follow')).getByText('٣')).toBeTruthy();
    expect(screen.queryByTestId('tasmee-stat-repeated')).toBeNull();
    expect(screen.getByText('مواضع للمراجعة')).toBeTruthy();
    expect(screen.getByTestId('tasmee-sura-1')).toBeTruthy();
    expect(screen.getByText('٥ من ٢٨٦')).toBeTruthy();
    expect(screen.getByTestId('tasmee-repeated-1-0')).toBeTruthy();
    expect(screen.getByTestId('tasmee-repeated-5-2')).toBeTruthy();
    // The one with its recording plays; the other says it has none.
    expect(screen.getByTestId('tasmee-play-0')).toBeTruthy();
    expect(screen.queryByTestId('tasmee-play-1')).toBeNull();
    expect(screen.queryByTestId('tasmee-play-2')).toBeNull();
    expect(screen.getByTestId('tasmee-rec-used')).toBeTruthy();
  });

  // Mohamed, 19 Dec: a list of the suras recited in, each row with its progress, opening the tasmee there.
  it('lists the suras recited in, sorts them, and opens the tasmee where each goes on', async () => {
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-history-open'));
    await fireEvent.press(await screen.findByTestId('tasmee-suras-open'));
    expect(await screen.findByText('السور المسمَّعة', { exact: true }, { timeout: 2000 })).toBeTruthy();
    const fatiha = screen.getByTestId('tasmee-suras-row-1');
    expect(screen.getByTestId('tasmee-suras-done-1').props.accessibilityLabel).toBe('سُمِّعت آياتها كلها');
    expect(fatiha.props.accessibilityLabel).toBe('الفاتحة، ٧ من ٧ آية، سُمِّعت آياتها كلها، سمِّعها من أولها');
    expect(within(fatiha).getByText('سمِّعها من أولها ›')).toBeTruthy();
    const baqara = screen.getByTestId('tasmee-suras-row-2');
    expect(baqara.props.accessibilityLabel).toBe('البقرة، ٥ من ٢٨٦ آية، أكمل من الآية ٦');
    expect(within(baqara).getByText(/٥ من ٢٨٦ \(١٪\)، آخر تسميع/)).toBeTruthy();
    // The latest first: al-Fatiha (an hour ago) before al-Baqara (two days ago).
    await fireEvent.press(screen.getByTestId('tasmee-suras-sort-recent'));
    expect(screen.getByTestId('tasmee-suras-sort-recent').props.accessibilityState).toEqual({ selected: true });
    // A row opens the choice at the first ayah not recited, «من هذه الآية».
    await fireEvent.press(screen.getByTestId('tasmee-suras-row-2'));
    expect(await screen.findByText('ماذا تسمّع؟')).toBeTruthy();
    expect(screen.getByTestId('tasmee-choice-from').props.accessibilityState).toEqual({ selected: true });
  });

  it('says what to do when no sura is recited yet', async () => {
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: withTasmee({ record: 'no' }) });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-history-open'));
    await fireEvent.press(await screen.findByTestId('tasmee-suras-open'));
    expect(await screen.findByTestId('tasmee-suras-empty')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tasmee-suras-back'));
    expect(await screen.findByTestId('tasmee-progress-card')).toBeTruthy();
  });

  it('offers «استمع» only for a recording whose file is there', async () => {
    // h1 is marked kept, but its file is gone: the card says it has none, and nothing plays.
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-history-open'));
    expect(await screen.findByTestId('tasmee-record-0')).toBeTruthy();
    expect(screen.queryByTestId('tasmee-play-0')).toBeNull();
  });

  it('plays a recording from the history with its controls, and deletes it', async () => {
    mockRec.have.add('h1');
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-history-open'));
    await fireEvent.press(await screen.findByTestId('tasmee-play-0'));
    expect(await screen.findByTestId('tasmee-player')).toBeTruthy();
    expect(screen.getByTestId('tasmee-speed')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tasmee-speed'));
    expect(screen.getByLabelText('السرعة ١٫٢٥×')).toBeTruthy();
    // Save, share and delete wait behind «⋯», so the page stays in view.
    expect(screen.queryByTestId('tasmee-export')).toBeNull();
    await fireEvent.press(screen.getByTestId('tasmee-more'));
    await fireEvent.press(screen.getByTestId('tasmee-export'));
    await waitFor(() => expect(screen.getByTestId('tasmee-player-msg')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('tasmee-delete'));
    await waitFor(() => expect(screen.queryByTestId('tasmee-player')).toBeNull());
    expect(mockRec.have.has('h1')).toBe(false);
    await waitFor(() => expect(lastSaved(services).quran.tasmee.history[0].rec).toBe(false));
  });

  it('keeps for the days chosen, and turns keeping off', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
    await fireEvent.press(await screen.findByTestId('tasmee-history-open'));
    await fireEvent.press(await screen.findByTestId('tasmee-keep-7'));
    await waitFor(() => expect(lastSaved(services).quran.tasmee.keepDays).toBe(7));
    await fireEvent(screen.getByTestId('tasmee-rec-keep'), 'valueChange', false);
    await waitFor(() => expect(lastSaved(services).quran.tasmee.record).toBe('no'));
  });
});

describe('the home card of the sura in progress', () => {
  const home = (onOpenQuran: jest.Mock) => <HomeScreen onOpenAzkar={jest.fn()} onOpenWird={jest.fn()} onOpenQuran={onOpenQuran} onOpenSection={jest.fn()} />;

  // Mohamed, 19 Dec (build 189): «تسميع السوره واسمها مش مكتوب… وعاوز يظهر قرا كام في الميه منها».
  it('names the sura, says how much of it was recited, and continues from the first ayah not recited', async () => {
    const onOpenQuran = jest.fn();
    const memo = { at: at(9).getTime(), from: 0, to: 2, memo: 0, pron: 0, hide: true };
    await renderWithApp(home(onOpenQuran), { now: at(13), settings: withTasmee({ done: [[0, 2]], lastSura: 1, history: [memo] }) });
    fireEvent(await screen.findByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { width: 400, height: 128 } } });
    expect(await screen.findByText('تسميع سورة الفاتحة')).toBeTruthy();
    expect(screen.getByText('سُمِّع منها ٤٢٪')).toBeTruthy();
    // The title may take two lines rather than shrink (a shrunk one-line title dropped the name on Android).
    expect(screen.getByTestId('home-card-tasmee-title').props.numberOfLines).toBe(2);
    await fireEvent.press(screen.getByTestId('home-card-tasmee'));
    expect(onOpenQuran).toHaveBeenLastCalledWith({ page: 1, tasmee: 3 });
  });

  it('says under one percent, never 0, and names the sura in every language', async () => {
    const memo = { at: at(9).getTime(), from: 7, to: 7, memo: 0, pron: 0, hide: true };
    await renderWithApp(home(jest.fn()), { now: at(13), settings: withTasmee({ done: [[7, 7]], lastSura: 2, history: [memo] }) });
    fireEvent(await screen.findByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { width: 400, height: 128 } } });
    expect((await screen.findByTestId('home-card-tasmee-title')).props.children).toBe('تسميع سورة البقرة');
    expect(screen.getByTestId('home-card-tasmee-sub').props.children).toBe('سُمِّع منها أقل من ١٪');
    // The same card's words in the other languages: the sura's name is always there.
    const expected: Record<string, [string, string, string]> = {
      en: ['Tasmee: Al-Baqara', 'Less than 1% recited', '42% recited'],
      fr: ['Tasmi‘\u00a0: Al-Baqara', 'Moins de 1\u00a0% récité', '42\u00a0% récité'],
      de: ['Tasmi‘: Al-Baqara', 'Weniger als 1 % rezitiert', '42 % rezitiert'],
      pt: ['Tasmi‘: Al-Baqara', 'Menos de 1% recitado', '42% recitado'],
    };
    for (const [lang, [title, under, pct]] of Object.entries(expected)) {
      const t = STRINGS[lang as Lang].tasmee;
      expect(t.homeTitle(suraName(2, lang as Lang))).toBe(title);
      expect(t.homeDone(null)).toBe(under);
      expect(t.homeDone(42)).toBe(pct);
    }
  });

  it('is not shown once the sura is complete', async () => {
    await renderWithApp(home(jest.fn()), { now: at(13), settings: withTasmee({ done: [[0, 6]], lastSura: 1 }) });
    fireEvent(await screen.findByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { width: 400, height: 128 } } });
    expect(await screen.findByTestId('home-card-quran')).toBeTruthy();
    expect(screen.queryByTestId('home-card-tasmee')).toBeNull();
  });

  // Islamic review, 18 Dec: a reminder, not insistence.
  it('hides with a long press, and goes by itself after 14 days without a tasmee of the sura', async () => {
    const memo = { at: at(9).getTime(), from: 0, to: 2, memo: 0, pron: 0, hide: true };
    const { services } = await renderWithApp(home(jest.fn()), { now: at(13), settings: withTasmee({ done: [[0, 2]], lastSura: 1, history: [memo] }) });
    fireEvent(await screen.findByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { width: 400, height: 128 } } });
    await fireEvent(await screen.findByTestId('home-card-tasmee'), 'longPress');
    await waitFor(() => expect(lastSaved(services).quran.tasmee.homeCard).toBe(false));
    await waitFor(() => expect(screen.queryByTestId('home-card-tasmee')).toBeNull());
  });

  it('is not shown 14 days after the last tasmee of the sura', async () => {
    const old = { at: at(9, 0, 4).getTime(), from: 0, to: 2, memo: 0, pron: 0, hide: true };
    await renderWithApp(home(jest.fn()), { now: at(13), settings: withTasmee({ done: [[0, 2]], lastSura: 1, history: [old] }) });
    fireEvent(await screen.findByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { width: 400, height: 128 } } });
    expect(await screen.findByTestId('home-card-quran')).toBeTruthy();
    expect(screen.queryByTestId('home-card-tasmee')).toBeNull();
  });

  it('opens the tasmee sheet at that ayah', async () => {
    await renderWithApp(<MushafScreen page={1} tasmee={3} onBack={jest.fn()} />, { settings: withTasmee({ record: 'no' }) });
    await layout();
    expect(await screen.findByTestId('tasmee-choice-from')).toBeTruthy();
    expect(screen.getByTestId('tasmee-choice-from').props.accessibilityState.selected).toBe(true);
  });
});
