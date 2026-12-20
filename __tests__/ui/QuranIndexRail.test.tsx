/**
 * 15 Dec (Mohamed, design ج): the sura index with a 1–30 juz rail and a floating «أكمل القراءة»;
 * the mushaf's riwaya as a small button beside the listen button; the search asking where to
 * look («سور / آيات / صفحة»); رياض الصالحين's header like حصن المسلم; and drawings that sit on
 * the same side on the phone and in the web preview.
 */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { FlatList, Platform, StyleSheet } from 'react-native';
import { SURAS } from '../../src/data/quranMeta';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { findSuras, juzOfAyah, toNumber } from '../../src/domain/suraFind';
import { JUZ_STARTS } from '../../src/data/quranMeta';
import { QuranStarIcon } from '../../src/ui/components/ColorIcons';
import { QURAN_ICON_STAR, QURAN_ICON_WORDS } from '../../src/ui/components/quranIconPaths';
import { TeachTile } from '../../src/ui/components/HomeTiles';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import { QuranScreen } from '../../src/ui/screens/QuranScreen';
import { RiyadhScreen } from '../../src/ui/screens/RiyadhScreen';
import { atEnd, physicalLeft } from '../../src/ui/sides';
import { at, renderWithApp } from '../helpers';

const withPage = (page: number) => ({ settings: { ...DEFAULT_SETTINGS, quran: { ...DEFAULT_SETTINGS.quran, page } } });

describe('finding a sura', () => {
  it('reads Arabic and Western digits, and matches a name without its article or marks', () => {
    expect(toNumber('١٨')).toBe(18);
    expect(toNumber(' 18 ')).toBe(18);
    expect(toNumber('١٨ب')).toBeNull();
    expect(findSuras('الكهف').map((s) => s.n)).toEqual([18]);
    expect(findSuras('كهف').map((s) => s.n)).toEqual([18]);
    expect(findSuras('Al-Kahf').map((s) => s.n)).toEqual([18]);
    expect(findSuras('١١٤').map((s) => s.n)).toEqual([114]);
    expect(findSuras('٢٠٠')).toEqual([]);
    expect(findSuras('').length).toBe(114);
  });

  it('knows the juz a sura begins in', () => {
    expect(juzOfAyah(JUZ_STARTS, SURAS[0].start)).toBe(1);
    expect(juzOfAyah(JUZ_STARTS, SURAS[17].start)).toBe(15); // al-Kahf
    expect(juzOfAyah(JUZ_STARTS, SURAS[77].start)).toBe(30); // an-Naba
  });
});

