/**
 * 4 Dec (Mohamed): search the ayahs from the index and from inside the mushaf, the sura
 * list as in the printed indexes (starred number, Makki/Madani, page), and five mushaf
 * looks: the Complex's green, Madinah blue, Al-Aqsa red, Egyptian, and no frame.
 */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { FlatList, StyleSheet } from 'react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { SURAS } from '../../src/data/quranMeta';
import { MUSHAF_LOOKS, cleanQuran } from '../../src/domain/quranSettings';
import { isWordQuery, searchAyat } from '../../src/domain/quranSearch';
import { memoryQuran } from '../../src/services/quranText';
import { mushafColors, PAPERS } from '../../src/ui/mushaf/mushafArt';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import { QuranScreen, suraRowHeight } from '../../src/ui/screens/QuranScreen';
import { renderWithApp } from '../helpers';
import sample from '../../scripts/quran/sample.json';

const quran = memoryQuran(sample as never);
const fatiha = (aya: number) => SURAS[0].start + aya - 1;

describe('البحث في الآيات', () => {
  it('a word of two letters or more is a word search; digits and one letter are not', () => {
    expect(isWordQuery('الحمد')).toBe(true);
    expect(isWordQuery('١٤٤')).toBe(false);
    expect(isWordQuery('ب')).toBe(false);
  });

  it('finds the ayahs holding the folded word, in mushaf order, with the page', async () => {
    const r = await searchAyat(quran, 'الحمد');
    expect(r.hits.length).toBeGreaterThan(0);
    expect(r.hits[0]).toMatchObject({ g: fatiha(2), sura: 1, aya: 2, page: 1 });
    expect(r.hits.map((h) => h.g)).toEqual([...r.hits.map((h) => h.g)].sort((a, b) => a - b));
    expect((await searchAyat(quran, 'كلمةغيرموجودة')).hits).toEqual([]);
  });

  it('the index lists the hits under the search box and opens the ayah marked', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<QuranScreen onOpen={onOpen} />);
    await fireEvent.press(await screen.findByTestId('quran-search-open'));
    await fireEvent.press(screen.getByTestId('quran-find-ayat'));
    await fireEvent.changeText(await screen.findByTestId('quran-search'), 'الرحمن');
    const hit = await screen.findByTestId(`ayah-search-hit-${fatiha(1)}`);
    expect(within(hit).getByText('صفحة ١')).toBeTruthy();
    await fireEvent.press(hit);
    expect(onOpen).toHaveBeenLastCalledWith({ at: fatiha(1), mark: true });
  });

  it('the mushaf has a search button; a hit opens its page with the ayah marked', async () => {
    await renderWithApp(<MushafScreen onBack={() => undefined} at={SURAS[1].start} />);
    await fireEvent.press(await screen.findByTestId('mushaf-search'));
    await fireEvent.changeText(await screen.findByTestId('mushaf-search-input'), 'العالمين');
    await fireEvent.press(await screen.findByTestId(`mushaf-search-hit-${fatiha(2)}`));
    await waitFor(() => expect(screen.getByTestId('mushaf-sura').props.children).toBe('سورة الفاتحة'));
    expect(screen.queryByTestId('mushaf-search-input')).toBeNull();
  });
});

describe('قائمة السور', () => {
  it('shows the starred number, the name, Makki or Madani with the ayah count, the page, and a pick link', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<QuranScreen onOpen={onOpen} />);
    const row = await screen.findByTestId('quran-sura-2');
    const words = within(row).queryAllByText(/./).map((n) => n.props.children);
    expect(words).toEqual(['٢', 'البقرة', 'مدنية، ٢٨٦ آية', 'صفحة ٢', 'اختيار آية']);
    expect(within(await screen.findByTestId('quran-sura-1')).getByText('مكية، ٧ آيات')).toBeTruthy();
    await fireEvent.press(row);
    expect(onOpen).toHaveBeenLastCalledWith({ at: SURAS[1].start });
    await fireEvent.press(screen.getByTestId('quran-sura-pick-2'));
    expect(await screen.findByTestId('ayah-pick')).toBeTruthy();
  });
});

describe('أشكال المصحف الخمسة', () => {
  it('the setting keeps any of the five and falls back to no frame', () => {
    for (const k of MUSHAF_LOOKS) expect(cleanQuran({ look: k }).look).toBe(k);
    expect(cleanQuran({ look: 'pink' }).look).toBe('plain');
  });

  it('each look has its own frame colour by day and by night, and the plain look no frame colour change', () => {
    const day = MUSHAF_LOOKS.map((k) => mushafColors(k, false).green);
    expect(new Set(day).size).toBe(5);
    expect(mushafColors('blue', false).green).toBe('#1F4F7A');
    expect(mushafColors('red', false).green).toBe('#8E2B1E');
    // The paper is chosen apart (Mohamed, 20 Dec): yellow by default in every look.
    expect(mushafColors('egypt', false).page).toBe(PAPERS.yellow.page);
    expect(mushafColors('blue', true).bg).not.toBe(mushafColors('blue', false).bg);
  });

  it('the options sheet offers the five and saves the choice', async () => {
    const { services } = await renderWithApp(<MushafScreen onBack={() => undefined} at={SURAS[1].start} />);
    await fireEvent.press(await screen.findByTestId('mushaf-options'));
    for (const k of MUSHAF_LOOKS) expect(await screen.findByTestId(`look-${k}`)).toBeTruthy();
    expect(screen.getByTestId('look-blue').props.accessibilityLabel).toBe('مصحف المدينة');
    await fireEvent.press(screen.getByTestId('look-red'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ quran: expect.objectContaining({ look: 'red' }) })));
    expect(screen.getByTestId('look-red').props.accessibilityState).toEqual({ selected: true });
  });
});

describe('the sura list after reading', () => {
  it('opens laid out at the sura being read, with no scroll to watch', async () => {
    jest.useFakeTimers();
    const spy = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => undefined);
    // Page 300 is in al-Kahf (18): the list starts two rows above it, every row the same height.
    await renderWithApp(<QuranScreen onOpen={jest.fn()} />, { settings: { ...DEFAULT_SETTINGS, quran: { ...DEFAULT_SETTINGS.quran, page: 300 } } });
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    const list = screen.getByTestId('quran-index');
    expect(list.props.initialScrollIndex).toBe(15);
    const h = list.props.getItemLayout(null, 0).length;
    expect([suraRowHeight(1), suraRowHeight(2)]).toContain(h);
    expect(list.props.getItemLayout(null, 17)).toEqual({ length: h, offset: h * 17, index: 17 });
    // Each row is drawn at that height, so the layout the list was told is the one on screen.
    expect(StyleSheet.flatten(screen.getByTestId('quran-sura-18').props.style).height).toBe(h);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    jest.useRealTimers();
  });

  it('marks the sura being read in the list', async () => {
    await renderWithApp(<QuranScreen onOpen={jest.fn()} />, { settings: { ...DEFAULT_SETTINGS, quran: { ...DEFAULT_SETTINGS.quran, page: 10 } } });
    expect(screen.getByTestId('quran-sura-2').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('quran-sura-1').props.accessibilityState.selected).toBe(false);
  });
});
