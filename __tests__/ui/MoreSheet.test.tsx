/**
 * «المزيد» design «أ» (Mohamed, 21 Dec): sections, a floating search that filters,
 * the wave at four times the board's pace, and stillness under reduced motion.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';
import { KNOWN_MS, MoreSheet, PACE, WAVE_MS, columnsFor, foldForSearch, listRoom, moreSections, type MoreItem, type MoreGroup } from '../../src/ui/components/MoreSheet';
import { clipNews } from '../../src/services/clipNews';
import { AppShell, MORE_AGAIN_MS } from '../../src/ui/AppShell';
import * as motion from '../../src/ui/motion';
import { LATE_MS } from '../../src/ui/motion';
import { tokensFor } from '../../src/ui/theme';
import { ar } from '../../src/i18n/strings.ar';
import { renderWithApp } from '../helpers';

const tokens = tokensFor('emerald', 'light');
const item = (key: string, label: string, group: MoreGroup, onPress = jest.fn()): MoreItem => ({ key, label, icon: 'stats', group, selected: false, onPress });
const NINE: MoreItem[] = [
  item('wird', 'ورد الختمة', 'reading'),
  item('hadith', 'الأحاديث', 'reading'),
  item('riyadh', 'رياض الصالحين', 'reading'),
  item('calendar', 'التقويم', 'tools'),
  item('qibla', 'القبلة', 'tools'),
  item('stats', 'الإحصائيات', 'tools'),
  item('about', 'عن التطبيق', 'app'),
  item('share', 'مشاركة التطبيق', 'app'),
  item('settings', 'الإعدادات', 'app'),
];
const sheet = (items: MoreItem[] = NINE, extra: Partial<React.ComponentProps<typeof MoreSheet>> = {}) => (
  <MoreSheet items={items} labels={ar.more} onClose={jest.fn()} tokens={tokens} rtl {...extra} />
);
const shownKeys = () => screen.getAllByTestId(/^more-[a-z]+$/).map((n) => n.props.testID as string).filter((k) => k !== 'more-sheet');

afterEach(() => jest.restoreAllMocks());

describe('«المزيد» sections', () => {
  it('groups the items three by three: reading, tools, the app (Mohamed, 21 Dec)', async () => {
    await render(sheet());
    await act(async () => undefined);
    for (const title of ['القراءة', 'الأدوات', 'التطبيق']) expect(screen.getByText(title)).toBeTruthy();
    expect(shownKeys()).toEqual(['more-wird', 'more-hadith', 'more-riyadh', 'more-calendar', 'more-qibla', 'more-stats', 'more-about', 'more-share', 'more-settings']);
    expect(moreSections(NINE).map((s) => [s.key, s.items.length])).toEqual([['reading', 3], ['tools', 3], ['app', 3]]);
  });

  it('leaves out a section with nothing in it', () => {
    expect(moreSections(NINE.filter((it) => it.group !== 'tools')).map((s) => s.key)).toEqual(['reading', 'app']);
  });

  it('dims what is not open yet under «قريبًا», and a tap on it does nothing (Mohamed, 27 Dec: «مرقوم»)', async () => {
    const onPress = jest.fn();
    await render(sheet([...NINE, { ...item('marqoom', ar.marqoom.title, 'programs', onPress), art: <></>, soon: ar.marqoom.soon }]));
    await act(async () => undefined);
    expect(screen.getByTestId('more-marqoom-soon')).toHaveTextContent('قريبًا');
    const tile = screen.getByTestId('more-marqoom');
    expect(tile.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    await act(async () => {
      fireEvent.press(tile);
    });
    expect(onPress).not.toHaveBeenCalled();
  });

  it('gives a drawing the same box as the line icons, so the labels are level', async () => {
    await render(sheet([{ ...NINE[0]!, art: <></> }, ...NINE.slice(1)]));
    await act(async () => undefined);
    expect([screen.getByTestId('more-wird-art').props.style].flat(Infinity)).toEqual(expect.arrayContaining([expect.objectContaining({ height: 34 })]));
  });
});

describe('«المزيد» search', () => {
  it('takes no room until opened, then filters as one types and closes clean', async () => {
    await render(sheet());
    await act(async () => undefined);
    expect(screen.queryByTestId('more-search-input')).toBeNull();
    await act(async () => {
      fireEvent.press(screen.getByTestId('more-search-toggle'));
    });
    const input = screen.getByTestId('more-search-input');
    await act(async () => {
      fireEvent.changeText(input, 'الاحاديث'); // typed without the hamza: still found
    });
    expect(shownKeys()).toEqual(['more-hadith']);
    expect(screen.queryByText('الأدوات')).toBeNull();
    expect(screen.getByText('القراءة')).toBeTruthy();
    await act(async () => {
      fireEvent.changeText(input, 'لا شيء');
    });
    expect(screen.getByTestId('more-no-match')).toBeTruthy();
    expect(screen.getByText('لا قسم بهذا الاسم')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByTestId('more-search-toggle'));
    });
    expect(screen.queryByTestId('more-search-input')).toBeNull();
    expect(screen.queryByTestId('more-no-match')).toBeNull();
    expect(shownKeys()).toHaveLength(NINE.length);
  });

  it('folds marks, alif forms, ta marbuta and case', () => {
    expect(foldForSearch('الإحصائيّات')).toBe(foldForSearch('الاحصائيات'));
    expect(foldForSearch('القِبلة')).toBe('القبله');
    expect(foldForSearch(' Stats ')).toBe('stats');
  });
});

describe('«المزيد» size', () => {
  it('never grows past the page onto the header, and the open search row takes its share', () => {
    // A small phone with large text: the page under the header is 394 high.
    expect(listRoom(568, 394, false)).toBe(356); // 394 - 38
    expect(listRoom(568, 394, true)).toBe(306); // 394 - 38 - 50
    expect(listRoom(568, 300, false)).toBe(262); // a taller header leaves less
    expect(listRoom(800, 700, false)).toBe(560); // 70% of a tall screen
    // Before the page is measured, a guess from the screen.
    expect(listRoom(568, 0, true)).toBe(278);
  });

  it('leaves the first title as it is when its row has room for the search button', async () => {
    await render(sheet());
    const firstTitle = screen.getByText(ar.more.sections.reading);
    expect([firstTitle.props.style].flat(Infinity)).not.toEqual(expect.arrayContaining([expect.objectContaining({ minHeight: 44 })]));
  });

  it('puts four to a row unless a word is wider than a quarter of the panel, then three', () => {
    // 296-wide panel on a 320 phone: a quarter holds 66.5 after the padding.
    expect(columnsFor(296, 60)).toBe(4);
    expect(columnsFor(296, 87)).toBe(3); // «Einstellungen» with large text
    expect(columnsFor(388, 87)).toBe(4); // the same word on a 412 phone
    expect(columnsFor(0, 87)).toBe(4); // not measured yet
  });

  it('measures the words of the labels and drops to three columns when one does not fit', async () => {
    await render(sheet([...NINE.slice(0, 8), item('settings', 'Einstellungen', 'app')]));
    await act(async () => {
      fireEvent(screen.getByTestId('more-sheet'), 'layout', { nativeEvent: { layout: { width: 296, height: 300 } } });
      fireEvent(screen.getByTestId('more-word:Einstellungen', { includeHiddenElements: true }), 'layout', { nativeEvent: { layout: { width: 87, height: 18 } } });
    });
    const cellWidth = (key: string) => {
      for (let n = screen.getByTestId(`more-${key}`).parent; n; n = n.parent) {
        const w = [n.props.style].flat(Infinity).find((st: { width?: string } | null) => st && typeof st.width === 'string');
        if (w) return w.width;
      }
      return undefined;
    };
    expect(cellWidth('settings')).toBe('33.333%');
    expect(cellWidth('wird')).toBe('33.333%');
    // Three to a row fill the first one, under the floating search button: its title grows to the button's height.
    const firstTitle = screen.getByText(ar.more.sections.reading);
    expect([firstTitle.props.style].flat(Infinity)).toEqual(expect.arrayContaining([expect.objectContaining({ minHeight: 44 })]));
  });

  it('fades the last row out while more sits below, and drops the fade once scrolled to the end', async () => {
    await render(sheet());
    const list = screen.getByTestId('more-sheet-list');
    expect(screen.queryByTestId('more-sheet-fade')).toBeNull();
    await act(async () => {
      fireEvent(list, 'layout', { nativeEvent: { layout: { width: 300, height: 200 } } });
      fireEvent(list, 'contentSizeChange', 300, 320);
    });
    expect(screen.getByTestId('more-sheet-fade')).toBeTruthy();
    await act(async () => fireEvent.scroll(list, { nativeEvent: { contentOffset: { y: 120 }, contentSize: { width: 300, height: 320 }, layoutMeasurement: { width: 300, height: 200 } } }));
    expect(screen.queryByTestId('more-sheet-fade')).toBeNull();
  });
});

describe('«المزيد» motion', () => {
  it('rises and waves in on the native driver at two and a half times the board pace, and answers taps at once', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const timing = jest.spyOn(Animated, 'timing');
    const onWird = jest.fn();
    const view = await render(sheet([item('wird', 'ورد الختمة', 'reading', onWird), ...NINE.slice(1)]));
    const calls = timing.mock.calls.map(([, cfg]) => cfg);
    expect(calls.length).toBeGreaterThanOrEqual(NINE.length + 2);
    expect(calls.every((cfg) => cfg.useNativeDriver)).toBe(true);
    expect(PACE).toBe(2.5);
    expect(Math.max(...calls.map((cfg) => (cfg.duration ?? 0) + (cfg.delay ?? 0)))).toBeLessThanOrEqual(900);
    // The wave is still playing: the first icon is tappable all the same.
    await fireEvent.press(screen.getByTestId('more-wird'));
    expect(onWird).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) as { opacity?: unknown; transform?: unknown };

  it('is seen from the first moment, whatever becomes of its motion (Mohamed, 1 Jan: sometimes the menu did not come)', async () => {
    jest.useFakeTimers();
    try {
      // The phone never says whether motion is reduced, and the motion it is given never runs nor ends.
      jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockReturnValue(new Promise(() => undefined));
      jest.spyOn(motion, 'reducedMotion').mockReturnValue(null);
      const start = jest.fn();
      jest.spyOn(Animated, 'parallel').mockReturnValue({ start, stop: jest.fn(), reset: jest.fn() } as never);
      await render(sheet());
      // The panel has no fading of its own: it cannot be open and unseen. Its tiles come in out of nothing, one after another.
      expect(styleOf('more-sheet').opacity).toBeUndefined();
      for (const t of screen.getAllByTestId(/^more-tile-/)) expect(StyleSheet.flatten(t.props.style).opacity).toBe(0);
      expect(start).not.toHaveBeenCalled();
      await act(async () => void jest.advanceTimersByTime(KNOWN_MS + 5));
      expect(start).toHaveBeenCalledTimes(1);
      // Its end never comes: the clock puts everything in its place.
      await act(async () => void jest.advanceTimersByTime(WAVE_MS + LATE_MS + 5));
      expect(styleOf('more-sheet')).toMatchObject({ opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] });
      for (const t of screen.getAllByTestId(/^more-tile-/)) expect(StyleSheet.flatten(t.props.style)).toMatchObject({ opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] });
      expect(shownKeys()).toHaveLength(NINE.length);
    } finally {
      jest.useRealTimers();
    }
  });

  it('begins its wave with its own drawing when the phone has already said how it wants motion (Mohamed, 2 Jan: it stood empty)', async () => {
    jest.spyOn(motion, 'reducedMotion').mockReturnValue(false);
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockReturnValue(new Promise(() => undefined));
    const start = jest.fn();
    jest.spyOn(Animated, 'parallel').mockReturnValue({ start, stop: jest.fn(), reset: jest.fn() } as never);
    await render(sheet());
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('is never left empty: a wave cut short, or one that ended, leaves each tile and title in its place (Mohamed, 2 Jan)', async () => {
    for (const finished of [false, true]) {
      jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
      let end: ((x: { finished: boolean }) => void) | undefined;
      jest.spyOn(Animated, 'parallel').mockReturnValue({ start: (f: typeof end) => { end = f; }, stop: jest.fn(), reset: jest.fn() } as never);
      const { unmount } = await render(sheet());
      await act(async () => undefined);
      await act(async () => end!({ finished }));
      for (const t of screen.getAllByTestId(/^more-tile-/)) expect(StyleSheet.flatten(t.props.style)).toMatchObject({ opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] });
      for (const title of ['القراءة', 'الأدوات', 'التطبيق']) expect(StyleSheet.flatten(screen.getByText(title).props.style).opacity).toBe(1);
      await unmount();
      jest.restoreAllMocks();
    }
  });

  it('opens on a press, a hurried second press keeps it open, and a later one closes it', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    let now = Date.now();
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    const more = () => fireEvent.press(screen.getByTestId('tab-more'));
    await more();
    expect(screen.getByTestId('more-sheet')).toBeTruthy();
    now += MORE_AGAIN_MS - 100;
    await more();
    expect(screen.getByTestId('more-sheet')).toBeTruthy();
    now += 200;
    await more();
    expect(screen.queryByTestId('more-sheet')).toBeNull();
    // Again and again: every press after a close opens it.
    for (let k = 0; k < 5; k++) {
      now += MORE_AGAIN_MS + 50;
      await more();
      expect(screen.getByTestId('more-sheet')).toBeTruthy();
      now += MORE_AGAIN_MS + 50;
      await more();
      expect(screen.queryByTestId('more-sheet')).toBeNull();
    }
  });

  it('does not move under reduced motion: everything shows at once', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await render(sheet());
    await act(async () => undefined);
    const timing = jest.spyOn(Animated, 'timing');
    await act(async () => {
      fireEvent.press(screen.getByTestId('more-search-toggle'));
    });
    // Even the search row opens without a motion.
    expect(timing).not.toHaveBeenCalled();
    expect(shownKeys()).toHaveLength(NINE.length);
  });

  it('says how many clips are new on «صوتيات إسلامية», until the page is opened (Mohamed, 2 Jan)', async () => {
    const number = jest.spyOn(clipNews, 'get').mockReturnValue(3);
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await fireEvent.press(await screen.findByTestId('tab-more'));
    expect(within(await screen.findByTestId('more-clips-badge')).getByText('٣')).toBeTruthy();
    number.mockRestore();
  });
});