describe('the juz rail', () => {
  const rail = async (height = 300) => {
    const r = await screen.findByTestId('quran-rail');
    await act(async () => {
      fireEvent(r, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 26, height } } });
    });
    return r;
  };
  const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

  it('writes all 30 numbers when they fit, else every second one and the juz in view', async () => {
    await renderWithApp(<QuranScreen onOpen={jest.fn()} />, withPage(300));
    let r = await rail(600);
    for (let j = 1; j <= 30; j++) expect(within(r).queryByText(ar(j))).toBeTruthy();
    r = await rail(300);
    expect(within(r).queryByText(ar(1))).toBeTruthy();
    expect(within(r).queryByText(ar(2))).toBeNull();
    expect(within(r).queryByText(ar(29))).toBeTruthy();
    expect(within(r).queryByText(ar(14))).toBeTruthy(); // in view, though even
    expect(within(r).queryByText(ar(13))).toBeNull(); // too close to it
    r = await rail(150);
    expect(within(r).queryByText(ar(6))).toBeTruthy(); // every fifth: 1, 6, 11 …
    expect(within(r).queryByText(ar(3))).toBeNull();
  });

  it('highlights the juz in view and says what it does', async () => {
    await renderWithApp(<QuranScreen onOpen={jest.fn()} />, withPage(300));
    const r = await rail();
    // The list opens two rows above al-Kahf: an-Nahl (16), which begins in juz 14.
    expect(r.props.accessibilityValue).toEqual({ text: 'الجزء الرابع عشر' });
    expect(r.props.accessibilityLabel).toBe('الانتقال إلى جزء: اضغط على رقمه أو اسحب على الأرقام');
  });

  it('jumps the list to the sura where a juz begins, under the finger, with its name in a bubble', async () => {
    const spy = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => undefined);
    await renderWithApp(<QuranScreen onOpen={jest.fn()} />, withPage(1));
    const r = await rail();
    // 300 high, 10 per juz: y 15 is juz 2, which begins in al-Baqara.
    await act(async () => {
      fireEvent(r, 'responderGrant', { nativeEvent: { locationY: 15, pageY: 15 } });
    });
    expect(spy).toHaveBeenLastCalledWith({ index: 1, animated: false, viewPosition: 0 });
    expect(within(screen.getByTestId('quran-rail-bubble')).getByText('الجزء الثاني')).toBeTruthy();
    // Sliding down to the last juz: an-Naba.
    await act(async () => {
      fireEvent(r, 'responderMove', { nativeEvent: { locationY: 295, pageY: 295 } });
    });
    expect(spy).toHaveBeenLastCalledWith({ index: 77, animated: false, viewPosition: 0 });
    await act(async () => {
      fireEvent(r, 'responderRelease', { nativeEvent: {} });
    });
    expect(screen.queryByTestId('quran-rail-bubble')).toBeNull();
    expect(r.props.accessibilityValue).toEqual({ text: 'الجزء الثلاثون' });
    spy.mockRestore();
  });

  it('is one adjustable control for a screen reader', async () => {
    const spy = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => undefined);
    await renderWithApp(<QuranScreen onOpen={jest.fn()} />, withPage(1));
    const r = await rail();
    expect(r.props.accessibilityRole).toBe('adjustable');
    await act(async () => {
      fireEvent(r, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    });
    expect(spy).toHaveBeenLastCalledWith({ index: 1, animated: false, viewPosition: 0 });
    expect(r.props.accessibilityValue).toEqual({ text: 'الجزء الثاني' });
    spy.mockRestore();
  });

  it('is only beside the suras, not the other tabs or the search', async () => {
    await renderWithApp(<QuranScreen onOpen={jest.fn()} />, withPage(1));
    await fireEvent.press(await screen.findByTestId('quran-tab-juz'));
    expect(screen.queryByTestId('quran-rail')).toBeNull();
    await fireEvent.press(screen.getByTestId('quran-tab-suras'));
    expect(screen.getByTestId('quran-rail')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('quran-search-open'));
    await fireEvent.changeText(screen.getByTestId('quran-search'), 'كهف');
    expect(screen.queryByTestId('quran-rail')).toBeNull();
  });
});

