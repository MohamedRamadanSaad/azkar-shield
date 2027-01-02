import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { FlatList, Share, Text } from 'react-native';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALERT_SOUNDS } from '../../src/data/alertSounds';
import { alarmItems, planNotifications } from '../../src/domain/notificationPlan';
import { DEFAULT_PRE_ALARM, DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { CHANNELS, channelFor, soundFor } from '../../src/services/notifications';
import { cleanShelf, clipWords, groupColor, offered, shownClips, type Clip, type ClipGroup, type KeptClip } from '../../src/domain/clips';
import { clipFile, dropClip, newClips, savedClips } from '../../src/services/clips';
import type { ClipsAt } from '../../src/domain/audioLib';
import { clipMarks } from '../../src/services/clipMarks';
import { clipPlaces } from '../../src/services/clipPlaces';
import { stopClip } from '../../src/services/clipPlayer';
import { clipVoice } from '../../src/services/oneVoice';
import { takeBackStep } from '../../src/ui/backSteps';
import { ClipsScreen } from '../../src/ui/screens/ClipsScreen';
import { PreAlarmSheet } from '../../src/ui/components/PreAlarmSheet';
import { renderWithApp } from '../helpers';

// دار الإسلام's index, as the site gives it.
const mockIndex: Record<string, unknown> = {};
jest.mock('../../src/services/audioLib', () => ({
  audioIndex: async (path: string, clean: (v: unknown) => unknown) => {
    const v = clean(mockIndex[path]);
    if (!v) throw new Error('index');
    return v;
  },
}));
jest.mock('../../src/services/clips', () => ({ savedClips: jest.fn(), newClips: jest.fn(), clipFile: jest.fn(), dropClip: jest.fn(), clipUrl: (c: { id: string; url?: string }) => c.url ?? `https://site/${c.id}` }));
// The phone's player: what it was given, and a way to say what it does.
const mockList = { play: jest.fn(), pause: jest.fn(), seekTo: jest.fn(async () => undefined), destroy: jest.fn(), clearLockScreenControls: jest.fn(), setActiveForLockScreen: jest.fn(), updateLockScreenMetadata: jest.fn() };
const mockAudio: { sources: { uri: string }[]; say: (st: object) => void; mode: object } = { sources: [], say: () => undefined, mode: {} };
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(),
  setAudioModeAsync: async (m: object) => void (mockAudio.mode = m),
  createAudioPlaylist: (o: { sources: { uri: string }[] }) => {
    mockAudio.sources = o.sources;
    return { ...mockList, addListener: (_: string, fn: (st: object) => void) => ((mockAudio.say = fn), { remove: jest.fn() }) };
  },
}));
const own = { id: 'jamanahum', name: 'فكيف إذا جمعناهم', about: 'تلاوة من سورة آل عمران، الآيتان ٢٥ و٢٦', secs: 68, type: 'audio/mpeg' };
const eid = { id: 'eid1', name: 'تكبيرات العيد', about: 'تكبير جماعي', secs: 42, type: 'audio/mpeg' };
const kept: KeptClip = { ...eid, uri: 'file:///clips/eid1.mp3' };
const INDEX = {
  ar: [{ id: 'q', n: 1, tags: [{ id: 'murattal', n: 1 }] }, { id: 'f', n: 2, tags: [{ id: '5366', n: 1, t: 'العبادات' }] }],
  'ar/q': [{ id: 7, t: 'المصحف المرتل', a: 'القارئ', g: ['murattal'], n: 3, s: 0 }],
  'ar/p/7': { d: 'تلاوة كاملة', p: [['سورة الفاتحة', 30, 'ar/1.mp3'], ['سورة البقرة', 7200, 'ar/2.mp3'], ['سورة آل عمران', 0, 'ar/3.mp3']] },
  'ar/f': [{ id: 5, t: 'شروط الصلاة', a: 'الشيخ', g: ['5366'], s: 600, u: 'ar/s.mp3' }, { id: 6, t: 'أسئلة', a: '', g: [], s: 60, u: 'ar/q.mp3' }],
};
const saved = jest.mocked(savedClips);
const fresh = jest.mocked(newClips);
const shelf = (clips: Clip[], groups: ClipGroup[] = []) => ({ clips, groups, hearts: { ih5: 7 } });
const mockShow = jest.fn();
/** The page with its places, as the shell gives it them. */
function Page({ first, show }: { first?: ClipsAt; show?: number }) {
  const [at, setAt] = useState<ClipsAt | undefined>(first);
  const [menu, setMenu] = useState(false);
  return (
    <>
      <Text testID="open-menu" onPress={() => setMenu(true)}>{at?.item ? 'item' : 'list'}</Text>
      <ClipsScreen show={show} at={at} menu={menu} onMenuClose={() => setMenu(false)} onTag={setAt} onItem={setAt} onShow={mockShow} />
    </>
  );
}
const file = jest.mocked(clipFile);
beforeEach(() => {
  Object.assign(mockIndex, INDEX);
  clipMarks.reset();
  saved.mockReset().mockResolvedValue(null);
  fresh.mockReset().mockResolvedValue(shelf([eid, own]));
  file.mockReset().mockResolvedValue(kept.uri);
});

