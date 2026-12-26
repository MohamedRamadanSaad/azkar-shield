/**
 * «شكل المصحف» (Mohamed, 3 Dec): the plain look (no frame) is a choice beside the green frame,
 * the green stays the default, and everything on the page works the same in both: the ayah
 * menu and the tafsir, marks, the found ayah, picking ayahs for a recitation, and the
 * footer's page number, hizb quarter and side.
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { cleanQuran, DEFAULT_QURAN, MUSHAF_LOOKS, MUSHAF_PAPERS } from '../../src/domain/quranSettings';
import { MUSHAF_DAY, MUSHAF_PLAIN_DAY, MUSHAF_PLAIN_NIGHT, mushafColors, PAPERS } from '../../src/ui/mushaf/mushafArt';
import { contrastRatio } from '../../src/ui/theme';
import { MARK_ROOM_EM, MIN_PITCH, MushafPage, markRoom, splitAyahNumber } from '../../src/ui/mushaf/MushafPage';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import { renderWithApp, wordTint } from '../helpers';

const plain = { ...DEFAULT_SETTINGS, quran: { ...DEFAULT_QURAN, look: 'plain' as const } };
const green = { ...DEFAULT_SETTINGS, quran: { ...DEFAULT_QURAN, look: 'green' as const } };
const layout = async () => fireEvent(await screen.findByTestId('mushaf-view'), 'layout', { nativeEvent: { layout: { width: 400, height: 760 } } });
// The tint is on the word's box (the line's height), the parent of the pressable word.
const bg = (g: number) => wordTint(screen.getAllByTestId(`ayah-${g}`)[0]);
// al-Baqara 142 is ayah 148 (0-based over the whole mushaf), on page 22.
const B142 = 148;

describe('the look setting', () => {
  it('defaults to no frame (Mohamed, 12 Dec) and keeps only known values', () => {
    expect(DEFAULT_QURAN.look).toBe('plain');
    expect(cleanQuran({}).look).toBe('plain');
    expect(cleanQuran({ look: 'green' }).look).toBe('green');
    expect(cleanQuran({ look: 'gold' }).look).toBe('plain');
  });

  it('draws the words bold by default, and keeps the choice', () => {
    expect(DEFAULT_QURAN.bold).toBe(true);
    expect(cleanQuran({}).bold).toBe(true);
    expect(cleanQuran({ bold: false }).bold).toBe(false);
  });

  it('gives each look its own colours by day and night', () => {
    // By day the page takes the paper (yellow by default, 20 Dec); the frame and accents stay the look's.
    expect(mushafColors('green', false).green).toBe(MUSHAF_DAY.green);
    expect(mushafColors('green', false).bg).toBe(MUSHAF_DAY.bg);
    expect(mushafColors('plain', false).green).toBe(MUSHAF_PLAIN_DAY.green);
    expect(mushafColors('plain', true)).toBe(MUSHAF_PLAIN_NIGHT);
    // True black at night, and a light green for the found ayah in both looks (Mohamed, 2 Dec).
    expect(MUSHAF_PLAIN_NIGHT.page).toBe('#000000');
    expect(MUSHAF_PLAIN_DAY.found).toMatch(/^#D/);
  });
});

describe('MushafScreen in the plain look', () => {
  it('is chosen from the view options and saved', async () => {
    const { services } = await renderWithApp(<MushafScreen page={22} onBack={jest.fn()} />, { settings: green });
    await layout();
    await screen.findAllByTestId(`ayah-${B142}`);
    // Green: the page number sits beside the book glyph, without the hizb quarter.
    expect(screen.getByTestId('page-side-22').props.accessibilityLabel).not.toContain('الحزب');
    await fireEvent.press(screen.getByTestId('mushaf-options'));
    await fireEvent.press(await screen.findByTestId('look-plain'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ quran: expect.objectContaining({ look: 'plain' }) })));
    // Plain: page 22 starts al-Baqara 142, the start of the hizb (۞), on a left-hand page.
    await waitFor(() => expect(screen.getByTestId('page-side-22').props.accessibilityLabel).toBe('٢٢، الحزب ٣، يسار'));
    expect(StyleSheet.flatten(screen.getByTestId('mushaf-screen').props.style).backgroundColor).toBe(mushafColors('plain', false).bg);
    await fireEvent.press(screen.getByTestId('look-green'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ quran: expect.objectContaining({ look: 'green' }) })));
  });

  it('labels the hizb quarter a page starts in', async () => {
    await renderWithApp(<MushafScreen page={23} onBack={jest.fn()} />, { settings: plain });
    await layout();
    await screen.findAllByTestId('ayah-152');
    expect(screen.getByTestId('page-side-23').props.accessibilityLabel).toBe('٢٣، الحزب ٣، يمين');
  });

  it('opens the ayah menu and the tafsir from a tapped word', async () => {
    await renderWithApp(<MushafScreen page={22} onBack={jest.fn()} />, { settings: plain });
    await layout();
    await fireEvent.press((await screen.findAllByTestId('ayah-149'))[0]);
    expect(await screen.findByTestId('ayah-menu-arabic')).toBeTruthy();
    // The ayah the menu is on is tinted.
    expect(bg(149)).toBe(mushafColors('plain', false).hl);
    await fireEvent.press(screen.getByTestId('menu-tafsir'));
    expect(await screen.findByTestId('ayah-sheet-title')).toBeTruthy();
    expect(screen.getByTestId('ayah-sheet-quran')).toBeTruthy();
  });

  it('marks an ayah and tints it', async () => {
    const { services } = await renderWithApp(<MushafScreen page={22} onBack={jest.fn()} />, { settings: plain });
    await layout();
    await fireEvent.press((await screen.findAllByTestId('ayah-150'))[0]);
    await fireEvent.press(await screen.findByTestId('menu-mark'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ quranMarks: [150] })));
  });

  it('shows the ayah opened from «اختيار آية محددة» in light green', async () => {
    await renderWithApp(<MushafScreen at={B142} mark onBack={jest.fn()} />, { settings: plain });
    await layout();
    await waitFor(() => expect(bg(B142)).toBe(mushafColors('plain', false).found));
  });

  it('picks the recitation’s ayahs on the page', async () => {
    await renderWithApp(<MushafScreen page={22} onBack={jest.fn()} />, { settings: plain });
    await layout();
    await screen.findAllByTestId(`ayah-${B142}`);
    await fireEvent.press(screen.getByTestId('mushaf-listen'));
    // Choosing «إلى آية محددة» starts picking the ayahs on the page.
    await fireEvent.press(await screen.findByTestId('scope-range'));
    expect(await screen.findByTestId('pick-banner')).toBeTruthy();
    await act(async () => {
      await fireEvent.press(screen.getAllByTestId('ayah-150')[0]);
    });
    expect(bg(150)).toBe(mushafColors('plain', false).hl);
  });
});

describe('marks that reach past their word (Mohamed, 3 Dec: «ج» and the madd cut on the phone)', () => {
  it('gives each word room for its marks at both ends, without moving the line', async () => {
    await renderWithApp(<MushafScreen page={22} onBack={jest.fn()} />, { settings: plain });
    await layout();
    const word = (await screen.findAllByTestId('ayah-149'))[0];
    const kids = [word.props.children].flat();
    expect(kids[0]).toBe(' ');
    expect(kids[kids.length - 1]).toBe(' ');
    const fontSize = StyleSheet.flatten(word.props.style).fontSize;
    expect(StyleSheet.flatten(word.parent?.props.style).marginHorizontal).toBeCloseTo(-MARK_ROOM_EM * fontSize, 5);
  });

  it('gives the sajda overline (U+06E4) four times the room', () => {
    expect(markRoom('سُجَّدࣰاۤ')).toBe(4);
    expect(markRoom('ٱلۡجَنَّـةَۖ')).toBe(1);
  });
});

describe('page size (Mohamed, 3 Dec: page 79 big but scrolling, page 78 smaller)', () => {
  // His phone (Galaxy S24 Ultra): the mushaf view is about 412 × 670.
  const phone = async () => fireEvent(await screen.findByTestId('mushaf-view'), 'layout', { nativeEvent: { layout: { width: 412, height: 670 } } });
  const sizeOf = (g: number) => StyleSheet.flatten(screen.getAllByTestId(`ayah-${g}`)[0].props.style).fontSize as number;

  it.each(['green', 'plain'] as const)('fits page 79 on the screen at its big size, without scrolling (%s)', async (look) => {
    await renderWithApp(<MushafScreen page={79} onBack={jest.fn()} />, { settings: { ...DEFAULT_SETTINGS, quran: { ...DEFAULT_QURAN, look } } });
    await phone();
    await screen.findAllByTestId('ayah-504');
    expect(screen.queryByTestId('mushaf-page-scroll-79')).toBeNull();
    // Lines at least MIN_PITCH font sizes apart, the word box the line's height.
    const box = StyleSheet.flatten(screen.getAllByTestId('ayah-504')[0].parent?.props.style).height as number;
    expect(box / sizeOf(504)).toBeGreaterThanOrEqual(MIN_PITCH - 1e-6);
    // 23.8 since the larger ayah numbers (20 Dec): its widest line holds one, a no-break space wider.
    expect(sizeOf(504)).toBeGreaterThan(23.5);
  });

  it('keeps the words of a line at the font’s own height (marks never cut by a close pitch)', async () => {
    await renderWithApp(<MushafScreen page={78} onBack={jest.fn()} />, { settings: plain });
    await phone();
    const word = (await screen.findAllByTestId('ayah-499'))[0];
    expect(StyleSheet.flatten(word.props.style).lineHeight).toBeUndefined();
  });
});

describe('bold mushaf text', () => {
  it('leaves the ayah numbers in the font’s own weight, so their circles stay open', () => {
    expect(splitAyahNumber('ٱلۡمُفۡلِحُونَ\u00A0۝٥')).toEqual(['ٱلۡمُفۡلِحُونَ', '\u00A0۝٥']);
    expect(splitAyahNumber('۝٢٨٦')).toEqual(['', '۝٢٨٦']);
    expect(splitAyahNumber('دَيۡنٍۗ')).toEqual(['دَيۡنٍۗ', '']);
  });

  it('draws the word bold and its number regular', async () => {
    const lines = [{ k: 'txt' as const, w: 6, p: [[5, 'ٱلۡمُفۡلِحُونَ\u00A0۝٥']] as [number, string][] }];
    await renderWithApp(
      <MushafPage page={3} lines={lines as never} width={360} height={600} c={MUSHAF_DAY} tints={{}} onAyah={jest.fn()} ayahLabel={() => ''} bold />,
    );
    const word = screen.getByTestId('ayah-5');
    expect(StyleSheet.flatten(word.props.style).fontWeight).toBe('700');
    const number = screen.getByText('\u00A0۝٥');
    expect(StyleSheet.flatten(number.props.style).fontWeight).toBe('400');
  });
});

describe('the page colour (Mohamed, 20 Dec: white, yellow, green, blue; yellow by default)', () => {
  it('is yellow by default, and whoever had turned the white page on keeps white', () => {
    expect(DEFAULT_QURAN.paper).toBe('yellow');
    expect(cleanQuran({}).paper).toBe('yellow');
    expect(cleanQuran({ white: false }).paper).toBe('yellow');
    expect(cleanQuran({ white: true }).paper).toBe('white');
    expect(cleanQuran({ paper: 'blue', white: true }).paper).toBe('blue');
    expect(cleanQuran({ paper: 'pink' }).paper).toBe('yellow');
  });

  it('colours the page and the controls around it by day in every look, and leaves the night as it was', () => {
    // Yellow is each look's paper as it always was (Mohamed, 20 Dec).
    expect(mushafColors('green', false, 'yellow')).toBe(MUSHAF_DAY);
    expect(mushafColors('plain', false, 'yellow')).toBe(MUSHAF_PLAIN_DAY);
    for (const k of MUSHAF_PAPERS.filter((p) => p !== 'yellow')) {
      expect(mushafColors('plain', false, k).page).toBe(PAPERS[k].page);
      expect(mushafColors('plain', false, k).bg).toBe(PAPERS[k].page);
      expect(mushafColors('plain', false, k).panel).toBe(PAPERS[k].panel);
      expect(mushafColors('green', false, k).page).toBe(PAPERS[k].page);
      // a framed look keeps its own band around the paper
      expect(mushafColors('green', false, k).bg).toBe(MUSHAF_DAY.bg);
      expect(mushafColors('plain', true, k)).toBe(MUSHAF_PLAIN_NIGHT);
    }
    expect(PAPERS.white.page).toBe('#FAFAFA');
  });

  it('keeps the ink readable on every paper', () => {
    for (const k of MUSHAF_PAPERS) for (const look of MUSHAF_LOOKS) expect(contrastRatio(mushafColors(look, false, k).ink, PAPERS[k].page)).toBeGreaterThanOrEqual(7);
  });

  it('is chosen in the mushaf options and saved', async () => {
    const { services } = await renderWithApp(<MushafScreen page={22} onBack={jest.fn()} />, { settings: plain });
    await layout();
    await screen.findAllByTestId(`ayah-${B142}`);
    await fireEvent.press(screen.getByTestId('mushaf-options'));
    expect((await screen.findByTestId('paper-yellow')).props.accessibilityState).toEqual({ selected: true });
    for (const k of ['white', 'cream', 'green', 'blue'] as const) {
      await fireEvent.press(screen.getByTestId(`paper-${k}`));
      await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ quran: expect.objectContaining({ paper: k }) })));
      expect(StyleSheet.flatten(screen.getByTestId('mushaf-screen').props.style).backgroundColor).toBe(PAPERS[k].page);
    }
  });

  it('«رقم الآية»: a ready shape, then a part and its colour, kept (Mohamed, 26 Dec)', async () => {
    const { services } = await renderWithApp(<MushafScreen page={22} onBack={jest.fn()} />, { settings: plain });
    await layout();
    await screen.findAllByTestId(`ayah-${B142}`);
    await fireEvent.press(screen.getByTestId('mushaf-options'));
    const kept = (ayahNumber: object) => waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ quran: expect.objectContaining({ ayahNumber }) })));
    await fireEvent.press(await screen.findByTestId('number-filled'));
    await kept({ ring: 'green', fill: 'green', num: 'green' });
    await fireEvent.press(screen.getByTestId('number-part-fill'));
    await fireEvent.press(screen.getByTestId('number-ink-red'));
    await fireEvent.press(screen.getByTestId('number-part-num'));
    expect(screen.queryByTestId('number-ink-none')).toBeNull();
    await fireEvent.press(screen.getByTestId('number-ink-ink'));
    await kept({ ring: 'green', fill: 'red', num: 'ink' });
    expect(screen.getByTestId('number-filled').props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(screen.getByTestId('number-part-fill'));
    await fireEvent.press(screen.getByTestId('number-ink-none'));
    await kept({ ring: 'green', fill: 'none', num: 'ink' });
    expect(screen.getByTestId('number-two').props.accessibilityState).toEqual({ selected: true });
  });
});
