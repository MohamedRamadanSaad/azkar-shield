/** «استمع» beside the dhikr's name (Mohamed, 28 Dec, design أ). */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { AZKAR } from '../../src/data/azkar';
import { AZKAR_VOICE, VOICE_BYTES, voiceOf, voiceTimes } from '../../src/data/azkarVoice';
import { AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import { at, renderWithApp } from '../helpers';


// What is on the phone (null: everything), and the download the test answers.
let mockHere: Set<string> | null = null;
const mockBrings: { names: readonly string[]; tell: (x: number) => void; done: () => void; fail: () => void }[] = [];
jest.mock('../../src/services/azkarVoiceFiles', () => {
  const real = jest.requireActual('../../src/services/azkarVoiceFiles');
  const voiceHere = (n: string) => (!mockHere || mockHere.has(n) ? `file:///${n}.mp3` : null);
  const voicesToCome = (names: string[]) => [...new Set(names)].filter((n) => !voiceHere(n));
  return {
    ...real,
    voiceHere,
    voicesToCome,
    bringVoices: (names: string[], tell: (x: number) => void) =>
      new Promise<void>((ok, no) => mockBrings.push({ names, tell, done: () => (names.forEach((n) => mockHere?.add(n)), ok()), fail: () => no(new Error('offline')) })),
  };
});

type Status = { playing?: boolean; currentTime?: number; duration?: number; didJustFinish?: boolean };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const audio = require('expo-audio') as { createAudioPlayer: unknown };
const players: { say: (s: Status) => void; play: jest.Mock; pause: jest.Mock; remove: jest.Mock }[] = [];
beforeEach(() => {
  players.length = 0;
  mockHere = null;
  mockBrings.length = 0;
  jest.spyOn(audio as never, 'createAudioPlayer').mockImplementation((() => {
    let cb: (s: Status) => void = () => undefined;
    const p = { play: jest.fn(), pause: jest.fn(), remove: jest.fn(), addListener: (_: string, f: typeof cb) => ((cb = f), { remove: jest.fn() }), say: (s: Status) => cb(s) };
    players.push(p);
    return p;
  }) as never);
});
afterEach(() => jest.restoreAllMocks());

const press = (id: string) => act(async () => void fireEvent.press(screen.getByTestId(id)));
const left = () => Number(screen.getByTestId('zikr-listen-ring').props.strokeDashoffset);
const morning = AZKAR.findIndex((z) => z.id === 'z08');

describe('the dhikr read aloud', () => {
  it('has a recording of every dhikr, and of the evening\'s own words where they differ', () => {
    for (const z of AZKAR) {
      const m = voiceOf(z, 'm')!;
      expect(VOICE_BYTES[m]).toBeGreaterThan(20_000);
      expect(AZKAR_VOICE[z.id].e !== undefined).toBe(z.text.e !== undefined);
      expect(VOICE_BYTES[voiceOf(z, 'e')!]).toBeGreaterThan(20_000);
      if (!z.text.e) expect(voiceOf(z, 'e')).toBe(voiceOf(z, 'm'));
    }
  });

  it('says the basmala of the three suras once, before the first time only (Mohamed, 30 Dec)', () => {
    for (const id of ['z04', 'z05', 'z06']) {
      const z = AZKAR.find((x) => x.id === id)!;
      expect(z.text.m).toContain('بِسْمِ');
      for (const kind of ['m', 'e'] as const) expect(voiceTimes(z, kind, 3)).toEqual([id, `${id}r`, `${id}r`]);
      expect(voiceTimes(z, 'm', 1)).toEqual([id]);
      expect(VOICE_BYTES[`${id}r`]).toBeLessThan(VOICE_BYTES[id]);
    }
    expect(voiceTimes(AZKAR.find((x) => x.id === 'z15')!, 'm', 3)).toEqual(['z15', 'z15', 'z15']);
    expect(Object.values(AZKAR_VOICE).filter((v) => v.again)).toHaveLength(3);
  });

  it('plays, fills its ring, pauses and goes on from its place, and is ready again at the end', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" initialAt={morning} />, { now: at(7) });
    expect(screen.getByLabelText('استمع إلى الذكر')).toBeTruthy();
    const empty = left();
    await press('zikr-listen');
    expect(players[0].play).toHaveBeenCalledTimes(1);
    await act(async () => players[0].say({ playing: true, currentTime: 5, duration: 10 }));
    expect(screen.getByLabelText('إيقاف الاستماع')).toBeTruthy();
    expect(left()).toBeCloseTo(empty / 2);
    await press('zikr-listen');
    expect(players[0].pause).toHaveBeenCalledTimes(1);
    await act(async () => players[0].say({ playing: false, currentTime: 5, duration: 10 }));
    await press('zikr-listen');
    expect(players).toHaveLength(1);
    expect(players[0].play).toHaveBeenCalledTimes(2);
    await act(async () => players[0].say({ didJustFinish: true }));
    expect(players[0].remove).toHaveBeenCalled();
    expect(left()).toBeCloseTo(empty);
    await press('zikr-listen');
    expect(players).toHaveLength(2);
  });

  it('stops with its card: the next dhikr is silent until asked', async () => {
    await renderWithApp(<AzkarScreen initialKind="m" initialAt={morning} />, { now: at(7) });
    await press('zikr-listen');
    await act(async () => players[0].say({ playing: true, currentTime: 5, duration: 10 }));
    await press('next');
    expect(players[0].remove).toHaveBeenCalled();
    expect(screen.getByLabelText('استمع إلى الذكر')).toBeTruthy();
    expect(players).toHaveLength(1);
  });

  it('listening counts nothing', async () => {
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" initialAt={morning} />, { now: at(7) });
    const saved = services.saveProgress.mock.calls.length;
    await press('zikr-listen');
    await act(async () => players[0].say({ didJustFinish: true }));
    expect(services.saveProgress.mock.calls.length).toBe(saved);
  });

  describe('«استماع متواصل»', () => {
    type Queue = { sources: number[]; say: (x: Status & { currentIndex: number }) => void; play: jest.Mock; skipTo: jest.Mock; destroy: jest.Mock; setActiveForLockScreen: jest.Mock; updateLockScreenMetadata: jest.Mock; clearLockScreenControls: jest.Mock };
    const queues: Queue[] = [];
    beforeEach(() => {
      queues.length = 0;
      jest.spyOn(audio as never, 'createAudioPlaylist').mockImplementation(((o: { sources: number[] }) => {
        let cb: (x: never) => void = () => undefined;
        const p = { sources: o.sources, play: jest.fn(), pause: jest.fn(), skipTo: jest.fn(), destroy: jest.fn(), setActiveForLockScreen: jest.fn(), updateLockScreenMetadata: jest.fn(), clearLockScreenControls: jest.fn(), addListener: (_: string, f: typeof cb) => ((cb = f), { remove: jest.fn() }), say: (x: never) => cb(x) };
        queues.push(p as never);
        return p;
      }) as never);
    });
    const say = (currentIndex: number, x: Status = { playing: true, currentTime: 1, duration: 10 }) => act(async () => queues[0].say({ currentIndex, ...x }));
    const title = () => screen.getByTestId('zikr-title').props.children as string;
    // Without the azkar hidden by default, as a new phone has them.
    const list = AZKAR.filter((z) => z.id !== 'z00');
    const from = list.findIndex((z) => z.id === 'z19');

    it('each dhikr once: from the card on view to the end, the card moving with the voice', async () => {
      await renderWithApp(<AzkarScreen initialKind="m" initialAt={AZKAR.findIndex((z) => z.id === 'z19')} />, { now: at(7) });
      await press('zikr-listen-all');
      expect(screen.getByText('كل ذكر بعدد مراته')).toBeTruthy();
      await press('listen-all-once');
      expect(screen.queryByTestId('listen-all-sheet')).toBeNull();
      expect(queues[0].sources).toHaveLength(list.length - from);
      expect(queues[0].setActiveForLockScreen).toHaveBeenCalledWith(true, { title: 'بسم الله', artist: 'أذكار الصباح' }, expect.anything());
      await say(0);
      expect(title()).toBe('بسم الله');
      await say(1);
      expect(title()).toBe('الرضا');
      expect(queues[0].updateLockScreenMetadata).toHaveBeenLastCalledWith({ title: 'الرضا', artist: 'أذكار الصباح' });
      await say(list.length - from - 1, { didJustFinish: true });
      expect(queues[0].destroy).toHaveBeenCalled();
      expect(screen.getByLabelText('استماع متواصل')).toBeTruthy();
    });

    it('each as many times as it is said, telling which time this is', async () => {
      await renderWithApp(<AzkarScreen initialKind="m" initialAt={AZKAR.findIndex((z) => z.id === 'z19')} />, { now: at(7) });
      await press('zikr-listen-all');
      await press('listen-all-times');
      expect(queues[0].sources).toHaveLength(list.slice(from).reduce((n, z) => n + z.repeat, 0));
      await say(1);
      expect(title()).toBe('بسم الله');
      expect(screen.getByText('المرة ٢ من ٣')).toBeTruthy();
      await say(3);
      expect(title()).toBe('الرضا');
      expect(screen.getByText('المرة ١ من ٣')).toBeTruthy();
    });

    it('follows a card moved by hand, and its button stops it', async () => {
      await renderWithApp(<AzkarScreen initialKind="m" initialAt={AZKAR.findIndex((z) => z.id === 'z19')} />, { now: at(7) });
      await press('zikr-listen-all');
      await press('listen-all-times');
      await say(0);
      await press('next');
      expect(queues[0].skipTo).toHaveBeenCalledWith(3);
      await say(0); // a late word from the old place moves nothing back
      expect(title()).toBe('الرضا');
      await press('zikr-listen-all');
      expect(queues[0].clearLockScreenControls).toHaveBeenCalled();
      expect(queues[0].destroy).toHaveBeenCalled();
    });

    it('stops when the page is left or the evening opens, and says nothing twice at once', async () => {
      const { unmount } = await renderWithApp(<AzkarScreen initialKind="m" initialAt={morning} />, { now: at(7) });
      await press('zikr-listen-all');
      await press('listen-all-once');
      await say(0);
      await press('zikr-listen'); // the round button pauses what is read; it starts no second voice
      expect(players).toHaveLength(0);
      await act(async () => unmount());
      expect(queues[0].destroy).toHaveBeenCalled();
    });
  });

  describe('the first time, from the internet (Mohamed, 30 Dec)', () => {
    it('shows a download mark; pressed, it shows how much came, then reads by itself, and is kept', async () => {
      mockHere = new Set();
      await renderWithApp(<AzkarScreen initialKind="m" initialAt={morning} />, { now: at(7) });
      expect(screen.getByLabelText('استمع إلى الذكر، ويُحمَّل صوته أول مرة')).toBeTruthy();
      await press('zikr-listen');
      expect(mockBrings[0].names).toEqual(['z08']);
      expect(screen.getByTestId('zikr-getting')).toBeTruthy();
      await act(async () => mockBrings[0].tell(0.4));
      expect(screen.getByTestId('zikr-got').props.children).toBe('٤٠٪');
      expect(players).toHaveLength(0);
      await act(async () => mockBrings[0].done());
      expect(players[0].play).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId('zikr-getting')).toBeNull();
      await act(async () => players[0].say({ didJustFinish: true }));
      expect(screen.getByLabelText('استمع إلى الذكر')).toBeTruthy();
      await press('zikr-listen');
      expect(mockBrings).toHaveLength(1);
    });

    it('says when it could not come, and begins nothing when it was cancelled or the card was left', async () => {
      mockHere = new Set();
      await renderWithApp(<AzkarScreen initialKind="m" initialAt={morning} />, { now: at(7) });
      await press('zikr-listen');
      await act(async () => mockBrings[0].fail());
      expect(screen.getByText('تعذّر تحميل الصوت. تأكد من الإنترنت ثم حاول مرة أخرى.')).toBeTruthy();
      expect(screen.queryByTestId('zikr-getting')).toBeNull();
      await press('zikr-listen');
      await press('zikr-listen'); // pressed again: cancelled
      expect(screen.queryByTestId('zikr-getting')).toBeNull();
      await act(async () => mockBrings[1].done());
      expect(players).toHaveLength(0);
      mockHere = new Set();
      await press('next');
      await press('zikr-listen');
      await press('next');
      await act(async () => mockBrings[2].done());
      expect(players).toHaveLength(0);
    });

    it('the whole list comes before it is read, and its sheet says how much it is', async () => {
      mockHere = new Set(['z19']);
      await renderWithApp(<AzkarScreen initialKind="m" initialAt={AZKAR.findIndex((z) => z.id === 'z19')} />, { now: at(7) });
      expect(screen.getByTestId('listen-all-to-come')).toBeTruthy();
      await press('zikr-listen-all');
      expect(screen.getByTestId('listen-all-size')).toBeTruthy();
      const list = jest.spyOn(audio as never, 'createAudioPlaylist');
      await press('listen-all-once');
      expect(screen.getByTestId('zikr-getting')).toBeTruthy();
      expect(list).not.toHaveBeenCalled();
      await act(async () => mockBrings[0].done());
      expect(list).toHaveBeenCalledTimes(1);
      expect((list.mock.calls as unknown as [{ sources: string[] }][])[0][0].sources[0]).toBe('file:///z19.mp3');
    });
  });

  it('is on an evening card too, with the evening\'s own words', async () => {
    await renderWithApp(<AzkarScreen initialKind="e" initialAt={morning} />, { now: at(17, 30) });
    expect(AZKAR_VOICE.z08.e).toBeDefined();
    expect(screen.getByTestId('zikr-listen')).toBeTruthy();
  });
});
