/** «جولة في التطبيق» and «اكتشف درع المسلم» (Mohamed, 1 Jan: designs أ and ج together). */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { LANGS } from '../../src/domain/settings';
import { cleanDiscovered, clearOf, darkPath, discover, DISCOVERIES, holeOf, HOME_TOUR, placeTip, TILES } from '../../src/domain/tour';
import { mergeSettings } from '../../src/domain/settings';
import { TOUR_TEXT } from '../../src/i18n/tour';
import { AppShell, TOUR_AFTER_MS, TOUR_AGAIN_MS } from '../../src/ui/AppShell';
import { AzkarScreen, LAMP_TOUR_AFTER_MS } from '../../src/ui/screens/AzkarScreen';
import { Tour, type TourStep } from '../../src/ui/tour/Tour';
import { reveal, scroller, toTop } from '../../src/ui/tour/reveal';
import * as spots from '../../src/ui/tour/spots';
import { ALL_SHOWN, renderWithApp } from '../helpers';

const w = TOUR_TEXT.ar;
const wait = (ms: number) => act(() => new Promise<void>((ok) => setTimeout(ok, ms)));
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const shell = <AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />;
const found = (on: boolean) => {
  jest.spyOn(spots, 'measureNode').mockImplementation(async () => (on ? { x: 0, y: 0, w: 400, h: 900 } : null));
  jest.spyOn(spots, 'measureSpot').mockImplementation(async (id) => (on ? (id === 'home-cards' ? { x: 16, y: 180, w: 328, h: 170 } : { x: 60, y: 690, w: 56, h: 50 }) : null));
};
const saved = (services: { saveSettings: jest.Mock }) => services.saveSettings.mock.calls.map((c) => c[0] as typeof ALL_SHOWN);
afterEach(() => jest.restoreAllMocks());

describe('the walk’s rules', () => {
  it('keeps of the ticked ones only what the app has, each once, in the list’s order', () => {
    expect(cleanDiscovered(['stats', 'mail', 'x', 'mail', 7])).toEqual(['mail', 'stats']);
    expect(cleanDiscovered('mail')).toEqual([]);
    expect(discover(['stats'], 'library')).toEqual(['library', 'stats']);
    expect(discover(['mail'], 'mail')).toEqual(['mail']);
    expect(mergeSettings({})).toMatchObject({ tourSeen: false, tourLamp: false, discovered: [] });
    expect(mergeSettings({ tourSeen: true, tourLamp: 'x', discovered: ['clips', 'no'] } as never)).toMatchObject({ tourSeen: true, tourLamp: false, discovered: ['clips'] });
  });

  it('puts the words under a place in the upper half and over one in the lower, never off the screen', () => {
    expect(placeTip({ x: 100, y: 30, w: 50, h: 50 }, 800, 170)).toEqual({ top: 94, under: true });
    expect(placeTip({ x: 100, y: 700, w: 60, h: 60 }, 800, 170)).toEqual({ top: 516, under: false });
    // A tall place in the middle: the card stays within the screen's edges.
    const mid = placeTip({ x: 0, y: 100, w: 360, h: 560 }, 800, 170);
    expect(mid.top).toBeLessThanOrEqual(800 - 170 - 24);
    expect(placeTip({ x: 0, y: 2, w: 40, h: 10 }, 300, 260).top).toBeGreaterThanOrEqual(24);
  });

  it('goes to the side with room, and never covers what is lit: a tall thing is lit in part', () => {
    // In the upper half, but the words are too tall to stand under it.
    expect(placeTip({ x: 0, y: 250, w: 52, h: 30 }, 568, 210)).toMatchObject({ under: true });
    expect(placeTip({ x: 0, y: 250, w: 52, h: 30 }, 520, 210).under).toBe(false);
    for (const hole of [{ x: 0, y: 142, w: 292, h: 320 }, { x: 0, y: 263, w: 106, h: 70 }, { x: 0, y: 225, w: 52, h: 52 }, { x: 0, y: 300, w: 90, h: 260 }]) {
      for (const card of [150, 230]) {
        const tip = placeTip(hole, 568, card);
        const lit = clearOf(hole, tip, card);
        expect(lit.h).toBeGreaterThanOrEqual(48);
        if (tip.under) expect(lit.y + lit.h).toBeLessThanOrEqual(tip.top);
        else expect(lit.y).toBeGreaterThanOrEqual(tip.top + card);
      }
    }
  });

  it('lights a little more than the thing, within the screen, and the dark has one opening', () => {
    expect(holeOf({ x: 100, y: 30, w: 44, h: 44 }, 360, 800)).toEqual({ x: 94, y: 24, w: 56, h: 56 });
    expect(holeOf({ x: 0, y: 760, w: 360, h: 40 }, 360, 800)).toEqual({ x: 2, y: 754, w: 356, h: 44 });
    const d = darkPath(360, 800, { x: 94, y: 24, w: 56, h: 56 }, 28);
    expect(d.startsWith('M0 0H360V800H0Z M122 24')).toBe(true);
    expect(d.match(/Z/g)).toHaveLength(2);
    expect(d).not.toMatch(/NaN|undefined/);
  });

  it('is written in every language, with nothing missing', () => {
    for (const l of LANGS) {
      const x = TOUR_TEXT[l];
      expect(Object.keys(x).sort()).toEqual(Object.keys(w).sort());
      expect(Object.keys(x.stops).sort()).toEqual([...HOME_TOUR, 'lamp'].sort());
      expect(Object.keys(x.items).sort()).toEqual([...DISCOVERIES].sort());
      expect(Object.keys(x.tiles).sort()).toEqual([...TILES].sort());
      for (const s of [...Object.values(x.stops), ...Object.values(x.items), ...Object.values(x.tiles), x.next, x.skip, x.done, x.replay, x.discover, x.cards, x.tasmee, x.found]) {
        expect(s.trim().length).toBeGreaterThan(1);
        expect(s).not.toMatch(/·|\s{2}/);
      }
      expect(x.of('2', '5')).toMatch(/2.*5|5.*2/);
      expect(x.discoverOpen('3')).toContain('3');
    }
  });
});

