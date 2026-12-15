import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { NAWAWI } from '../../src/data/nawawi';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { HadithReaderScreen } from '../../src/ui/screens/HadithReaderScreen';
import { HadithScreen } from '../../src/ui/screens/HadithScreen';
import { NawawiScreen } from '../../src/ui/screens/NawawiScreen';
import { renderWithApp } from '../helpers';

describe('«الأربعون النووية»', () => {
  it('shows the topics as eight small tiles, four a row (design أ, 15 Dec)', async () => {
    const spy = jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 393, height: 852, scale: 2, fontScale: 1 });
    await renderWithApp(<HadithScreen onOpenCategory={jest.fn()} onOpenHadith={jest.fn()} onOpenNawawi={jest.fn()} />, { settings: DEFAULT_SETTINGS });
    await screen.findByTestId('hadith-topics');
    const tiles = screen.getAllByTestId(/^hadith-(root-\d+|nawawi)$/);
    expect(tiles).toHaveLength(8);
    for (const tile of tiles) expect(StyleSheet.flatten(tile.props.style).width).toBe('22.9%');
    spy.mockRestore();
  });

  it('sits right after «القرآن الكريم وعلومه» in the topics and opens', async () => {
    const open = jest.fn();
    await renderWithApp(<HadithScreen onOpenCategory={jest.fn()} onOpenHadith={jest.fn()} onOpenNawawi={open} />, { settings: DEFAULT_SETTINGS });
    await screen.findByTestId('hadith-topics');
    const ids = screen.getAllByTestId(/^hadith-(root-\d+|nawawi)$/).map((n) => n.props.testID as string);
    expect(ids.indexOf('hadith-nawawi')).toBe(ids.indexOf('hadith-root-1') + 1);
    expect(screen.getByTestId('hadith-nawawi-count').props.children).toBe('٤٢ حديثًا للحفظ');
    await fireEvent.press(screen.getByTestId('hadith-nawawi'));
    expect(open).toHaveBeenCalled();
  });

  it('lists them in order with Ibn Rajab\'s additions apart, marks memorisation and filters', async () => {
    const read = jest.fn();
    await renderWithApp(<NawawiScreen onOpenHadith={read} />, { settings: DEFAULT_SETTINGS });
    expect(await screen.findByTestId('nawawi-section-core')).toBeTruthy();
    expect(screen.getByTestId('nawawi-progress-done').props.children).toBe('حفظت ٠ من ٤٢');
    // One press: reviewing; two: memorised.
    await fireEvent.press(screen.getByTestId('nawawi-memo-1'));
    expect(screen.getByTestId('nawawi-progress-review').props.children).toBe('أراجع ١');
    await fireEvent.press(screen.getByTestId('nawawi-memo-1'));
    expect(screen.getByTestId('nawawi-progress-done').props.children).toBe('حفظت ١ من ٤٢');
    await fireEvent.press(screen.getByTestId('nawawi-filter-done'));
    expect(screen.getByTestId('nawawi-memo-1')).toBeTruthy();
    expect(screen.queryByTestId('nawawi-memo-2')).toBeNull();
    await fireEvent.press(screen.getByTestId('nawawi-filter-all'));
    await fireEvent.press(screen.getByTestId(`hadith-row-${NAWAWI[0].id}`));
    expect(read).toHaveBeenCalledWith(NAWAWI[0].id, expect.arrayContaining([NAWAWI[0].id, NAWAWI[1].id]));
  });

  it('shows the number and the memorisation in the reader, for these hadiths only', async () => {
    await renderWithApp(<HadithReaderScreen id={66510} list={[66510]} onOpen={jest.fn()} />, { settings: { ...DEFAULT_SETTINGS, nawawiMemo: { '66510': 'review' } } });
    expect(await screen.findByText('الأربعون النووية: ٣٠')).toBeTruthy();
    expect(screen.getByTestId('hadith-memo').props.accessibilityLabel).toBe('الحديث ٣٠: أراجع. اضغط لتغيير حالة الحفظ');
    await fireEvent.press(screen.getByTestId('hadith-memo'));
    expect(screen.getByTestId('hadith-memo').props.accessibilityLabel).toContain('حفظت');
  });

  it('says so where the encyclopedia\'s wording is from another source', async () => {
    await renderWithApp(<HadithReaderScreen id={4563} list={[4563]} onOpen={jest.fn()} />, { settings: DEFAULT_SETTINGS });
    expect(await screen.findByText('الأربعون النووية: ٢')).toBeTruthy();
    expect(screen.getByTestId('hadith-nawawi-other')).toBeTruthy();
  });

  it('labels Ibn Rajab\'s additions as his, never as an-Nawawi\'s (Islamic review, 14 Dec)', async () => {
    // 43 = 5887, matched from another source like 2 = 4563.
    await renderWithApp(<HadithReaderScreen id={5887} list={[5887]} onOpen={jest.fn()} />, { settings: DEFAULT_SETTINGS });
    expect(screen.getByTestId('hadith-nawawi-number').props.children).toBe('زيادات ابن رجب: ٤٣');
    expect(screen.getByTestId('hadith-nawawi-other').props.children).toContain('ابن رجب');
    expect(screen.getByTestId('hadith-nawawi-other').props.children).not.toContain('النووي');
  });

  it('keeps an-Nawawi\'s label and note on his own numbers', async () => {
    await renderWithApp(<HadithReaderScreen id={4563} list={[4563]} onOpen={jest.fn()} />, { settings: DEFAULT_SETTINGS });
    expect(screen.getByTestId('hadith-nawawi-number').props.children).toBe('الأربعون النووية: ٢');
    expect(screen.getByTestId('hadith-nawawi-other').props.children).toContain('الصحابي نفسه');
  });

  it('has no memorisation row on other hadiths', async () => {
    await renderWithApp(<HadithReaderScreen id={6274} list={[6274]} onOpen={jest.fn()} />, { settings: DEFAULT_SETTINGS });
    expect(await screen.findByTestId('hadith-arabic-text')).toBeTruthy();
    expect(screen.queryByTestId('hadith-nawawi-memo')).toBeNull();
  });
});
