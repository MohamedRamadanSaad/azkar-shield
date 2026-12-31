/** «بريد درع المسلم»: what comes from the site is checked and kept, its cards, the list by tens, the words and the picture. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Sharing from 'expo-sharing';
import { Linking } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { cleanLetter, cleanPage, freshen, minutesOf, sharedLine } from '../../src/domain/letters';
import { LANGS } from '../../src/domain/settings';
import { LETTERS_TEXT } from '../../src/i18n/letters';
import { announce, lettersStore, LETTERS_URL, unread } from '../../src/services/letters';
import { openTargetOf } from '../../src/services/notifications';
import { HomeMail, MailPointer } from '../../src/ui/letters/HomeMail';
import { LetterScreen } from '../../src/ui/letters/LetterScreen';
import { AllLettersScreen, LettersScreen } from '../../src/ui/letters/LettersScreens';
import { sizesOf, TEMPLATES } from '../../src/ui/letters/templates';
import { openForTarget, parentOf, tabOf } from '../../src/ui/routes';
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
  it('stands beside the bell with its number, and the words always point at it', async () => {
    const open = jest.fn();
    const at = { current: null };
    await renderWithApp(<><HomeMail at={at} onOpen={open} /><MailPointer at={at} onOpen={open} /></>);
    await waitFor(() => expect(screen.getByTestId('home-mail-badge')).toBeTruthy());
    expect(screen.getByText('بريد درع المسلم، كل يوم مقال')).toBeTruthy();
    await press('home-mail');
    await press('home-mail-pointer');
    expect(open).toHaveBeenCalledTimes(2);
    await act(async () => lettersStore.read(100));
    expect(screen.queryByTestId('home-mail-badge')).toBeNull();
    // Read or not, the words stay.
    expect(screen.getByText('بريد درع المسلم، كل يوم مقال')).toBeTruthy();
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
    await fireEvent(screen.getByTestId('letter-like'), 'longPress');
    await press('letter-word-1');
    const sent = calls.at(-1)!;
    expect(sent.url).toBe(`${LETTERS_URL}/100/word`);
    expect(sent.body).toMatchObject({ word: 1 });
    // A number made up on the phone: nothing of him.
    expect(String(sent.body?.reader)).toMatch(/^[a-z0-9]{32}$/);
    expect(screen.getByText(w.saidBy('٤'))).toBeTruthy();
    expect(screen.queryByTestId('letter-words')).toBeNull();
    // Pressed again, it is taken back; without internet it stays as it was, and he is told.
    answer = () => null;
    await press('letter-like');
    await waitFor(() => expect(screen.getByTestId('letter-not-sent')).toBeTruthy());
    expect(lettersStore.get().said).toEqual({ 100: 1 });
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
    expect(screen.getByTestId('letter-like')).toBeTruthy();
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
