/**
 * «تفاصيل التسميع» (Mohamed, 20 Dec, design ب): a saved tasmee's ayahs with the places noted marked; a tap
 * on a marked word opens the right word, the recording from that place, and the word's rules with the verses
 * of «تحفة الأطفال». Records from before keep their counts and say the places are kept from now on.
 */
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { DEFAULT_QURAN } from '../../src/domain/quranSettings';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { DEFAULT_TASMEE, type TasmeeSettings } from '../../src/domain/tasmee';
import type { Settings } from '../../src/domain/types';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import { renderWithApp } from '../helpers';

const mockSeek = jest.fn(async () => undefined);
jest.mock('expo-audio', () => ({
  createAudioPlayer: () => ({
    play: jest.fn(),
    pause: jest.fn(),
    remove: jest.fn(),
    seekTo: mockSeek,
    setPlaybackRate: jest.fn(),
    addListener: () => ({ remove: jest.fn() }),
  }),
  createAudioPlaylist: () => ({ play: jest.fn(), pause: jest.fn(), add: jest.fn(), insert: jest.fn(), skipTo: jest.fn(), addListener: () => ({ remove: jest.fn() }), release: jest.fn() }),
  setAudioModeAsync: jest.fn(async () => undefined),
  setIsAudioActiveAsync: jest.fn(async () => undefined),
}));

jest.mock('../../src/services/tasmee', () => ({
  haveEngine: () => true,
  haveFile: () => true,
  deleteEngine: jest.fn(),
  releaseEngine: jest.fn(async () => undefined),
  downloadEngine: jest.fn(async () => undefined),
  TasmeeDownloadError: class extends Error {},
  startTasmee: jest.fn(),
}));

const mockHave = new Set<string>();
jest.mock('../../src/services/tasmeeRecordings', () => {
  const real = jest.requireActual('../../src/services/tasmeeRecordings');
  return {
    ...real,
    audioFile: (id: string) => ({ uri: `file:///rec/${id}.m4a` }),
    hasRecording: (id: string) => mockHave.has(id),
    readTimeline: () => [[0, 9, 0]],
    purgeRecordings: jest.fn(() => []),
    usedSpace: () => ({ count: mockHave.size, bytes: 0 }),
  };
});

type ReResult = { kind: 'done'; notes: { k: string; g: number; w: number; t?: number }[] } | { kind: 'cancelled' } | { kind: 'failed' };
const mockReanalyse = jest.fn<Promise<ReResult>, [unknown, unknown, boolean, (p: number) => void, () => boolean]>();
jest.mock('../../src/services/tasmeeReanalyse', () => ({
  canReanalyse: (h: { id?: string; rec?: boolean }) => !!h.id && !!h.rec && mockHave.has(h.id),
  reanalyse: (...a: [unknown, unknown, boolean, (p: number) => void, () => boolean]) => mockReanalyse(...a),
}));

/** The settings the app saved last. */
const lastSaved = (services: { saveSettings: jest.Mock }) => services.saveSettings.mock.calls[services.saveSettings.mock.calls.length - 1][0] as Settings;

const layout = async () => fireEvent(await screen.findByTestId('mushaf-view'), 'layout', { nativeEvent: { layout: { width: 400, height: 760 } } });
const withTasmee = (t: Partial<TasmeeSettings>): Settings => ({ ...DEFAULT_SETTINGS, quran: { ...DEFAULT_QURAN, tajweed: true, tasmee: { ...DEFAULT_TASMEE, ready: true, ...t } } });
const now = Date.now();
// Al-Baqara 3–5 (g 9–11): «يُوقِنُونَ» (2:4, word 11, from 0) read as another word, and «رَزَقۡنَٰهُمۡ» (2:3, word 6) not heard.
const withNotes: TasmeeSettings['history'][number] = {
  at: now - 3600_000,
  from: 9,
  to: 11,
  memo: 2,
  pron: 0,
  id: 'h1',
  ms: 60_000,
  rec: true,
  hide: true,
  counts: { different: 1, notHeard: 1, added: 0, pron: 0 },
  notes: [
    { k: 'notHeard', g: 9, w: 6, t: 4000 },
    { k: 'different', g: 10, w: 11, t: 23_500 },
  ],
};
const old: TasmeeSettings['history'][number] = { at: now - 86400_000, from: 9, to: 11, memo: 1, pron: 0, hide: true, counts: { different: 1, notHeard: 0, added: 0, pron: 0 } };
const none: TasmeeSettings['history'][number] = { at: now - 2 * 86400_000, from: 7, to: 8, memo: 0, pron: 0, hide: true, counts: { different: 0, notHeard: 0, added: 0, pron: 0 }, notes: [] };