describe('the walk on the screen', () => {
  const at = (y: number) => async () => ({ x: 100, y, w: 44, h: 44 });
  const steps: TourStep[] = [
    { id: 'a', title: 'الأول', text: 'كلام الأول', find: at(30), round: true },
    { id: 'gone', title: 'غائب', text: 'ليس على الشاشة', find: async () => null },
    { id: 'c', title: 'الأخير', text: 'كلام الأخير', find: at(700) },
  ];

  it('goes from one lit place to the next, passes over what is not there, and ends', async () => {
    const done = jest.fn();
    await renderWithApp(<Tour steps={steps} onDone={done} />);
    await waitFor(() => expect(screen.getByTestId('tour-title').props.children).toBe('الأول'));
    expect(screen.getByTestId('tour-text').props.children).toBe('كلام الأول');
    expect(screen.getByTestId('tour-count').props.children).toBe('١ من ٣');
    expect(screen.getByText(w.next)).toBeTruthy();
    expect(screen.getByTestId('tour-skip')).toBeTruthy();
    await press('tour-next');
    // The second is not on the screen: the third comes, and it is the last.
    await waitFor(() => expect(screen.getByTestId('tour-title').props.children).toBe('الأخير'));
    expect(screen.getByText(w.done)).toBeTruthy();
    expect(screen.queryByTestId('tour-skip')).toBeNull();
    expect(done).not.toHaveBeenCalled();
    await press('tour-next');
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('is left by «تخطٍّ», and ends by itself where nothing can be found', async () => {
    const done = jest.fn();
    const view = await renderWithApp(<Tour steps={steps} onDone={done} />);
    await waitFor(() => expect(screen.getByTestId('tour-skip')).toBeTruthy());
    await press('tour-skip');
    expect(done).toHaveBeenCalledTimes(1);
    await view.unmount();
    const none = jest.fn();
    await renderWithApp(<Tour steps={[steps[1], steps[1]]} onDone={none} />);
    await waitFor(() => expect(none).toHaveBeenCalled());
    expect(screen.queryByTestId('tour-card')).toBeNull();
  });
});

describe('the walk in the app', () => {
  it('comes once on home by itself, stop by stop, and is not shown again', async () => {
    found(true);
    const { services } = await renderWithApp(shell, { settings: { ...ALL_SHOWN, tourSeen: false } });
    expect(screen.queryByTestId('tour')).toBeNull();
    await wait(TOUR_AFTER_MS + 80);
    await waitFor(() => expect(screen.getByTestId('tour-title').props.children).toBe('بريد درع المسلم'));
    expect(screen.getByTestId('tour-count').props.children).toBe('١ من ٢٤');
    const next = async (title: string) => {
      await press('tour-next');
      await waitFor(() => expect(screen.getByTestId('tour-title').props.children).toBe(title), { timeout: 3000 });
    };
    for (const title of ['اكتشف درع المسلم', 'بطاقات الرئيسية', 'مواقيت اليوم', 'المصحف المعلّم', 'الأربعون النووية', 'الأذكار', 'القرآن الكريم', 'المسبحة', 'حصن المسلم', 'المزيد']) await next(title);
    expect(screen.getByTestId('tour-text').props.children).toBe(w.stops.more);
    expect(screen.queryByTestId('more-sheet')).toBeNull();
    // «وكمان تفتح المزيد»: it opens, and every page in it that is open has its stop, in the menu's order.
    await next('ورد الختمة');
    expect(screen.getByTestId('more-sheet')).toBeTruthy();
    for (const title of ['الأحاديث', 'رياض الصالحين', 'المكتبة الإسلامية', 'طالب العلم', 'الأكاديميات والمسابقات', 'صوتيات إسلامية', 'طلب نشر كتاب', 'التقويم', 'القبلة', 'الإحصائيات', 'مكتبة المواقع الإسلامية', 'الإعدادات']) await next(title);
    expect(screen.getByTestId('tour-count').props.children).toBe('٢٤ من ٢٤');
    expect(screen.getByText(w.done)).toBeTruthy();
    await press('tour-next');
    await waitFor(() => expect(screen.queryByTestId('tour')).toBeNull());
    expect(screen.queryByTestId('more-sheet')).toBeNull();
    expect(saved(services as never).some((s) => s.tourSeen)).toBe(true);
    await wait(TOUR_AFTER_MS + 80);
    expect(screen.queryByTestId('tour')).toBeNull();
  });

  it('never comes over a new install’s first pages, nor to who has seen it; «المزيد» brings it back', async () => {
    found(true);
    await renderWithApp(shell);
    await wait(TOUR_AFTER_MS + 80);
    expect(screen.queryByTestId('tour')).toBeNull();
    await press('tab-more');
    await press('more-tour');
    await wait(TOUR_AGAIN_MS + 80);
    await waitFor(() => expect(screen.getByTestId('tour-title').props.children).toBe('بريد درع المسلم'));
    await press('tour-skip');
    await waitFor(() => expect(screen.queryByTestId('tour')).toBeNull());
  });

  it('waits while the app\u2019s opening picture or a forced update is over the shell', async () => {
    found(true);
    const Opening = () => {
      const [over, setOver] = useState(true);
      return <><AppShell covered={over} onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} /><Pressable testID="opening-ends" onPress={() => setOver(false)} /></>;
    };
    await renderWithApp(<Opening />, { settings: { ...ALL_SHOWN, tourSeen: false } });
    await wait(TOUR_AFTER_MS + 80);
    expect(screen.queryByTestId('tour')).toBeNull();
    await press('opening-ends');
    await wait(TOUR_AFTER_MS + 80);
    await waitFor(() => expect(screen.getByTestId('tour-title')).toBeTruthy());
  });

  it('ends by itself, and for good, on a screen where none of its places answers', async () => {
    found(false);
    const { services } = await renderWithApp(shell, { settings: { ...ALL_SHOWN, tourSeen: false } });
    await wait(TOUR_AFTER_MS + 80);
    await waitFor(() => expect(saved(services as never).some((s) => s.tourSeen)).toBe(true), { timeout: 4000 });
    expect(screen.queryByTestId('tour-card')).toBeNull();
  });

  it('points at the lamp the first time the azkar are opened after it, once', async () => {
    found(true);
    const { services } = await renderWithApp(<AzkarScreen initialKind="m" />, { settings: { ...ALL_SHOWN, tourLamp: false } });
    await wait(LAMP_TOUR_AFTER_MS + 80);
    await waitFor(() => expect(screen.getByTestId('tour-title').props.children).toBe('وضع التركيز'));
    expect(screen.getByTestId('tour-text').props.children).toBe(w.stops.lamp);
    expect(screen.getByTestId('tour-count').props.children).toBe('١ من ١');
    await press('tour-next');
    await waitFor(() => expect(screen.queryByTestId('tour')).toBeNull());
    expect(saved(services as never).some((s) => s.tourLamp)).toBe(true);
  });

  it('does not point at the lamp before the walk on home, nor twice', async () => {
    found(true);
    const view = await renderWithApp(<AzkarScreen initialKind="m" />, { settings: { ...ALL_SHOWN, tourSeen: false, tourLamp: false } });
    await wait(LAMP_TOUR_AFTER_MS + 80);
    expect(screen.queryByTestId('tour')).toBeNull();
    await view.unmount();
    await renderWithApp(<AzkarScreen initialKind="m" />);
    await wait(LAMP_TOUR_AFTER_MS + 80);
    expect(screen.queryByTestId('tour')).toBeNull();
  });
});

describe('a place of the tour that is off the page', () => {
  it('is brought to the middle of it, and one that cannot be is passed over', async () => {
    let y = 1400;
    let at = 0;
    const to = jest.fn((v: number) => ((y -= v - at), void (at = v)));
    jest.spyOn(spots, 'measureNode').mockResolvedValue({ x: 0, y: 100, w: 360, h: 500 });
    jest.spyOn(spots, 'measureSpot').mockImplementation(async () => ({ x: 10, y, w: 300, h: 100 }));
    const gone = scroller('t', { node: () => null, at: () => at, to });
    expect(await reveal('x', 't')).toEqual({ x: 10, y: 300, w: 300, h: 100 });
    expect(to).toHaveBeenCalledWith(1100);
    // Already in view: nothing moves.
    await reveal('x', 't');
    expect(to).toHaveBeenCalledTimes(1);
    toTop('t');
    expect(to).toHaveBeenLastCalledWith(0);
    to.mockImplementation(() => undefined);
    expect(await reveal('x', 't')).toBeNull();
    gone();
  });
});

describe('«اكتشف درع المسلم»', () => {
  it('opens from the icon under the place’s name, and ticks what is opened from it', async () => {
    const { services } = await renderWithApp(shell);
    expect(within(screen.getByTestId('home-discover-left')).getByText('١٠')).toBeTruthy();
    await press('home-discover');
    await waitFor(() => expect(screen.getByTestId('discover-sheet')).toBeTruthy());
    expect(screen.getByTestId('discover-count').props.children).toBe('٠ من ١٠');
    for (const d of DISCOVERIES) expect(screen.getByTestId(`discover-${d}`)).toBeTruthy();
    expect(screen.getByText(w.items.library)).toBeTruthy();
    await press('discover-stats');
    await waitFor(() => expect(screen.getByTestId('stats-screen')).toBeTruthy());
    expect(saved(services as never).pop()?.discovered).toEqual(['stats']);
    await press('tab-home');
    await waitFor(() => expect(within(screen.getByTestId('home-discover-left')).getByText('٩')).toBeTruthy());
    await press('home-discover');
    await waitFor(() => expect(screen.getByTestId('discover-stats-found')).toBeTruthy());
    expect(screen.getByTestId('discover-count').props.children).toBe('١ من ١٠');
    // Opened again, it stays ticked once.
    await press('discover-stats');
    expect(saved(services as never).pop()?.discovered).toEqual(['stats']);
  });

  it('loses its number when everything has been opened, and stays', async () => {
    await renderWithApp(shell, { settings: { ...ALL_SHOWN, discovered: [...DISCOVERIES] } });
    expect(screen.getByTestId('home-discover')).toBeTruthy();
    expect(screen.queryByTestId('home-discover-left')).toBeNull();
    expect(screen.getByTestId('home-discover').props.accessibilityLabel).toBe('اكتشف درع المسلم');
  });
});