afterEach(() => act(async () => stopClip()));

const NOW = new Date(2026, 11, 25, 1, 0);
const withFajr: Settings = { ...DEFAULT_SETTINGS, preAlarms: { ...DEFAULT_SETTINGS.preAlarms, fajr: { ...DEFAULT_PRE_ALARM, on: true, sound: 'suggested', suggested: 'jamanahum' } } };

describe('«مختارات صوتية» (Mohamed, 25 and 28 Dec)', () => {
  it('every clip that comes with the app is a file the build bundles', () => {
    const app = JSON.parse(readFileSync(join(__dirname, '../../app.json'), 'utf8'));
    const [, plugin] = app.expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-notifications');
    for (const a of ALERT_SOUNDS) {
      expect(plugin.sounds).toContain(`./assets/sounds/${a.raw}.mp3`);
      expect(existsSync(join(__dirname, `../../assets/sounds/${a.raw}.mp3`))).toBe(true);
    }
  });

  it('before a prayer it plays whole, whatever the alarm’s length was: an ayah is not cut by a timer', () => {
    const item = alarmItems(planNotifications(NOW, withFajr, 1), withFajr).find((i) => i.id.endsWith(':fajr:pre'));
    expect(item).toMatchObject({ kind: 'raw', source: 'alert_jamanahum', seconds: 0 });
    expect(item?.open).toBeUndefined();
  });

  it('on an azkar reminder the app plays it, and the notification itself stays quiet', () => {
    const s: Settings = { ...DEFAULT_SETTINGS, reminders: { ...DEFAULT_SETTINGS.reminders, m: { ...DEFAULT_SETTINGS.reminders.m, on: true, sound: 'jamanahum' } } };
    const plan = planNotifications(NOW, s, 1);
    const morning = plan.find((p) => p.kind === 'azkar-m')!;
    const evening = plan.find((p) => p.kind === 'azkar-e')!;
    expect(alarmItems(plan, s).filter((i) => i.open === 'azkar')).toEqual([expect.objectContaining({ id: morning.id, at: morning.at.getTime(), source: 'alert_jamanahum', seconds: 0 })]);
    expect([channelFor(morning, s), soundFor(morning, s, 'android'), soundFor(morning, s, 'ios')]).toEqual([CHANNELS.azkarQuiet, false, 'default']);
    expect([channelFor(evening, s), soundFor(evening, s, 'android')]).toEqual([CHANNELS.azkarStill, 'default']);
  });

  it('is kept in the settings, and an unknown one falls back to the takbir', () => {
    const merged = mergeSettings({ ...withFajr, reminders: { ...withFajr.reminders, e: { ...withFajr.reminders.e, sound: 'jamanahum' } } });
    expect(merged.preAlarms.fajr).toMatchObject({ on: true, sound: 'suggested', suggested: 'jamanahum' });
    expect(merged.reminders.e.sound).toBe('jamanahum');
    const gone = mergeSettings({ ...withFajr, preAlarms: { ...withFajr.preAlarms, fajr: { ...withFajr.preAlarms.fajr, suggested: 'other' as never } } });
    expect(gone.preAlarms.fajr.sound).toBe('takbir');
  });

  it('a clip from the site plays from the phone, with the takbir behind it if its file is gone', () => {
    const s = mergeSettings({ ...withFajr, clips: [kept], preAlarms: { ...withFajr.preAlarms, fajr: { ...withFajr.preAlarms.fajr, suggested: 'eid1' } }, reminders: { ...withFajr.reminders, m: { ...withFajr.reminders.m, on: true, sound: 'eid1' } } });
    expect([s.preAlarms.fajr.suggested, s.reminders.m.sound]).toEqual(['eid1', 'eid1']);
    const plan = planNotifications(NOW, s, 1);
    const items = alarmItems(plan, s);
    const of = (end: string) => items.find((i) => i.id.endsWith(end));
    expect(of(':fajr:pre')).toMatchObject({ kind: 'uri', source: kept.uri, seconds: 0, fallback: expect.stringMatching(/_short$/) });
    expect(items.find((i) => i.open === 'azkar')).toMatchObject({ kind: 'uri', source: kept.uri });
    expect(channelFor(plan.find((p) => p.kind === 'azkar-m')!, s)).toBe(CHANNELS.azkarQuiet);
    // Not on this phone any more: the alarm is not lost.
    expect(mergeSettings({ ...s, clips: [{ ...kept, uri: 'http://x' }] }).preAlarms.fajr).toMatchObject({ on: true, sound: 'takbir' });
  });

  it('offers the list as it came, and one taken off it only while an alarm uses it', () => {
    expect(offered(null, DEFAULT_SETTINGS).map((c) => c.id)).toEqual(['jamanahum']);
    expect(offered([eid], DEFAULT_SETTINGS).map((c) => c.id)).toEqual(['eid1']);
    expect(offered([eid], withFajr).map((c) => c.id)).toEqual(['eid1', 'jamanahum']);
    expect(offered([], { ...DEFAULT_SETTINGS, clips: [kept] })).toEqual([]);
    expect(clipWords(own, 'en').name).toBe('Recitation from Al Imran');
    expect(clipWords({ ...own, name: 'جمعناهم' }, 'en').name).toBe('جمعناهم');
  });

  it('asks for the list when the page opens and when the button is pressed', async () => {
    await renderWithApp(<Page />);
    expect(await screen.findByText('تكبيرات العيد')).toBeTruthy();
    expect(fresh).toHaveBeenCalledTimes(1);
    fresh.mockRejectedValue(new Error('offline'));
    await fireEvent.press(screen.getByTestId('clips-refresh'));
    await waitFor(() => expect(screen.getByTestId('clips-status')).toHaveTextContent(/تعذّر تحميل الجديد/));
    expect(screen.getByText('تكبيرات العيد')).toBeTruthy();
    expect(file).not.toHaveBeenCalled();
  });

  const press = async (id: string) => act(async () => void fireEvent.press(await screen.findByTestId(id)));
  const text = (id: string) => screen.getByTestId(id).props.children as string;

  it('is put on an alarm at a time he sets; another alarm there is replaced only once he says yes', async () => {
    const asr = { ...DEFAULT_PRE_ALARM, on: true, minutes: 15, sound: 'adhan' as const };
    const { services } = await renderWithApp(<Page />, { settings: { ...DEFAULT_SETTINGS, preAlarms: { ...DEFAULT_SETTINGS.preAlarms, asr } } });
    const last = () => services.saveSettings.mock.lastCall![0] as Settings;
    await press('clip-use-eid1');
    // Each alarm says what it is now.
    expect(text('clip-now-asr')).toMatch(/^منبّه قبلها بـ١٥ دقيقة، .+، الأذان$/);
    expect(text('clip-now-dhuhr')).toBe('لا منبّه الآن');
    await press('clip-to-asr');
    expect(text('clip-rings')).toMatch(/^العصر .+، فيرن المنبّه .+$/);
    await press('pre-alarm-minutes-10');
    await press('clip-ok');
    expect(screen.getByText('هل تستبدل المنبّه الحالي؟')).toBeTruthy();
    expect(text('clip-old')).toMatch(/١٥ دقيقة، .+، الأذان$/);
    expect(text('clip-new')).toMatch(/١٠ دقائق، .+، تكبيرات العيد$/);
    // «لا»: as it was.
    await press('clip-keep');
    expect(file).not.toHaveBeenCalled();
    expect(text('clip-now-asr')).toMatch(/الأذان$/);
    await press('clip-to-asr');
    await press('pre-alarm-minutes-10');
    await press('clip-ok');
    await press('clip-replace');
    await waitFor(() => expect(last().preAlarms.asr).toMatchObject({ on: true, minutes: 10, sound: 'suggested', suggested: 'eid1' }));
    expect(last().clips).toEqual([kept]);
    expect(text('clip-now-asr')).toMatch(/١٠ دقائق، .+، تكبيرات العيد$/);
    expect(text('clip-uses-eid1')).toMatch(/^يعمل الآن: قبل العصر /);
    // Its own time changes with no question, and it can be stopped.
    await press('clip-to-asr');
    await press('pre-alarm-minutes-15');
    await press('clip-ok');
    await waitFor(() => expect(last().preAlarms.asr.minutes).toBe(15));
    await press('clip-to-asr');
    await press('clip-remove');
    await waitFor(() => expect(last().preAlarms.asr.on).toBe(false));
  });

  it('where there was no alarm it asks nothing, and the azkar keep their own reminder when it is taken off', async () => {
    const { services } = await renderWithApp(<Page />);
    const last = () => services.saveSettings.mock.lastCall![0] as Settings;
    await press('clip-use-eid1');
    await press('clip-to-dhuhr');
    await press('clip-ok');
    await waitFor(() => expect(last().preAlarms.dhuhr).toMatchObject({ on: true, suggested: 'eid1' }));
    const was = last().reminders.m;
    await press('clip-to-azkar-m');
    await press('clip-minutes-up');
    await press('clip-ok');
    expect(text('clip-old')).toMatch(/صوت إشعارات الجوال$/);
    await press('clip-replace');
    await waitFor(() => expect(last().reminders.m).toEqual({ on: true, anchor: was.anchor, minutes: was.minutes + 5, sound: 'eid1' }));
    await press('clip-to-azkar-m');
    await press('clip-remove');
    await waitFor(() => expect(last().reminders.m).toEqual({ on: true, anchor: was.anchor, minutes: was.minutes + 5 }));
  });

  it('back undoes a step before it closes the sheet', async () => {
    await renderWithApp(<Page />, { settings: { ...DEFAULT_SETTINGS, preAlarms: { ...DEFAULT_SETTINGS.preAlarms, asr: { ...DEFAULT_PRE_ALARM, on: true } } } });
    await press('clip-use-eid1');
    await press('clip-to-asr');
    await press('clip-ok');
    const back = async () => act(async () => void takeBackStep());
    await back();
    expect(screen.getByTestId('clip-ok')).toBeTruthy();
    await back();
    expect(screen.getByTestId('clip-to-asr')).toBeTruthy();
    await back();
    expect(screen.queryByTestId('clip-sheet')).toBeNull();
  });

  it('changes no alarm when the clip cannot come', async () => {
    file.mockRejectedValue(new Error('offline'));
    const { services } = await renderWithApp(<Page />);
    await press('clip-use-eid1');
    await press('clip-to-fajr');
    services.saveSettings.mockClear();
    await press('clip-ok');
    expect(screen.getAllByText(/تعذّر تحميل المقطع/).length).toBeGreaterThan(0);
    expect(services.saveSettings).not.toHaveBeenCalled();
  });

  const say = async (st: object) => act(async () => mockAudio.say({ currentIndex: 0, currentTime: 0, duration: 42, isLoaded: true, isBuffering: false, playing: true, didJustFinish: false, ...st }));
  const track = (id: string) => screen.getByTestId(id).props.accessibilityLabel as string;

  it('is heard at once from the site, goes on with the phone locked, and the next follows it', async () => {
    await renderWithApp(<Page />, { settings: { ...DEFAULT_SETTINGS, clips: [] } });
    await press('clip-play-eid1');
    expect(mockAudio.sources).toEqual([{ uri: 'https://site/eid1', name: 'keep' }, { uri: 'alert_jamanahum' }]);
    expect(file).not.toHaveBeenCalled();
    expect(mockAudio.mode).toMatchObject({ shouldPlayInBackground: true, interruptionMode: 'doNotMix' });
    expect(mockList.setActiveForLockScreen).toHaveBeenCalledWith(true, { title: 'درع المسلم', artist: 'تكبيرات العيد', albumTitle: 'تكبير جماعي', link: 'muslimshield://clips' }, expect.objectContaining({ showNextTrack: true }));
    await say({ currentTime: 10 });
    expect(track('clip-play-eid1')).toBe('إيقاف تكبيرات العيد مؤقتًا');
    expect(text('clip-time-eid1')).toBe('٠:١٠ من ٠:٤٢');
    expect(text('clip-time-jamanahum')).toBe('١:٠٨');
    mockList.pause.mockClear();
    await press('clip-play-eid1');
    expect(mockList.pause).toHaveBeenCalledTimes(1);
    await say({ playing: false, currentTime: 10 });
    expect(track('clip-play-eid1')).toBe('تشغيل تكبيرات العيد');
    await say({ currentIndex: 1, duration: 68 });
    expect(mockList.updateLockScreenMetadata).toHaveBeenLastCalledWith({ title: 'درع المسلم', artist: own.name, albumTitle: own.about, link: 'muslimshield://clips' });
    expect(track('clip-play-jamanahum')).toBe(`إيقاف ${own.name} مؤقتًا`);
    await say({ currentIndex: 1, duration: 68, playing: false, didJustFinish: true });
    expect(track('clip-play-jamanahum')).toBe(`تشغيل ${own.name}`);
    expect(mockList.destroy).toHaveBeenCalled();
  });

  it('what is heard is pinned at the foot of the page: stopped, played, found and ended from there (Mohamed, 2 Jan 2027)', async () => {
    await renderWithApp(<Page />);
    await screen.findByTestId('clip-eid1');
    expect(screen.queryByTestId('clip-bar')).toBeNull();
    await fireEvent.press(screen.getByTestId('clip-play-eid1'));
    const say = (st: object) => act(async () => mockAudio.say({ currentIndex: 0, isLoaded: true, isBuffering: false, playing: true, currentTime: 12, duration: 42, ...st }));
    await say({});
    expect(screen.getByTestId('clip-bar-name')).toHaveTextContent('تكبيرات العيد٠:١٢ من ٠:٤٢');
    // Another library: his clip is not in the list, and its bar is.
    await fireEvent.changeText(screen.getByTestId('clips-search'), 'لا شيء بهذا الاسم');
    expect(screen.queryByTestId('clip-eid1')).toBeNull();
    mockList.pause.mockClear();
    await fireEvent.press(screen.getByTestId('clip-bar-play'));
    expect(mockList.pause).toHaveBeenCalledTimes(1);
    await say({ playing: false });
    expect(screen.getByTestId('clip-bar-play').props.accessibilityLabel).toBe('تشغيل تكبيرات العيد');
    mockList.play.mockClear();
    await fireEvent.press(screen.getByTestId('clip-bar-play'));
    expect(mockList.play).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('clip-bar-name'));
    expect(mockShow).toHaveBeenLastCalledWith({ lib: 'q' });
    await fireEvent.press(screen.getByTestId('clip-bar-close'));
    expect(screen.queryByTestId('clip-bar')).toBeNull();
  });

  it('is sent to others with its page at سبيل المؤمنين and the app’s (Mohamed, 2 Jan 2027)', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
    const sent = () => (share.mock.calls.at(-1)![0] as { message: string }).message;
    const page = await renderWithApp(<Page />);
    await fireEvent.press(await screen.findByTestId('clip-share-eid1'));
    expect(sent()).toBe('تكبيرات العيد\nتكبير جماعي\n\nاستمع إليه في موقع سبيل المؤمنين:\nhttps://sabil-elmomneen.org/audio?sound=eid1&lib=q\n\nوحمّل تطبيق «درع المسلم» مجانًا بلا إعلانات:\nhttps://play.google.com/store/apps/details?id=com.mramadan.muslimshield');
    // An item of many parts, and one part of it.
    await fireEvent.press(await screen.findByTestId('clip-share-ih7'));
    expect(sent()).toContain('/audio?lib=q&item=7&in=ar\n');
    await page.unmount();
    await renderWithApp(<Page first={{ lib: 'q', item: 7 }} />);
    await fireEvent.press(await screen.findByTestId('clip-share-ih7x2'));
    expect(sent()).toContain('سورة البقرة\nالمصحف المرتل\n');
    expect(sent()).toContain('/audio?sound=ih7x2&lib=q&item=7&in=ar\n');
    share.mockRestore();
  });

  it('a touch on the wave goes to that moment, or starts the clip from it', async () => {
    await renderWithApp(<Page />);
    const wave = async (id: string, x: number) => {
      const w = await screen.findByTestId(`clip-wave-${id}`);
      await act(async () => void fireEvent(w, 'layout', { nativeEvent: { layout: { width: 200 } } }));
      await act(async () => void fireEvent(w, 'responderRelease', { nativeEvent: { locationX: x } }));
    };
    mockList.seekTo.mockClear();
    await wave('eid1', 100);
    expect(mockList.seekTo).toHaveBeenLastCalledWith(21);
    // Until it has come there, the wave stays where he touched.
    await say({ currentTime: 0, isBuffering: true, playing: false });
    expect(text('clip-time-eid1')).toBe('٠:٢١ من ٠:٤٢');
    await say({ currentTime: 21 });
    await wave('eid1', 50);
    expect(mockList.seekTo).toHaveBeenLastCalledWith(10.5);
    expect(text('clip-time-eid1')).toBe('٠:١٠ من ٠:٤٢');
  });

  it('says when it cannot play and tries again; it goes on when the page is left, and gives way to another voice (2 Jan)', async () => {
    const page = await renderWithApp(<Page />);
    await press('clip-play-eid1');
    await say({ error: 'x', playing: false });
    expect(screen.getByTestId('clip-failed-eid1')).toHaveTextContent(/^تعذّر تشغيل المقطع/);
    mockAudio.sources = [];
    await press('clip-play-eid1');
    expect(mockAudio.sources).toHaveLength(2);
    expect(screen.queryByTestId('clip-failed-eid1')).toBeNull();
    mockList.destroy.mockClear();
    await page.unmount();
    expect(mockList.destroy).not.toHaveBeenCalled();
    await act(async () => clipVoice.hush());
    expect(mockList.destroy).toHaveBeenCalledTimes(1);
    expect(mockAudio.mode).toMatchObject({ shouldPlayInBackground: false });
  });

  it('opens on what is heard (2 Jan)', async () => {
    const go = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => undefined);
    const page = await renderWithApp(<Page />);
    await press('clip-play-jamanahum');
    await say({ duration: 68 });
    await page.unmount();
    go.mockClear();
    await renderWithApp(<Page show={7} />);
    await waitFor(() => expect(go).toHaveBeenCalled());
    expect(go).toHaveBeenLastCalledWith({ index: 1, animated: false });
    expect(track('clip-play-jamanahum')).toBe(`إيقاف ${own.name} مؤقتًا`);
    go.mockRestore();
  });

  it('puts a heart on a clip and takes it back, as the site counts them (2 Jan)', async () => {
    const answers = [{ likes: 9 }, { likes: 8 }];
    const ask = jest.spyOn(globalThis, 'fetch').mockImplementation(async () => ({ ok: true, json: async () => answers.shift() }) as unknown as Response);
    await renderWithApp(<Page />);
    expect(await screen.findByTestId('clip-likes-eid1')).toHaveTextContent('٠');
    await press('clip-like-eid1');
    expect(screen.getByTestId('clip-likes-eid1')).toHaveTextContent('٩');
    expect(screen.getByTestId('clip-like-eid1').props.accessibilityState).toMatchObject({ selected: true });
    const [url, init] = ask.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/v1\/clips\/eid1\/like$/);
    expect(JSON.parse(String(init.body))).toEqual({ reader: expect.stringMatching(/^[a-z0-9]{32}$/), on: true });
    await press('clip-like-eid1');
    expect(screen.getByTestId('clip-likes-eid1')).toHaveTextContent('٨');
    expect(JSON.parse(String((ask.mock.calls[1] as [string, RequestInit])[1].body))).toMatchObject({ on: false });
    // No internet: it goes back as it was.
    ask.mockRejectedValueOnce(new Error('offline'));
    await press('clip-like-eid1');
    expect(screen.getByTestId('clip-likes-eid1')).toHaveTextContent('٨');
    expect(screen.getByTestId('clip-like-eid1').props.accessibilityState).toMatchObject({ selected: false });
    ask.mockRestore();
  });

  const long = { id: 'long1', name: 'سورة طه', about: '', secs: 1484, type: 'audio/mpeg' };
  it('a long one goes on from where he stopped, and from its beginning once it was heard to its end', async () => {
    fresh.mockResolvedValue(shelf([long, own]));
    const page = await renderWithApp(<Page />);
    await press('clip-play-long1');
    await say({ duration: 1484, currentTime: 750 });
    await press('clip-play-long1');
    await say({ duration: 1484, currentTime: 750.4, playing: false });
    await act(async () => stopClip());
    await page.unmount();
    expect(clipPlaces.of('long1')).toBe(750);
    await renderWithApp(<Page />);
    await screen.findByTestId('clip-long1');
    expect(text('clip-time-long1')).toBe('١٢:٣٠ من ٢٤:٤٤');
    mockList.seekTo.mockClear();
    await press('clip-play-long1');
    expect(mockList.seekTo).toHaveBeenLastCalledWith(750);
    await say({ duration: 1484, currentTime: 1480 });
    // The next one begins: this one was heard to its end.
    await say({ currentIndex: 1, duration: 68, currentTime: 30 });
    expect([clipPlaces.of('long1'), clipPlaces.of('jamanahum')]).toEqual([0, 0]);
    expect(text('clip-time-long1')).toBe('٢٤:٤٤');
  });

  it('after the internet is cut it goes on from the same moment', async () => {
    fresh.mockResolvedValue(shelf([long]));
    await renderWithApp(<Page />);
    await press('clip-play-long1');
    await say({ duration: 1484, currentTime: 600 });
    await say({ error: 'x', playing: false });
    mockList.seekTo.mockClear();
    await press('clip-play-long1');
    expect(mockList.seekTo).toHaveBeenLastCalledWith(600);
  });

  it('is under its part, and found by its words', async () => {
    fresh.mockResolvedValue(shelf([{ ...eid, group: 'ibtihal' }, { ...own, group: 'quran' }], [{ id: 'quran', name: 'مقاطع قرآنية', lib: 'q' }, { id: 'ibtihal', name: 'ابتهالات', lib: 'q' }]));
    await renderWithApp(<Page />);
    await press('clip-tab-quran');
    expect(screen.queryByTestId('clip-eid1')).toBeNull();
    await press('clip-play-jamanahum');
    expect(mockAudio.sources).toEqual([{ uri: 'alert_jamanahum' }]);
    await press('clip-tab-all');
    await act(async () => void fireEvent.changeText(screen.getByTestId('clips-search'), 'العيد'));
    expect(screen.queryByTestId('clip-jamanahum')).toBeNull();
    expect(screen.getByTestId('clip-eid1')).toBeTruthy();
    await act(async () => void fireEvent.changeText(screen.getByTestId('clips-search'), 'شيء آخر'));
    expect(screen.getByText('لا مقطع بهذا الاسم.')).toBeTruthy();
  });

  it('a list from before the parts is read as it was, and nothing odd is taken', () => {
    expect(cleanShelf([eid])).toEqual({ groups: [], clips: [eid], hearts: {} });
    const wave = '0f'.repeat(32);
    expect(cleanShelf({ groups: [{ id: 'a', name: 'أ' }, { id: 'b', name: 'ب' }, null], clips: [{ ...eid, group: 'a', wave }, { ...own, wave: 'x' }], hearts: { ih7: 2, eid1: 4 } })).toEqual({ groups: [{ id: 'a', name: 'أ', lib: 'q' }], clips: [{ ...eid, group: 'a', wave }, own], hearts: { ih7: 2 } });
    expect(cleanShelf({ groups: [{ id: 'a', name: 'أ', lib: 'i' }], clips: [{ ...eid, group: 'a' }] }).groups).toEqual([{ id: 'a', name: 'أ', lib: 'i' }]);
    const url = 'https://audio.sabil-elmomneen.org/clips/eid1-abc.mp3';
    expect(cleanShelf([{ ...eid, url }, { ...own, url: 'http://x.org/a' }]).clips).toEqual([{ ...eid, url }, own]);
    expect(shownClips([eid, own], null, 'آل عِمران', 'ar')).toEqual([own]);
    expect([groupColor('minshawi'), groupColor(undefined), groupColor('x1') === groupColor('x1')]).toEqual(['#0F5A43', '#1C3763', true]);
  });

  it('a side menu has the libraries with their tags, and a tag opens the page at it (Mohamed, 2 Jan 2027)', async () => {
    await renderWithApp(<Page />);
    await screen.findByTestId('clip-ih7');
    expect(screen.queryByTestId('audio-drawer')).toBeNull();
    await press('open-menu');
    for (const id of ['q', 'f', 'i']) expect(screen.getByTestId(`audio-lib-${id}`)).toBeTruthy();
    expect(screen.queryByTestId('audio-lib-k')).toBeNull();
    expect(screen.getByTestId('audio-tag-q-murattal')).toHaveTextContent('المصاحف المرتلة١');
    await press('audio-lib-f');
    await press('audio-tag-f-5366');
    expect(await screen.findByTestId('clip-ih5')).toBeTruthy();
    expect([screen.queryByTestId('clip-ih6'), screen.queryByTestId('clip-eid1'), screen.queryByTestId('audio-drawer')]).toEqual([null, null, null]);
    expect(text('clip-likes-ih5')).toBe('٧');
    // The tags of the library stay above the cards, and are changed from there as before.
    expect(screen.getByTestId('clip-tab-5366').props.accessibilityState.selected).toBe(true);
    await press('clip-tab-all');
    expect(screen.getByTestId('clip-ih6')).toBeTruthy();
    await press('clip-play-ih5');
    expect(mockAudio.sources.map((x) => x.uri)).toEqual(['https://d1.islamhouse.com/data/ar/s.mp3', 'https://d1.islamhouse.com/data/ar/q.mp3']);
  });

  it('an item of many parts opens to them, and the next time at the one he had come to', async () => {
    const page = await renderWithApp(<Page />);
    await press('clip-open-ih7');
    expect(await screen.findByText('تلاوة كاملة')).toBeTruthy();
    expect(screen.queryByTestId('clip-tabs')).toBeNull();
    await press('clip-play-ih7x2');
    expect(mockAudio.sources.map((x) => x.uri)).toEqual(['https://d1.islamhouse.com/data/ar/2.mp3', 'https://d1.islamhouse.com/data/ar/3.mp3']);
    await say({ duration: 7200, currentTime: 900 });
    await act(async () => stopClip());
    await page.unmount();
    const to = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => undefined);
    await renderWithApp(<Page first={{ lib: 'q', item: 7 }} />);
    await waitFor(() => expect(to).toHaveBeenCalledWith({ index: 1, animated: false }));
    to.mockRestore();
  });

  it('keeps a mark at any minute, and goes on from it (Mohamed, 2 Jan 2027: «علامه عند دقيقه محدده»)', async () => {
    fresh.mockResolvedValue(shelf([{ ...long, id: 'long2' }, own]));
    const page = await renderWithApp(<Page />);
    await screen.findByTestId('clip-long2');
    expect(screen.queryByTestId('clip-mark-long2')).toBeNull();
    await press('clip-play-long2');
    await say({ duration: 1484, currentTime: 754.6 });
    await press('clip-mark-long2');
    await say({ duration: 1484, currentTime: 90 });
    await press('clip-mark-long2');
    await press('clip-from-long2-754');
    expect(mockList.seekTo).toHaveBeenLastCalledWith(754);
    await act(async () => stopClip());
    await page.unmount();
    // Kept on the phone, and all of them together under «علاماتي».
    clipMarks.reset();
    await renderWithApp(<Page />);
    await screen.findByTestId('clip-long2');
    await press('open-menu');
    await press('audio-marks');
    expect([screen.queryByTestId('clip-jamanahum'), screen.queryByTestId('clip-tabs')]).toEqual([null, null]);
    mockList.seekTo.mockClear();
    await press('clip-from-long2-90');
    expect(mockList.seekTo).toHaveBeenLastCalledWith(90);
    await press('clip-unmark-long2-90');
    await press('clip-unmark-long2-754');
    expect([clipMarks.get(), screen.queryByTestId('clip-long2')]).toEqual([[], null]);
  });

  it('says so when the libraries do not come, and asks again', async () => {
    delete mockIndex.ar;
    await renderWithApp(<Page />);
    await waitFor(() => expect(screen.getByTestId('clips-status')).toHaveTextContent(/تعذّر تحميل القائمة/));
    expect(screen.getByTestId('clip-eid1')).toBeTruthy();
    Object.assign(mockIndex, INDEX);
    await press('clips-refresh');
    expect(await screen.findByTestId('clip-ih7')).toBeTruthy();
  });

  it('is kept on the phone when he asks, and taken off after a question; one an alarm uses stays', async () => {
    const { services } = await renderWithApp(<Page />);
    const last = () => services.saveSettings.mock.lastCall![0] as Settings;
    expect(text('clip-kept-eid1')).toBe('تحميل');
    await press('clip-keep-eid1');
    await waitFor(() => expect(last().clips).toEqual([kept]));
    expect(text('clip-kept-eid1')).toBe('متاح بلا إنترنت');
    await press('clip-play-eid1');
    expect(mockAudio.sources[0]).toEqual({ uri: kept.uri });
    await press('clip-keep-eid1');
    await press('clip-remove-yes');
    await waitFor(() => expect(last().clips).toEqual([]));
    expect(dropClip).toHaveBeenCalledWith(expect.objectContaining({ id: 'eid1' }));
    expect(screen.getByTestId('clip-keep-jamanahum').props.accessibilityState.disabled).toBe(true);
  });

  it('is among the choices of the alarm before a prayer', async () => {
    saved.mockResolvedValue(shelf([eid, own]));
    const pickers = { ringtone: async () => null, file: async () => null };
    const { services } = await renderWithApp(<PreAlarmSheet prayer="asr" at={NOW} onClose={() => undefined} pickers={pickers} />);
    await fireEvent.press(screen.getByTestId('pre-alarm-sound-suggested'));
    expect((await screen.findByTestId('pre-alarm-clip-jamanahum')).props.accessibilityState.selected).toBe(true);
    await act(async () => void fireEvent.press(screen.getByTestId('pre-alarm-clip-eid1')));
    expect(screen.getByTestId('pre-alarm-clip-eid1').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('pre-alarm-save'));
    await waitFor(() => expect((services.saveSettings.mock.lastCall![0] as Settings).preAlarms.asr).toMatchObject({ sound: 'suggested', suggested: 'eid1' }));
    expect(fresh).not.toHaveBeenCalled();
  });
});