const openDetails = async (i: number) => {
  await layout();
  await fireEvent.press(screen.getByTestId('mushaf-tasmee'));
  await fireEvent.press(await screen.findByTestId('tasmee-history-open'));
  await fireEvent.press(await screen.findByTestId(`tasmee-record-details-${i}`));
};

beforeEach(() => {
  mockHave.clear();
  mockReanalyse.mockReset();
  mockSeek.mockClear();
});

describe('«تفاصيل التسميع»', () => {
  it('shows the ayahs with the places marked, and the limits line', async () => {
    await renderWithApp(<MushafScreen page={2} onBack={jest.fn()} />, { settings: withTasmee({ history: [withNotes, old, none] }) });
    await openDetails(0);
    expect(await screen.findByTestId('tasmee-details-limit')).toBeTruthy();
    expect(screen.getByText(/وقد يخطئ الجهاز في السماع/)).toBeTruthy();
    expect(await screen.findByTestId('tasmee-detail-ayah-9')).toBeTruthy();
    expect(screen.getByTestId('tasmee-detail-ayah-10')).toBeTruthy();
    // Only the ayahs with places noted.
    expect(screen.queryByTestId('tasmee-detail-ayah-11')).toBeNull();
    expect(screen.getByTestId('tasmee-detail-word-10-11').props.accessibilityLabel).toBe('كلمة مختلفة: يُوقِنُونَ');
    expect(screen.getByTestId('tasmee-detail-word-9-6').props.accessibilityLabel).toMatch(/^لم تُسمَع: /);
  });

  it('opens a marked word: what was noted, the right word, its rules with the verses of the Tuhfa', async () => {
    mockHave.add('h1');
    await renderWithApp(<MushafScreen page={2} onBack={jest.fn()} />, { settings: withTasmee({ history: [withNotes] }) });
    await openDetails(0);
    await fireEvent.press(await screen.findByTestId('tasmee-detail-word-10-11'));
    expect(await screen.findByTestId('tasmee-detail-note-different')).toBeTruthy();
    expect(screen.getByText('بدت للجهاز هذه الكلمة على غير ما في المصحف.')).toBeTruthy();
    expect(screen.getByTestId('tasmee-detail-arabic-correct')).toBeTruthy();
    expect(screen.getByText('كما في المصحف')).toBeTruthy();
    expect(screen.getByTestId('tasmee-detail-rules')).toBeTruthy();
    expect(screen.getByText('أحكام هذه الكلمة')).toBeTruthy();
    // The word's rules, each with its verse from «تحفة الأطفال» (the word sheet's own rows).
    expect(screen.getAllByTestId(/^tasmee-detail-rule-/).length).toBeGreaterThan(0);
    expect(screen.getAllByTestId(/^tasmee-detail-original-(tuhfa|jazariyya)-/).length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId('tasmee-detail-back'));
    expect(await screen.findByTestId('tasmee-detail-ayah-10')).toBeTruthy();
  });

  it('plays the recording from the place', async () => {
    mockHave.add('h1');
    await renderWithApp(<MushafScreen page={2} onBack={jest.fn()} />, { settings: withTasmee({ history: [withNotes] }) });
    await openDetails(0);
    await fireEvent.press(await screen.findByTestId('tasmee-detail-word-10-11'));
    await fireEvent.press(await screen.findByTestId('tasmee-detail-play'));
    expect(await screen.findByTestId('tasmee-player')).toBeTruthy();
    await waitFor(() => expect(mockSeek).toHaveBeenCalledWith(23.5));
  });

  it('says so when the recording is gone', async () => {
    await renderWithApp(<MushafScreen page={2} onBack={jest.fn()} />, { settings: withTasmee({ history: [withNotes] }) });
    await openDetails(0);
    await fireEvent.press(await screen.findByTestId('tasmee-detail-word-9-6'));
    expect(await screen.findByTestId('tasmee-detail-noplay')).toBeTruthy();
    expect(screen.queryByTestId('tasmee-detail-play')).toBeNull();
  });

  it('an older tasmee keeps its counts and says the places are kept from now on', async () => {
    await renderWithApp(<MushafScreen page={2} onBack={jest.fn()} />, { settings: withTasmee({ history: [withNotes, old, none] }) });
    await openDetails(1);
    expect(await screen.findByTestId('tasmee-details-old')).toBeTruthy();
    expect(screen.getByText('مختلفة ١')).toBeTruthy();
  });

  // Mohamed, 20 Dec: «فين الكلمات… هعرف منين الكلمة اللي أخطأت فيها».
  describe('«حدِّد مواضع الملاحظات»', () => {
    const kept = { ...old, id: 'o1', rec: true };

    it('listens again to the recording and then shows the places, saying where they came from', async () => {
      mockHave.add('o1');
      mockReanalyse.mockImplementation(async (_h, _w, _p, onProgress) => {
        onProgress(0.5);
        return { kind: 'done', notes: [{ k: 'different', g: 10, w: 11, t: 20_000 }] };
      });
      const { services } = await renderWithApp(<MushafScreen page={2} onBack={jest.fn()} />, { settings: withTasmee({ history: [kept] }) });
      await openDetails(0);
      expect(screen.getByText(/يستمع الجهاز مرةً أخرى إلى تسجيل هذا التسميع/)).toBeTruthy();
      await fireEvent.press(await screen.findByTestId('tasmee-reanalyse'));
      expect(await screen.findByTestId('tasmee-detail-ayah-10')).toBeTruthy();
      expect(screen.getByTestId('tasmee-details-fresh')).toBeTruthy();
      expect(screen.getByText('هذه المواضع من استماعٍ جديد إلى التسجيل، وقد تختلف قليلًا عمّا كان في التسميع نفسه.')).toBeTruthy();
      expect(screen.queryByTestId('tasmee-reanalyse')).toBeNull();
      await waitFor(() => expect(lastSaved(services).quran.tasmee.history[0].fresh).toBe(true));
      const h = lastSaved(services).quran.tasmee.history[0];
      expect(h.fresh).toBe(true);
      expect(h.notes).toEqual([{ k: 'different', g: 10, w: 11, t: 20_000 }]);
      // The counts stay as the tasmee left them.
      expect(h.counts).toEqual(old.counts);
    });

    it('shows how far it got, and stops on «إلغاء» keeping nothing', async () => {
      mockHave.add('o1');
      let finish: (() => void) | null = null;
      mockReanalyse.mockImplementation(
        (_h, _w, _p, onProgress, cancelled) =>
          new Promise((resolve) => {
            onProgress(0.4);
            finish = () => resolve(cancelled() ? { kind: 'cancelled' } : { kind: 'done', notes: [] });
          }),
      );
      const { services } = await renderWithApp(<MushafScreen page={2} onBack={jest.fn()} />, { settings: withTasmee({ history: [kept] }) });
      await openDetails(0);
      await fireEvent.press(await screen.findByTestId('tasmee-reanalyse'));
      expect(await screen.findByText('يستمع إلى التسجيل… ٤٠٪')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('tasmee-reanalyse-cancel'));
      await waitFor(() => expect(finish).not.toBeNull());
      finish!();
      expect(await screen.findByTestId('tasmee-reanalyse')).toBeTruthy();
      expect(services.saveSettings.mock.calls.every((c) => !(c[0] as Settings).quran.tasmee.history[0]?.notes)).toBe(true);
    });

    it('says so when the recording could not be listened to', async () => {
      mockHave.add('o1');
      mockReanalyse.mockResolvedValue({ kind: 'failed' });
      await renderWithApp(<MushafScreen page={2} onBack={jest.fn()} />, { settings: withTasmee({ history: [kept] }) });
      await openDetails(0);
      await fireEvent.press(await screen.findByTestId('tasmee-reanalyse'));
      expect(await screen.findByText('تعذّر الاستماع إلى التسجيل.')).toBeTruthy();
    });

    it('without the recording, says the places cannot be found', async () => {
      await renderWithApp(<MushafScreen page={2} onBack={jest.fn()} />, { settings: withTasmee({ history: [kept, old] }) });
      await openDetails(0);
      expect(await screen.findByTestId('tasmee-reanalyse-norec')).toBeTruthy();
      expect(screen.getByText('لا تسجيل لهذا التسميع، فلا يمكن تحديد مواضع ملاحظاته.')).toBeTruthy();
      expect(screen.queryByTestId('tasmee-reanalyse')).toBeNull();
    });
  });

  it('a tasmee with nothing noted says so', async () => {
    await renderWithApp(<MushafScreen page={2} onBack={jest.fn()} />, { settings: withTasmee({ history: [withNotes, old, none] }) });
    await openDetails(2);
    expect(await screen.findByTestId('tasmee-details-none')).toBeTruthy();
  });
});