describe('the index header and «أكمل القراءة»', () => {
  it('has one row: the title, search and past readings', async () => {
    await renderWithApp(<QuranScreen onOpen={jest.fn()} />, withPage(1));
    expect(screen.getByRole('header').props.children).toBe('القرآن الكريم');
    expect(screen.getByTestId('quran-search-open').props.accessibilityLabel).toBe('البحث في المصحف');
    expect(screen.queryByTestId('quran-search')).toBeNull();
  });

  it('sits under the sura list, never over a sura, and steps aside while searching and on the other tabs', async () => {
    await renderWithApp(<QuranScreen onOpen={jest.fn()} />, withPage(300));
    expect(StyleSheet.flatten(screen.getByTestId('quran-continue').props.style).position).toBeUndefined();
    await fireEvent.press(screen.getByTestId('quran-tab-juz'));
    expect(screen.queryByTestId('quran-continue')).toBeNull();
    await fireEvent.press(screen.getByTestId('quran-tab-suras'));
    await fireEvent.press(screen.getByTestId('quran-search-open'));
    expect(screen.getByTestId('quran-continue')).toBeTruthy(); // the box is empty yet
    await fireEvent.changeText(screen.getByTestId('quran-search'), 'كهف');
    expect(screen.queryByTestId('quran-continue')).toBeNull();
    // Closing the search empties it and brings the list back.
    await fireEvent.press(screen.getByTestId('quran-search-open'));
    expect(screen.queryByTestId('quran-search')).toBeNull();
    expect(screen.getByTestId('quran-continue')).toBeTruthy();
  });

  it('finds ayahs, a page, and asks for the right thing in the box', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<QuranScreen onOpen={onOpen} />, withPage(1));
    await fireEvent.press(screen.getByTestId('quran-search-open'));
    expect(screen.getByTestId('quran-search').props.placeholder).toBe('اسم السورة أو رقمها');
    await fireEvent.press(screen.getByTestId('quran-find-ayat'));
    expect(screen.getByTestId('quran-search').props.placeholder).toBe('كلمة من الآية');
    await fireEvent.press(screen.getByTestId('quran-find-page'));
    expect(screen.getByTestId('quran-search').props.keyboardType).toBe('number-pad');
    await fireEvent.changeText(screen.getByTestId('quran-search'), '604');
    await fireEvent.press(screen.getByTestId('quran-go-page'));
    expect(onOpen).toHaveBeenLastCalledWith({ page: 604 });
  });

  it('works in English too', async () => {
    await renderWithApp(<QuranScreen onOpen={jest.fn()} />, { settings: { ...DEFAULT_SETTINGS, language: 'en' as const, quran: { ...DEFAULT_SETTINGS.quran, page: 22 } } });
    expect(within(screen.getByTestId('quran-continue')).getByText(/^Continue: .*Baqar.* 142$/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('quran-search-open'));
    expect(within(screen.getByTestId('quran-find')).getByText('Surahs')).toBeTruthy();
  });
});

describe('the mushaf', () => {
  const layout = async () => fireEvent(await screen.findByTestId('mushaf-view'), 'layout', { nativeEvent: { layout: { width: 400, height: 760 } } });

  it('has the riwaya as a small button in the top row, beside the listen button', async () => {
    await renderWithApp(<MushafScreen onBack={jest.fn()} page={3} />);
    await layout();
    const chip = screen.getByTestId('riwaya-chip');
    const row = screen.getByTestId('mushaf-listen').parent!.parent!;
    expect(within(row).getByTestId('riwaya-chip')).toBe(chip);
    expect(within(chip).getByText('حفص')).toBeTruthy();
    expect(chip.props.accessibilityLabel).toBe('الرواية: حفص عن عاصم. تغيير الرواية');
  });

  it('searches suras, ayahs or a page from its search sheet', async () => {
    await renderWithApp(<MushafScreen onBack={jest.fn()} page={3} />);
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-search'));
    // Ayahs are asked first here, as the button's purpose.
    expect(screen.getByTestId('mushaf-find-ayat').props.accessibilityState).toEqual({ checked: true });
    await fireEvent.press(screen.getByTestId('mushaf-find-suras'));
    await fireEvent.changeText(screen.getByTestId('mushaf-search-input'), 'الكهف');
    await fireEvent.press(await screen.findByTestId('mushaf-search-sura-18'));
    // Al-Kahf begins on page 293, under the end of al-Isra.
    await waitFor(() => expect(screen.getByTestId('mushaf-head-sub').props.children).toMatch(/٢٩٣/));
    expect(screen.queryByTestId('mushaf-search-input')).toBeNull();

    await fireEvent.press(screen.getByTestId('mushaf-search'));
    await fireEvent.press(screen.getByTestId('mushaf-find-page'));
    await fireEvent.changeText(screen.getByTestId('mushaf-search-input'), '٧٠٠');
    expect(screen.queryByTestId('mushaf-search-page')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('mushaf-search-input'), '٥٨٢');
    await fireEvent.press(screen.getByTestId('mushaf-search-page'));
    await waitFor(() => expect(screen.getByTestId('mushaf-head-sub').props.children).toMatch(/٥٨٢/));
  });
});

