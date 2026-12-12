/**
 * «اختيار آية محددة» from a sura's row in the Quran index (Mohamed, 2 Dec): the dialog
 * lists the sura's ajza → ahzab → quarters with the ayah each starts at, finds an ayah by
 * number or by a word with where it lies, and opens the mushaf where chosen.
 */
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SURAS } from '../../src/data/quranMeta';
import { DEFAULT_QURAN } from '../../src/domain/quranSettings';
import { mushafColors } from '../../src/ui/mushaf/mushafArt';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import { QuranScreen } from '../../src/ui/screens/QuranScreen';
import { renderWithApp } from '../helpers';

const baqara = (aya: number) => SURAS[1].start + aya - 1;
const textsIn = (id: string) => within(screen.getByTestId(id)).queryAllByText(/./).map((n) => n.props.children);

async function openPicker() {
  const onOpen = jest.fn();
  await renderWithApp(<QuranScreen onOpen={onOpen} />);
  await fireEvent.press(await screen.findByTestId('quran-sura-pick-2'));
  expect(await screen.findByTestId('ayah-pick')).toBeTruthy();
  return onOpen;
}

describe('اختيار آية محددة', () => {
  it('every sura row has the button; the row itself still opens the sura at its start', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<QuranScreen onOpen={onOpen} />);
    expect(await screen.findByTestId('quran-sura-pick-1')).toBeTruthy();
    expect(screen.getByTestId('quran-sura-pick-2').props.accessibilityLabel).toBe('اختيار آية محددة من سورة البقرة');
    await fireEvent.press(screen.getByTestId('quran-sura-2'));
    expect(onOpen).toHaveBeenLastCalledWith({ at: SURAS[1].start });
  });

  it('lists the ajza; the first open with its ahzab and the four quarters and the ayah each starts at', async () => {
    const onOpen = await openPicker();
    for (const j of [1, 2, 3]) expect(screen.getByTestId(`ayah-pick-juz-${j}`)).toBeTruthy();
    expect(screen.getByTestId('ayah-pick-juz-toggle-1').props.accessibilityState).toEqual({ expanded: true });
    expect(textsIn('ayah-pick-rub-2')).toEqual(['الربع الثاني', 'آية ٢٦، ص ٥']);
    expect(screen.queryByTestId('ayah-pick-rub-9')).toBeNull();
    // Another juz opens in its place.
    await fireEvent.press(screen.getByTestId('ayah-pick-juz-toggle-2'));
    expect(textsIn('ayah-pick-rub-9')).toEqual(['الربع الأول', 'آية ١٤٢، ص ٢٢']);
    expect(screen.queryByTestId('ayah-pick-rub-2')).toBeNull();
    // A quarter, a hizb and a juz each open the mushaf at their first ayah in the sura.
    await fireEvent.press(screen.getByTestId('ayah-pick-rub-10'));
    expect(onOpen).toHaveBeenLastCalledWith({ at: baqara(158), mark: true });
  });

  it('opens a hizb or a juz at its start', async () => {
    const onOpen = await openPicker();
    await fireEvent.press(screen.getByTestId('ayah-pick-open-hizb-2'));
    expect(onOpen).toHaveBeenLastCalledWith({ at: baqara(75), mark: true });
  });

  it('an ayah number shows where it lies and opens it; its juz opens below with its quarter marked', async () => {
    const onOpen = await openPicker();
    await fireEvent.changeText(screen.getByTestId('ayah-pick-search'), '٢٥٥');
    const hit = await screen.findByTestId(`ayah-pick-hit-${baqara(255)}`);
    const words = within(hit).queryAllByText(/./).map((n) => n.props.children);
    expect(words).toEqual(expect.arrayContaining(['البقرة ٢٥٥', 'الجزء الثالث', 'الحزب ٥', 'الربع الأول', 'صفحة ٤٢']));
    expect(screen.getByTestId('ayah-pick-juz-toggle-3').props.accessibilityState).toEqual({ expanded: true });
    expect(screen.getByTestId('ayah-pick-rub-17').props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(screen.getByTestId(`ayah-pick-open-${baqara(255)}`));
    expect(onOpen).toHaveBeenLastCalledWith({ at: baqara(255), mark: true });
  });

  it('a word typed without marks finds the ayahs that hold it, with their text', async () => {
    await openPicker();
    await fireEvent.changeText(screen.getByTestId('ayah-pick-search'), 'الكتاب');
    await waitFor(() => expect(screen.getByTestId(`ayah-pick-hit-${baqara(2)}`)).toBeTruthy());
    expect(screen.queryByTestId(`ayah-pick-hit-${baqara(1)}`)).toBeNull();
  });

  it('says so when nothing matches, and a number past the sura matches nothing', async () => {
    await openPicker();
    await fireEvent.changeText(screen.getByTestId('ayah-pick-search'), '٣٠٠');
    expect(await screen.findByTestId('ayah-pick-none')).toBeTruthy();
  });

  it('the mushaf opens with the chosen ayah marked, until another ayah is tapped', async () => {
    await renderWithApp(<MushafScreen at={baqara(142)} mark onBack={jest.fn()} />);
    fireEvent(await screen.findByTestId('mushaf-view'), 'layout', { nativeEvent: { layout: { width: 400, height: 760 } } });
    // The tint is on the word's box (the line's height), the parent of the pressable word.
const bg = (g: number) => StyleSheet.flatten(screen.getAllByTestId(`ayah-${g}`)[0].parent?.props.style)?.backgroundColor;
    const found = mushafColors(DEFAULT_QURAN.look, false).found;
    await waitFor(() => expect(bg(baqara(142))).toBe(found));
    expect(bg(baqara(143))).toBeUndefined();
    await fireEvent.press(screen.getAllByTestId(`ayah-${baqara(143)}`)[0]);
    expect(bg(baqara(142))).not.toBe(found);
  });

  it('opened another way (a sura row, continue reading), nothing is marked', async () => {
    await renderWithApp(<MushafScreen at={baqara(142)} onBack={jest.fn()} />);
    fireEvent(await screen.findByTestId('mushaf-view'), 'layout', { nativeEvent: { layout: { width: 400, height: 760 } } });
    await screen.findAllByTestId(`ayah-${baqara(142)}`);
    expect(StyleSheet.flatten(screen.getAllByTestId(`ayah-${baqara(142)}`)[0].parent?.props.style)?.backgroundColor).toBeUndefined();
  });
});
