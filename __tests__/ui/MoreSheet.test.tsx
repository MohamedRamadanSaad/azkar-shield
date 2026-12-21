/**
 * «المزيد» design «أ» (Mohamed, 21 Dec): sections, a floating search that filters,
 * the wave at four times the board's pace, and stillness under reduced motion.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated } from 'react-native';
import { MoreSheet, MERGE_UNTIL, PACE, columnsFor, foldForSearch, listRoom, moreSections, type MoreItem, type MoreGroup } from '../../src/ui/components/MoreSheet';
import { tokensFor } from '../../src/ui/theme';
import { ar } from '../../src/i18n/strings.ar';

const tokens = tokensFor('emerald', 'light');
const item = (key: string, label: string, group: MoreGroup, onPress = jest.fn()): MoreItem => ({ key, label, icon: 'stats', group, selected: false, onPress });
const NINE: MoreItem[] = [
  item('wird', 'ورد الختمة', 'ibada'),
  item('hadith', 'الأحاديث', 'ilm'),
  item('riyadh', 'رياض الصالحين', 'ilm'),
  item('calendar', 'التقويم', 'ibada'),
  item('qibla', 'القبلة', 'ibada'),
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
  it('groups the items in reading order, tools and the app together up to ten items', async () => {
    await render(sheet());
    await act(async () => undefined);
    expect(screen.getByText('العبادة')).toBeTruthy();
    expect(screen.getByText('القراءة والعلم')).toBeTruthy();
    expect(screen.getByText('الأدوات والتطبيق')).toBeTruthy();
    expect(screen.queryByText('الأدوات')).toBeNull();
    expect(shownKeys()).toEqual(['more-wird', 'more-calendar', 'more-qibla', 'more-hadith', 'more-riyadh', 'more-stats', 'more-about', 'more-share', 'more-settings']);
  });

  it('splits the tools from the app past ten items', () => {
    const many = [...NINE, item('a', 'أ', 'tools'), item('b', 'ب', 'app')];
    expect(many.length).toBeGreaterThan(MERGE_UNTIL);
    expect(moreSections(many).map((s) => s.key)).toEqual(['ibada', 'ilm', 'tools', 'app']);
    expect(moreSections(NINE).map((s) => s.key)).toEqual(['ibada', 'ilm', 'toolsApp']);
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
    expect(screen.queryByText('العبادة')).toBeNull();
    expect(screen.getByText('القراءة والعلم')).toBeTruthy();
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
    expect(listRoom(568, 394, false)).toBe(341); // 60% of the screen is the tighter bound
    expect(listRoom(568, 394, true)).toBe(306); // 394 - 38 - 50
    expect(listRoom(568, 300, false)).toBe(262); // a taller header leaves less
    // Before the page is measured, a guess from the screen.
    expect(listRoom(568, 0, true)).toBe(278);
  });

  it('leaves the first title as it is when its row has room for the search button', async () => {
    await render(sheet());
    const firstTitle = screen.getByText(ar.more.sections.ibada);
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
    const firstTitle = screen.getByText(ar.more.sections.ibada);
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
  it('rises and waves in on the native driver at four times the board pace, and answers taps at once', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const timing = jest.spyOn(Animated, 'timing');
    const onWird = jest.fn();
    const view = await render(sheet([item('wird', 'ورد الختمة', 'ibada', onWird), ...NINE.slice(1)]));
    const calls = timing.mock.calls.map(([, cfg]) => cfg);
    expect(calls.length).toBeGreaterThanOrEqual(NINE.length + 2);
    expect(calls.every((cfg) => cfg.useNativeDriver)).toBe(true);
    expect(PACE).toBe(4);
    expect(Math.max(...calls.map((cfg) => (cfg.duration ?? 0) + (cfg.delay ?? 0)))).toBeGreaterThanOrEqual(1400);
    // The wave is still playing: the first icon is tappable all the same.
    await fireEvent.press(screen.getByTestId('more-wird'));
    expect(onWird).toHaveBeenCalledTimes(1);
    view.unmount();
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
});
