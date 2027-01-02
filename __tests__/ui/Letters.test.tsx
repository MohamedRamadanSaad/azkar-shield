/** «بريد درع المسلم»: what comes from the site is checked and kept, its cards, the list by tens, the words and the picture. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Sharing from 'expo-sharing';
import { AppState, Linking, StyleSheet, Text, Share } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { blocks, cleanLetter, cleanPage, freshen, minutesOf, sharedLine, dayCards, letterMessage } from '../../src/domain/letters';
import { LANGS } from '../../src/domain/settings';
import { LETTERS_TEXT } from '../../src/i18n/letters';
import { announce, lettersStore, LETTERS_URL, unread } from '../../src/services/letters';
import { openTargetOf } from '../../src/services/notifications';
import { FLOAT_GAP, HomeMail, INTO, MailPointer, placeWords } from '../../src/ui/letters/HomeMail';
import { LetterScreen } from '../../src/ui/letters/LetterScreen';
import { LettersGuard } from '../../src/ui/letters/LettersGuard';
import { AllLettersScreen, LettersScreen } from '../../src/ui/letters/LettersScreens';
import { sizesOf, TEMPLATES } from '../../src/ui/letters/templates';
import { openForTarget, parentOf, tabOf } from '../../src/ui/routes';
import { AppShell } from '../../src/ui/AppShell';
import { renderWithApp } from '../helpers';

jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file:///p.png') }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => undefined) }));

const w = LETTERS_TEXT.ar;
const DAY = 86_400_000;
const T0 = Date.parse('2026-12-31T03:00:00Z');
const one = (id: number) => ({ id, title: `مقال ${id}`, body: [{ k: 'p', s: 1, c: 0, a: 0, t: [['أول ', 0], ['الكلام', 1]] }, { k: 'ayah', s: 2, c: 2, a: 1, t: [['آية', 0]] }], line: null, cover: id % 8, at: new Date(T0 - (100 - id) * DAY).toISOString(), words: [3, 0, 0, 0] });
const ids = (from: number, n: number) => Array.from({ length: n }, (_, i) => one(from - i));
let calls: { url: string; body: Record<string, unknown> | null }[] = [];
let answer: (url: string) => unknown;
beforeEach(async () => {
  await AsyncStorage.clear();
  lettersStore.reset();
  calls = [];
  answer = (url) => (url.includes('/word') ? { words: [3, 1, 0, 0] } : url.includes('before=91') ? { letters: ids(90, 3), more: false, coming: [] } : { letters: ids(100, 10), more: true, coming: [] });
  globalThis.fetch = jest.fn(async (url: string, o?: RequestInit) => {
    calls.push({ url, body: o?.body ? (JSON.parse(String(o.body)) as Record<string, unknown>) : null });
    const a = answer(url);
    if (a === null) throw new Error('off');
    return { ok: true, json: async () => a };
  }) as unknown as typeof fetch;
});
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const fill = () => act(async () => void (await lettersStore.refresh(true, '')));

describe('how many times it was opened, and how long it is read (Mohamed, 1 Jan 2027)', () => {
  let leave: (s: string) => void = () => undefined;
  let clock = T0;
  beforeEach(() => {
    clock = T0 + DAY;
    jest.spyOn(Date, 'now').mockImplementation(() => clock);
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, f: (s: string) => void) => ((leave = f), { remove: () => undefined })) as never);
    answer = (url) => (url.endsWith('/open') ? { opens: 33, avg: 100 } : url.endsWith('/time') ? { opens: 33, avg: 95 } : { letters: [{ ...one(100), opens: 32, avg: 100 }], more: false, coming: [] });
  });
  afterEach(() => jest.restoreAllMocks());
  const told = () => calls.filter((c) => /\/(open|time)$/.test(c.url)).map((c) => [c.url.slice(LETTERS_URL.length), c.body]);

  it('shows them on its card, in the list and over the article', async () => {
    await fill();
    const deck = await renderWithApp(<LettersScreen onOpen={() => undefined} onAll={() => undefined} />);
    expect(screen.getByTestId('letter-card-figures-100')).toHaveTextContent('٣٢متوسط القراءة ١:٤٠');
    expect(screen.getByLabelText('عدد مرات الفتح: ٣٢')).toBeTruthy();
    await deck.unmount();
    const list = await renderWithApp(<AllLettersScreen onOpen={() => undefined} />);
    expect(screen.getByTestId('letter-row-figures-100')).toBeTruthy();
    await list.unmount();
    await renderWithApp(<LetterScreen id={100} onBack={() => undefined} />);
    await waitFor(() => expect(screen.getByTestId('letter-figures')).toHaveTextContent('٣٣متوسط القراءة ١:٤٠'));
  });
  it('counts an opening once, and only the time it was before his eyes', async () => {
    await fill();
    const page = await renderWithApp(<LetterScreen id={100} onBack={() => undefined} />);
    expect(told()).toEqual([['/100/open', {}]]);
    clock += 40_000;
    await act(async () => leave('background'));
    clock += 600_000;
    await act(async () => leave('active'));
    clock += 20_000;
    await page.unmount();
    expect(told().slice(1)).toEqual([['/100/time', { secs: 40, first: true }], ['/100/time', { secs: 20, first: false }]]);
  });
  it('a glance is not a reading, and a phone left open is not hours of it', async () => {
    await fill();
    const glance = await renderWithApp(<LetterScreen id={100} onBack={() => undefined} />);
    clock += 1_500;
    await glance.unmount();
    expect(told()).toHaveLength(1);
    const long = await renderWithApp(<LetterScreen id={100} onBack={() => undefined} />);
    clock += 3 * 3_600_000;
    await long.unmount();
    expect(told().at(-1)).toEqual(['/100/time', { secs: 1800, first: true }]);
  });
  it('a list that says nothing of them shows nothing, and reading goes on with no internet', async () => {
    answer = (url) => (/\/(open|time)$/.test(url) ? null : { letters: [one(100)], more: false, coming: [] });
    await fill();
    await renderWithApp(<LetterScreen id={100} onBack={() => undefined} />);
    expect(screen.getByTestId('letter-screen')).toBeTruthy();
    expect(screen.queryByTestId('letter-figures')).toBeNull();
  });
});

describe('what comes from the site', () => {
  it('is checked: nothing of an unknown shape is drawn', () => {
    expect(cleanLetter({ ...one(5), title: ' ' })).toBeNull();
    expect(cleanLetter({ ...one(5), at: 'x' })).toBeNull();
    expect(cleanLetter({ ...one(5), body: [{ k: 'p', t: [['  ', 0]] }] })).toBeNull();
    expect(cleanLetter({ ...one(5), cover: 99, words: 'x', body: [{ k: 'script', s: 9, c: -1, a: 5, t: [['نص', 99], 7, [3, 0]] }] })).toMatchObject({ cover: 0, words: [0, 0, 0, 0], body: [{ k: 'p', s: 1, c: 0, a: 0, t: [['نص', 0]] }] });
    expect(cleanPage({ letters: 'x' })).toBeNull();
  });
  it('takes away what was taken down at the site, and keeps the older', () => {
    const page = (n: number[], more: boolean) => ({ letters: n.map((i) => cleanLetter(one(i))!), more, coming: [] });
    const kept = page([10, 9, 8, 3], true).letters;
    expect(freshen(kept, page([11, 10, 8], true)).map((l) => l.id)).toEqual([11, 10, 8, 3]);
    expect(freshen(kept, page([11], false)).map((l) => l.id)).toEqual([11]);
  });
  it('gives the picture his line, or the beginning of the article', () => {
    const l = cleanLetter(one(1))!;
    expect(sharedLine(l)).toBe('أول الكلام');
    expect(sharedLine({ ...l, line: 'سطر' })).toBe('سطر');
    const long = cleanLetter({ ...one(1), body: [{ k: 'p', t: [['كلمة '.repeat(400), 0]] }] })!;
    expect(sharedLine(long).length).toBeLessThanOrEqual(131);
    expect(sharedLine(long).endsWith('كلمة…')).toBe(true);
    expect(minutesOf(long)).toBe(3);
  });
  it('is kept for reading without the internet, with what he read', async () => {
    await lettersStore.refresh(true, '');
    // The first time only the newest is new.
    expect(unread(lettersStore.get())).toBe(1);
    lettersStore.read(100);
    await Promise.resolve();
    lettersStore.reset();
    answer = () => null;
    await lettersStore.refresh(true, '');
    expect(lettersStore.get()).toMatchObject({ state: 'offline', more: true });
    expect(lettersStore.get().letters).toHaveLength(10);
    expect(unread(lettersStore.get())).toBe(0);
  });
  it('announces the coming ones at their time, and drops those taken away', async () => {
    const api = { getAllScheduledNotificationsAsync: jest.fn(async () => [{ identifier: 'letter-7' }, { identifier: 'adhan-1' }]), cancelScheduledNotificationAsync: jest.fn(), getPermissionsAsync: jest.fn(async () => ({ granted: true })), setNotificationChannelAsync: jest.fn(), scheduleNotificationAsync: jest.fn(), AndroidImportance: { DEFAULT: 3 }, SchedulableTriggerInputTypes: { DATE: 'date' } };
    const at = new Date(Date.now() + DAY).toISOString();
    await announce([{ id: 8, title: 'الغد', at }, { id: 9, title: 'فات', at: '2020-01-01T00:00:00Z' }], 'بريد', api as unknown as typeof Notifications);
    expect(api.cancelScheduledNotificationAsync.mock.calls).toEqual([['letter-7']]);
    expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(api.scheduleNotificationAsync.mock.calls[0][0]).toMatchObject({ identifier: 'letter-8', content: { title: 'بريد', body: 'الغد', data: { kind: 'letter', letter: 8 } } });
    expect(openTargetOf({ kind: 'letter', letter: 8 })).toBe('letter:8');
    expect(openForTarget('letter:8')).toEqual({ route: { name: 'letter', id: 8, back: { name: 'letters' } } });
  });
});

describe('the mail in the app', () => {
  it('stands beside the bell with its number, and «مقال جديد» points at it only while one is not opened (Mohamed, 1 Jan)', async () => {
    const open = jest.fn();
    const at = { current: null };
    // With no article at the site, nothing points: the icon alone.
    const good = answer;
    answer = () => ({ letters: [], more: false, coming: [] });
    await renderWithApp(<><HomeMail at={at} onOpen={open} /><MailPointer at={at} onOpen={open} /></>);
    await fill();
    expect(screen.getByTestId('home-mail')).toBeTruthy();
    expect(screen.queryByTestId('home-mail-pointer')).toBeNull();
    expect(screen.queryByTestId('home-mail-row')).toBeNull();
    answer = good;
    await fill();
    await waitFor(() => expect(screen.getByTestId('home-mail-badge')).toBeTruthy());
    expect(screen.getByText('مقال جديد')).toBeTruthy();
    await press('home-mail');
    await press('home-mail-pointer');
    expect(open).toHaveBeenCalledTimes(2);
    await act(async () => lettersStore.read(100));
    // Opened: the number and the words go, and the row with them.
    expect(screen.queryByTestId('home-mail-badge')).toBeNull();
    expect(screen.queryByText('مقال جديد')).toBeNull();
    expect(screen.queryByTestId('home-mail-row')).toBeNull();
    // Another comes: they are back.
    answer = () => ({ letters: ids(101, 10), more: true, coming: [] });
    await fill();
    expect(screen.getByText('مقال جديد')).toBeTruthy();
    for (const l of LANGS) expect(LETTERS_TEXT[l].fresh.length).toBeGreaterThan(5);
  });

  it('the words float over the header\u2019s edge and take no height, so the date stays where it was (Mohamed, 1 Jan)', async () => {
    // His phone: 360 wide, Arabic, the mail's tile at 116 to 160, its lower edge at the header's.
    const ar = placeWords({ left: 116, right: 160, gap: 2 }, 360, 150, true, 1);
    expect(ar.floats).toBe(true);
    expect(ar.top).toBe(-2 - INTO); // a little into the tiles, under the drawings
    expect(ar.left).toBeGreaterThanOrEqual(12);
    expect(ar.left + 150).toBeLessThanOrEqual(160 + 8); // under the icons, not under the app's name
    expect(ar.left + ar.caret + 4).toBeCloseTo(138, 0); // the tip under the icon's middle
    // English: the icons are at the other end, and so are the words.
    const en = placeWords({ left: 200, right: 244, gap: 2 }, 360, 150, false, 1);
    expect(en.floats).toBe(true);
    expect(en.left).toBeGreaterThanOrEqual(200 - 8);
    expect(en.left + 150).toBeLessThanOrEqual(360 - 12);
    // A header made tall by a name on two lines, and large system text: a row of their own, as before.
    expect(placeWords({ left: 116, right: 160, gap: FLOAT_GAP + 1 }, 360, 150, true, 1)).toMatchObject({ floats: false, top: 2 });
    expect(placeWords({ left: 116, right: 160, gap: 2 }, 360, 150, true, 1.3)).toMatchObject({ floats: false, top: 2 });
    expect(placeWords(null, 360, 150, true, 1).floats).toBe(false);
    // Words as wide as the screen lets them be (its width less both edges) stay on the screen.
    const long = placeWords({ left: 116, right: 160, gap: 0 }, 320, 296, true, 1);
    expect([long.left, long.left + 296]).toEqual([12, 308]);

    const at = { current: { measureInWindow: (f: (x: number, y: number, w: number, h: number) => void) => f(116, 30, 44, 44) } };
    // Until the icon has been found on the screen the words keep their row: nothing is ever drawn over the date by guess.
    await fill();
    await renderWithApp(<><HomeMail at={at as never} onOpen={jest.fn()} /><MailPointer at={at as never} onOpen={jest.fn()} /></>);
    expect(StyleSheet.flatten(screen.getByTestId('home-mail-row').props.style).height).toBe(36);
    expect(screen.getByText('مقال جديد')).toBeTruthy();
  });

  it('shows the last days as cards, and opens the one in front', async () => {
    const open = jest.fn();
    const all = jest.fn();
    await renderWithApp(<LettersScreen onOpen={open} onAll={all} />);
    await waitFor(() => expect(screen.getByTestId('letter-card-100')).toBeTruthy());
    await press('letters-day-2');
    await fireEvent.press(screen.getByTestId('letter-card-98', { includeHiddenElements: true }));
    expect(open).toHaveBeenCalledWith(98);
    await press('letters-all');
    expect(all).toHaveBeenCalled();
  });

  it('brings everything before ten by ten', async () => {
    await renderWithApp(<AllLettersScreen onOpen={jest.fn()} />);
    await waitFor(() => expect(screen.getByTestId('letter-row-100')).toBeTruthy());
    await act(async () => void (await lettersStore.older()));
    expect(calls.at(-1)?.url).toBe(`${LETTERS_URL}?before=91`);
    expect(lettersStore.get().letters).toHaveLength(13);
    expect(lettersStore.get().more).toBe(false);
    // Those of long ago are not counted as new.
    expect(unread(lettersStore.get())).toBe(1);
    await act(async () => lettersStore.save(lettersStore.get().letters[1]));
    await press('letters-mine-saved');
    expect(screen.getByTestId('letter-row-99')).toBeTruthy();
    expect(screen.queryByTestId('letter-row-100')).toBeNull();
  });

  it('says there is no internet, and asks again', async () => {
    const good = answer;
    answer = () => null;
    await renderWithApp(<LettersScreen onOpen={jest.fn()} onAll={jest.fn()} />);
    await waitFor(() => expect(screen.getByText(w.offline)).toBeTruthy());
    answer = good;
    await press('letters-retry');
    await waitFor(() => expect(screen.getByTestId('letter-card-100')).toBeTruthy());
  });

  it('opens an article, marks it read, and takes one word from him', async () => {
    await fill();
    await renderWithApp(<LetterScreen id={100} onBack={jest.fn()} />);
    expect(lettersStore.get().seen).toContain(100);
    expect(screen.getByTestId('letter-para-ayah')).toBeTruthy();
    // The four are in sight, each with its name (Mohamed, 2 Jan).
    w.words.forEach((x, i) => expect(screen.getByTestId(`letter-word-${i}`).props.accessibilityLabel).toBe(x));
    await press('letter-word-1');
    const sent = calls.at(-1)!;
    expect(sent.url).toBe(`${LETTERS_URL}/100/word`);
    expect(sent.body).toMatchObject({ word: 1 });
    // A number made up on the phone: nothing of him.
    expect(String(sent.body?.reader)).toMatch(/^[a-z0-9]{32}$/);
    expect(screen.getByText(w.saidBy('٤'))).toBeTruthy();
    // Pressed again, it is taken back; without internet it stays as it was, and he is told.
    answer = () => null;
    await press('letter-word-1');
    await waitFor(() => expect(screen.getByTestId('letter-not-sent')).toBeTruthy());
    expect(lettersStore.get().said).toEqual({ 100: 1 });
  });

  it('asks the site each time the app is opened again, and the envelope takes what came (Mohamed, 2 Jan)', async () => {
    const heard: ((x: string) => void)[] = [];
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, f: (x: string) => void) => (heard.push(f), { remove: () => undefined })) as never);
    await fill();
    ids(100, 10).forEach((l) => lettersStore.read(l.id));
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    expect(screen.queryByTestId('home-mail-badge')).toBeNull();
    answer = () => ({ letters: [one(101), ...ids(100, 9)], more: true, coming: [] });
    const asked = () => calls.filter((x) => x.url === LETTERS_URL).length;
    const before = asked();
    const go = (x: string) => act(async () => heard.forEach((f) => f(x)));
    // A dialog over the app is no leaving of it.
    await go('inactive');
    await go('active');
    expect(asked()).toBe(before);
    await go('background');
    await go('active');
    expect(asked()).toBe(before + 1);
    await waitFor(() => expect(screen.getByTestId('home-mail-badge')).toHaveTextContent('١'));
    expect(screen.getByText(w.fresh)).toBeTruthy();
    spy.mockImplementation((() => ({ remove: () => undefined })) as never);
  });

  it('draws lines after one another on one ground as one block, unless the writer left an empty line between them (Mohamed, 2 Jan)', async () => {
    const p = (t: string, c: number, more: object = {}) => ({ k: 'p', s: 1, c, a: 0, t: [[t, 0]], ...more });
    const body = [p('أ', 1), p('ب', 1), p('ج', 1, { g: 1 }), p('د', 1, { k: 'hadith' }), p('هـ', 2), p('و', 0), p('ز', 0)];
    answer = () => ({ letters: [{ ...one(100), body }], more: false, coming: [] });
    await fill();
    const clean = lettersStore.get().letters[0]!.body;
    expect(blocks(clean).map((b) => b.map((x) => x.t[0]![0]).join(''))).toEqual(['أب', 'ج', 'د', 'هـ', 'و', 'ز']);
    await renderWithApp(<LetterScreen id={100} onBack={jest.fn()} />);
    const grounds = screen.getAllByTestId('letter-block');
    expect(grounds).toHaveLength(4);
    expect(grounds[0]).toHaveTextContent('أب');
  });

  it('keeps the four words in sight while he reads; one pressed, it is said and they go, and they come back if it was not sent (Mohamed, 2 Jan)', async () => {
    await fill();
    const view = await renderWithApp(<LetterScreen id={100} onBack={jest.fn()} />);
    // Nothing floats until the page knows how tall it is.
    expect(screen.queryByTestId('letter-float')).toBeNull();
    const measured = () => fireEvent(screen.getByTestId('letter-scroll'), 'layout', { nativeEvent: { layout: { width: 390, height: 700 } } });
    await measured();
    w.words.forEach((x, i) => expect(screen.getByTestId(`letter-float-${i}`).props.accessibilityLabel).toBe(x));
    answer = () => null;
    await press('letter-float-0');
    await waitFor(() => expect(screen.getByTestId('letter-float-not-sent')).toBeTruthy());
    expect(lettersStore.get().said).toEqual({});
    answer = () => ({ words: [0, 0, 0, 1] });
    await press('letter-float-3');
    expect(calls.at(-1)!.body).toMatchObject({ word: 3 });
    expect(lettersStore.get().said).toEqual({ 100: 3 });
    await waitFor(() => expect(screen.queryByTestId('letter-float')).toBeNull(), { timeout: 2500 });
    // The words at the end stay, and say what he said.
    expect(screen.getByTestId('letter-word-3').props.accessibilityState).toMatchObject({ selected: true });
    await view.unmount();
    // Opened again, it is not there.
    await renderWithApp(<LetterScreen id={100} onBack={jest.fn()} />);
    await measured();
    expect(screen.queryByTestId('letter-float')).toBeNull();
  });

  it('brings the article as it is at the site when it is opened: a change of its look is in front of him (Mohamed, 2 Jan)', async () => {
    await fill();
    const list = answer;
    const now = { ...one(100), title: 'عنوان معدّل', body: [{ k: 'h', s: 2, c: 3, a: 1, t: [['كلام معدّل', 1]] }] };
    answer = (url?: string) => (String(url).endsWith('/open') ? { opens: 9, avg: 40, letter: now } : (list as () => unknown)());
    await renderWithApp(<LetterScreen id={100} onBack={jest.fn()} />);
    await waitFor(() => expect(screen.getByText('كلام معدّل')).toBeTruthy());
    expect(screen.getByTestId('letter-title-arabic')).toHaveTextContent('عنوان معدّل');
    expect(lettersStore.get().letters[0]).toMatchObject({ id: 100, title: 'عنوان معدّل' });
    // An answer that is not this article changes nothing but the numbers.
    answer = () => ({ opens: 10, avg: 41, letter: { ...now, id: 5 } });
    await act(async () => void (await lettersStore.tell(100)));
    expect(lettersStore.get().letters[0]).toMatchObject({ id: 100, title: 'عنوان معدّل', opens: 10, avg: 41 });
  });

  it('shows a video by its picture, and asks YouTube for nothing more until it is pressed', async () => {
    expect(cleanLetter({ ...one(5), body: [], video: 'x' })).toBeNull();
    expect(cleanLetter({ ...one(5), body: [], video: 'dQw4w9WgXcQ' })).toMatchObject({ video: 'dQw4w9WgXcQ', body: [] });
    answer = () => ({ letters: [{ ...one(100), body: [], video: 'dQw4w9WgXcQ' }, one(99)], more: false, coming: [] });
    await fill();
    const url = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const view = await renderWithApp(<LetterScreen id={100} onBack={jest.fn()} />);
    expect(screen.getByLabelText('مشاهدة، مقال 100')).toBeTruthy();
    // No native player in the tests, as on a phone without one: YouTube itself opens.
    await press('letter-video-play');
    expect(url).toHaveBeenCalledWith('https://youtu.be/dQw4w9WgXcQ');
    // The words of the mail are said to it too, and there are no comments.
    expect(screen.getByTestId('letter-word-0')).toBeTruthy();
    await press('letter-share');
    expect(screen.queryByTestId('letter-picture-line-arabic')).toBeNull();
    await view.unmount();
    await renderWithApp(<LettersScreen onOpen={jest.fn()} onAll={jest.fn()} />);
    await waitFor(() => expect(screen.getByText('مشاهدة')).toBeTruthy());
    expect(screen.getByText('فيديو')).toBeTruthy();
  });

  it('shares one of the ready pictures, and another when asked', async () => {
    await fill();
    await renderWithApp(<LetterScreen id={100} onBack={jest.fn()} />);
    await press('letter-share');
    expect(screen.queryByTestId('letter-another')).toBeNull();
    await press('letter-how-picture');
    const shown = () => TEMPLATES.findIndex((_, k) => screen.queryByTestId(`letter-picture-${k}`));
    const first = shown();
    expect(first).toBeGreaterThanOrEqual(0);
    expect(screen.getByTestId('letter-picture-brand-arabic').props.children).toBe('درع المسلم');
    await press('letter-another');
    expect(shown()).toBe((first + 1) % TEMPLATES.length);
    await press('letter-share-go');
    await waitFor(() => expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///p.png', expect.objectContaining({ mimeType: 'image/png' })));
    expect(captureRef).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ width: 1080, height: 1350 }));
  });

  it('shares the whole article as a message, with the app’s page on the store under it (Mohamed, 1 Jan)', async () => {
    const send = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
    await fill();
    await renderWithApp(<LetterScreen id={100} onBack={jest.fn()} />);
    await press('letter-share');
    await press('letter-share-go');
    const message = (send.mock.calls[0]![0] as { message: string }).message;
    expect(message.startsWith('*مقال 100*\n\nأول *الكلام*\n\nآية\n\n')).toBe(true);
    expect(message).toContain('بريد درع المسلم');
    expect(message.endsWith('https://play.google.com/store/apps/details?id=com.mramadan.muslimshield')).toBe(true);
  });

  it('writes the message as the article is: its titles and bold words, and its video', () => {
    const words = { from: 'من البريد', get: 'حمّل:', watch: 'شاهد:' };
    const l = cleanLetter({ ...one(1), title: 'عنوان', video: 'dQw4w9WgXcQ', body: [{ k: 'h', t: [['باب', 0]] }, { k: 'p', t: [['قال ', 1], ['نعم ', 3], ['ثم', 0]] }, { k: 'p', t: [['٣ * ٤', 1]] }, { k: 'step', t: [['اقرأ صفحة', 0]] }] })!;
    expect(letterMessage(l, words, 'https://x')).toBe('*عنوان*\n\n*باب*\n\n*قال نعم* ثم\n\n٣ * ٤\n\nاقرأ صفحة\n\nشاهد:\nhttps://youtu.be/dQw4w9WgXcQ\n\nمن البريد\nحمّل:\nhttps://x');
  });

  it('has more than one article in a day: the day is there once, and each card says which it is (Mohamed, 1 Jan)', async () => {
    const at = (id: number, hours: number) => ({ ...one(id), at: new Date(T0 - hours * 3_600_000).toISOString() });
    answer = () => ({ letters: [at(9, 0), at(8, 1), at(7, 2), at(6, 26), at(5, 50), at(4, 51)].map((l, i) => ({ ...l, words: i ? [0, 0, 0, 0] : [3, 1, 0, 0] })), more: false, coming: [] });
    await fill();
    const cards = dayCards(lettersStore.get().letters);
    expect(cards.map((x) => [x.letter.id, x.day, x.n, x.of])).toEqual([[9, 0, 1, 3], [8, 0, 2, 3], [7, 0, 3, 3], [6, 1, 1, 1], [5, 2, 1, 2], [4, 2, 2, 2]]);
    const onOpen = jest.fn();
    await renderWithApp(<LettersScreen onOpen={onOpen} onAll={jest.fn()} />);
    await waitFor(() => expect(screen.getByTestId('letter-nth-9').props.children).toBe('١ من ٣'));
    expect(screen.getByText('مقالات هذا اليوم: ٣')).toBeTruthy();
    expect(screen.getByTestId('letter-card-said-9').props.accessibilityLabel).toContain('٤');
    expect(screen.getByTestId('letters-many-0')).toBeTruthy();
    expect(screen.queryByTestId('letters-many-1')).toBeNull();
    expect(screen.queryByTestId('letters-day-3')).toBeNull();
    await press('letters-day-2');
    await waitFor(() => expect(screen.getByTestId('letter-card-5')).toBeTruthy());
    expect(screen.queryByTestId('letter-card-9')).toBeNull();
    await press('letter-card-share-5');
    expect(screen.getByTestId('letter-message-arabic').props.children).toContain('مقال 5');
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('belongs to home, and back goes one step', () => {
    expect(tabOf({ name: 'letter', id: 1, back: { name: 'letters' } })).toBe('home');
    expect(parentOf({ name: 'lettersAll' }, () => 1)).toEqual({ name: 'letters' });
    expect(parentOf({ name: 'letters' }, () => 1)).toEqual({ name: 'home' });
    expect(parentOf({ name: 'letter', id: 1, back: { name: 'lettersAll' } }, () => 1)).toEqual({ name: 'lettersAll' });
  });

  it('has its words in every language, and a long title is written smaller', () => {
    for (const l of LANGS) expect(Object.keys(LETTERS_TEXT[l]).sort()).toEqual(Object.keys(w).sort());
    expect(w.minutes(2, '٢')).toBe('قراءة دقيقتين');
    expect(sizesOf('ع'.repeat(120), '').title).toBeLessThan(sizesOf('ع', '').title);
  });
});

/** Mohamed, 31 Dec: «لازم تفصل الكمبوننت ده، لو حصل فيه خطأ لا يتأثر التطبيق». */
describe('the mail is kept apart from the app', () => {
  let loud: jest.SpyInstance;
  // React writes of every fault a frame catches; the faults here are made on purpose.
  beforeEach(() => void (loud = jest.spyOn(console, 'error').mockImplementation(() => undefined)));
  afterEach(() => {
    loud.mockRestore();
    jest.restoreAllMocks();
  });
  const Boom = ({ on }: { on: { current: boolean } }) => {
    if (on.current) throw new Error('mail');
    return <Text testID="mail-part">ok</Text>;
  };

  it('never fails to its caller, whatever the site answers and whatever was kept on the phone', async () => {
    const sites: (() => Promise<unknown>)[] = [
      async () => { throw new Error('off'); },
      async () => ({ ok: false, json: async () => ({}) }),
      async () => ({ ok: true, json: async () => { throw new Error('not json'); } }),
      async () => ({ ok: true, json: async () => '<html>' }),
      async () => ({ ok: true, json: async () => ({ letters: [null, 7, { id: 'x' }, { ...one(5), body: 'x' }], more: 'yes', coming: 'x' }) }),
      async () => ({ ok: true, json: async () => null }),
    ];
    const kept = ['{{{', 'null', '7', '[]', JSON.stringify({ letters: { a: 1 }, seen: 'x', said: [1], saved: [null, 5, { id: 'x' }], reader: 9 }), JSON.stringify({ letters: [one(3)], said: { 3: 'x', y: 2, 4: 1 }, seen: [3, 'x'] })];
    for (const site of sites)
      for (const k of kept) {
        await AsyncStorage.clear();
        await AsyncStorage.setItem('letters.v1', k);
        lettersStore.reset();
        globalThis.fetch = jest.fn(site) as unknown as typeof fetch;
        await expect(lettersStore.refresh(true, 'x')).resolves.toBeUndefined();
        const s = lettersStore.get();
        expect(['offline', 'fresh']).toContain(s.state);
        // Only what has the right shape is there.
        for (const l of [...s.letters, ...s.saved]) expect(cleanLetter(l)).toEqual(l);
        for (const word of Object.values(s.said)) expect([0, 1, 2, 3]).toContain(word);
        expect(unread(s)).toBeGreaterThanOrEqual(0);
      }
    // What could be read of the phone's own is kept when the site is away.
    expect(lettersStore.get().letters.map((l) => l.id)).toEqual([3]);
    expect(lettersStore.get().said).toEqual({ 4: 1 });
  });

  it('goes on when one listener fails', async () => {
    const heard = jest.fn();
    const off = [lettersStore.subscribe(() => { throw new Error('listener'); }), lettersStore.subscribe(heard)];
    await fill();
    expect(heard).toHaveBeenCalled();
    expect(lettersStore.get().letters).toHaveLength(10);
    off.forEach((f) => f());
  });

  it('takes a broken part of home away, and leaves what stands beside it', async () => {
    const on = { current: true };
    const broken = jest.fn();
    await renderWithApp(<><LettersGuard onBroken={broken}><Boom on={on} /></LettersGuard><Text testID="beside">home</Text></>);
    expect(screen.queryByTestId('mail-part')).toBeNull();
    expect(screen.queryByTestId('letters-broken')).toBeNull();
    expect(screen.getByTestId('beside')).toBeTruthy();
    expect(broken).toHaveBeenCalledTimes(1);
  });

  it('puts a few words in the place of a broken page, asks again, and goes back', async () => {
    await fill();
    const on = { current: true };
    const back = jest.fn();
    await renderWithApp(<LettersGuard onBack={back}><Boom on={on} /></LettersGuard>);
    expect(screen.getByTestId('letters-broken')).toBeTruthy();
    expect(screen.getByText(w.broken)).toBeTruthy();
    // What was kept of the site is asked again; his own is not touched.
    expect(lettersStore.get().letters).toHaveLength(0);
    await press('letters-broken-again');
    expect(screen.getByTestId('letters-broken')).toBeTruthy();
    on.current = false;
    await press('letters-broken-again');
    expect(screen.getByTestId('mail-part')).toBeTruthy();
    on.current = true;
    await act(async () => lettersStore.read(1));
    await renderWithApp(<LettersGuard onBack={back}><Boom on={on} /></LettersGuard>);
    await fireEvent.press(screen.getAllByTestId('letters-broken-back')[0]);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('leaves the whole app as it was when the mail cannot be drawn at all', async () => {
    jest.spyOn(lettersStore, 'get').mockImplementation(() => { throw new Error('mail'); });
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    // Home, its cards and the bar are all there; only the mail's icon and its words are gone.
    expect(screen.getByTestId('home-gregorian')).toBeTruthy();
    expect(screen.getByTestId('tab-home')).toBeTruthy();
    expect(screen.queryByTestId('home-mail')).toBeNull();
    expect(screen.queryByTestId('home-mail-pointer')).toBeNull();
    // And the rest answers as before.
    await fireEvent.press(screen.getByTestId('tab-misbaha'));
    await fireEvent.press(screen.getByTestId('tab-home'));
    expect(screen.getByTestId('home-gregorian')).toBeTruthy();
  });

  it('shows the mail in the app when nothing is wrong', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    expect(screen.getByTestId('home-mail')).toBeTruthy();
    // An article comes: the words point at the icon.
    await fill();
    await waitFor(() => expect(screen.getByTestId('home-mail-pointer')).toBeTruthy());
    await press('home-mail');
    await waitFor(() => expect(screen.getByTestId('letter-card-100')).toBeTruthy());
    expect(screen.queryByTestId('letters-broken')).toBeNull();
  });
});