describe('رياض الصالحين header', () => {
  it('is one row like حصن المسلم: search, favourites and notes as tiles, the title naming the list', async () => {
    await renderWithApp(<RiyadhScreen onOpen={jest.fn()} onBook={jest.fn()} onMenu={jest.fn()} />, { now: at(13) });
    expect(screen.getByRole('header').props.children).toBe('رياض الصالحين');
    expect(screen.queryByTestId('riyadh-search')).toBeNull();
    // The book's description and the commentary note sit under the list, not over it.
    expect(screen.getByTestId('riyadh-caveat')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('riyadh-tab-fav'));
    expect(screen.getByRole('header').props.children).toBe('المفضلة (٠)');
    expect(screen.queryByTestId('riyadh-caveat')).toBeNull();
    await fireEvent.press(screen.getByTestId('riyadh-tab-notes'));
    expect(screen.getByRole('header').props.children).toBe('ملاحظاتي (٠)');
    // No export or import of notes (Mohamed, 17 Dec: not asked for).
    expect(screen.queryByTestId('riyadh-export')).toBeNull();
    await fireEvent.press(screen.getByTestId('riyadh-tab-notes'));
    expect(screen.getByRole('header').props.children).toBe('رياض الصالحين');
  });

  it('opens the book’s contents from its menu tile', async () => {
    const onMenu = jest.fn();
    await renderWithApp(<RiyadhScreen onOpen={jest.fn()} onBook={jest.fn()} onMenu={onMenu} />, { now: at(13) });
    await fireEvent.press(screen.getByTestId('riyadh-menu'));
    expect(onMenu).toHaveBeenCalled();
  });
});

describe('drawings on the same side on the phone and in the preview', () => {
  it('swaps left and right for the phone in Arabic, as the phone swaps them back', () => {
    expect(Platform.OS).not.toBe('web');
    expect(physicalLeft(true, 36)).toEqual({ right: 36 });
    expect(physicalLeft(false, 36)).toEqual({ left: 36 });
    expect(atEnd(true, 6)).toEqual({ right: 6 });
    expect(atEnd(false, 6)).toEqual({ right: 6 });
  });

  it('lays the «المصحف المعلّم» title and drawing out side by side, the title on the reading side', async () => {
    await renderWithApp(<TeachTile testID="t" still title="المصحف المعلّم" sub="ردّد مع القارئ آيةً آية" onPress={jest.fn()} />);
    const art = screen.getByTestId('tile-teach-art');
    const row = art.parent!;
    expect(StyleSheet.flatten(row.props.style).flexDirection).toBe('row');
    expect(StyleSheet.flatten(art.props.style).position).toBeUndefined();
    // The title comes first in the row, so it takes the reading side and the drawing the other.
    const json = JSON.stringify(screen.toJSON());
    expect(json.indexOf('["المصحف المعلّم"]')).toBeGreaterThan(-1);
    expect(json.indexOf('["المصحف المعلّم"]')).toBeLessThan(json.indexOf('"testID":"tile-teach-art"'));
  });

  it('puts the drawing above the title, on the other side, on narrow phones', async () => {
    await renderWithApp(<TeachTile testID="t" still stacked title="المصحف المعلّم" onPress={jest.fn()} />);
    const art = screen.getByTestId('tile-teach-art');
    const json = JSON.stringify(screen.toJSON());
    expect(json.indexOf('"testID":"tile-teach-art"')).toBeLessThan(json.indexOf('["المصحف المعلّم"]'));
    expect(StyleSheet.flatten(art.props.style).alignSelf).toBe('flex-end');
    expect(StyleSheet.flatten(art.parent!.props.style).flexDirection).toBeUndefined();
  });

  it('draws the «القرآن الكريم» star as outlines in one colour, with no Text to fall apart', async () => {
    await renderWithApp(<QuranStarIcon size={26} color="#123456" />);
    const json = JSON.stringify(screen.toJSON());
    expect(json).not.toMatch(/"type":"Text"/);
    expect(json).toContain(QURAN_ICON_STAR);
    expect(json).toContain(QURAN_ICON_WORDS.slice(0, 40));
  });
});
