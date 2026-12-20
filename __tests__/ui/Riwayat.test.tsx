import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { tokensOf } from '../../src/ui/mushaf/MushafPage';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import { refIn } from '../../src/domain/riwayat';
import { renderWithApp } from '../helpers';

// The packs on the phone: Warsh downloads on request; its page 1 is two short lines.
const mockReady = new Set<string>();
const mockWarshPage = [
  { k: 'sura', s: 1, t: 'سُورَةُ ࡲ۬لْفَاتِحَةِ', w: 4 },
  { k: 'txt', p: [[0, 'ࡴ۬لْحَمْدُ لِلهِ ۝١ ']], w: 6 },
];
// Page 1 has the Fatiha; any other page a single line of its own ayah index (n × 10).
const mockSource = { page: async (n: number) => (n === 1 ? mockWarshPage : [{ k: 'txt', p: [[n * 10, `كَلِمَة\u00a0\u06dd${n} `]], w: 6 }]) };
jest.mock('../../src/services/riwayaPacks', () => ({
  isReady: (id: string) => id === 'hafs' || mockReady.has(id),
  isDownloading: () => false,
  download: jest.fn(async (id: string) => {
    mockReady.add(id);
  }),
  remove: (id: string) => mockReady.delete(id),
  loadRiwayaFont: async (id: string) => `KFGQPC-${id}`,
  riwayaSuras: async () => [7, 285],
  // One object per riwaya, as the real service keeps it (the view caches pages by it).
  riwayaSource: () => mockSource,
}));

const lastSaved = (services: { saveSettings: jest.Mock }) => services.saveSettings.mock.calls[services.saveSettings.mock.calls.length - 1][0] as Settings;
const layout = async () => fireEvent(await screen.findByTestId('mushaf-view'), 'layout', { nativeEvent: { layout: { width: 400, height: 760 } } });
const withRiwaya = (current: string, pages: Record<string, number> = {}): Settings => ({
  ...DEFAULT_SETTINGS,
  quran: { ...DEFAULT_SETTINGS.quran, riwayat: { current, pages } as Settings['quran']['riwayat'] },
});

beforeEach(() => mockReady.clear());

describe('«المصحف بروايات متعددة» on the mushaf (Mohamed, 15 Dec, design أ)', () => {
  it('names the riwaya at the top, and lists the seven under their imams with where each stands', async () => {
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />);
    await layout();
    const chip = screen.getByTestId('riwaya-chip');
    expect(chip.props.accessibilityLabel).toBe('الرواية: حفص عن عاصم. تغيير الرواية');
    await fireEvent.press(chip);
    expect(await screen.findByText('المصحف بروايات متعددة')).toBeTruthy();
    expect(screen.getByText('قراءة أبي عمرو')).toBeTruthy();
    expect(screen.getByTestId('riwaya-hafs').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('riwaya-state-hafs').props.children).toBe('في التطبيق');
    // Every riwaya ships with the app (15 Dec): nothing to download, no size to show.
    expect(screen.getByTestId('riwaya-state-warsh').props.children).toBe('في التطبيق');
    expect(screen.queryByTestId('riwaya-remove-warsh')).toBeNull();
    expect(screen.getByTestId('riwaya-about').props.children).toContain('الروايات كلها القرآن نفسه');
    expect(screen.getByTestId('riwaya-duri').props.accessibilityLabel).toBe('الدوري عن أبي عمرو');
  });

  it('prepares a riwaya from the app when chosen, then draws it in its own font and remembers it', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />);
    await layout();
    await fireEvent.press(screen.getByTestId('riwaya-chip'));
    await fireEvent.press(await screen.findByTestId('riwaya-warsh'));
    await waitFor(() => expect(screen.getByTestId('riwaya-chip').props.accessibilityLabel).toBe('الرواية: ورش عن نافع. تغيير الرواية'));
    await layout();
    const word = (await screen.findAllByTestId('ayah-0'))[0];
    expect(JSON.stringify(word.props.style)).toContain('KFGQPC-warsh');
    await waitFor(() => expect(lastSaved(services).quran.riwayat.current).toBe('warsh'));
  });

  it('keeps the tafsir, search and recitation to Hafs, with a way back to it', async () => {
    mockReady.add('warsh');
    await renderWithApp(<MushafScreen onBack={jest.fn()} />, { settings: withRiwaya('warsh', { warsh: 50 }) });
    await layout();
    await fireEvent.press((await screen.findAllByTestId('ayah-500'))[0]);
    expect(screen.getByTestId('hafs-only')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('hafs-only-close'));
    expect(screen.queryByTestId('hafs-only')).toBeNull();
    // Once per visit on an ayah, so reading is not interrupted at every touch.
    await fireEvent.press((await screen.findAllByTestId('ayah-500'))[0]);
    expect(screen.queryByTestId('hafs-only')).toBeNull();
    await fireEvent.press(screen.getByTestId('mushaf-search'));
    expect(screen.getByTestId('hafs-only')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('hafs-only-open'));
    await waitFor(() => expect(screen.getByTestId('riwaya-chip').props.accessibilityLabel).toBe('الرواية: حفص عن عاصم. تغيير الرواية'));
    // The same page, now in Hafs.
    expect(screen.getByTestId('mushaf-head-sub').props.children).toContain('٥٠');
  });

  it('opens a riwaya at its own page', async () => {
    mockReady.add('warsh');
    await renderWithApp(<MushafScreen onBack={jest.fn()} />, { settings: withRiwaya('warsh', { warsh: 50 }) });
    await layout();
    expect(screen.getByTestId('mushaf-head-sub').props.children).toContain('٥٠');
  });

  it('falls back to Hafs when the riwaya is no longer on the phone', async () => {
    await renderWithApp(<MushafScreen onBack={jest.fn()} />, { settings: withRiwaya('warsh', { warsh: 50 }) });
    await layout();
    expect(screen.getByTestId('riwaya-chip').props.accessibilityLabel).toContain('حفص');
  });

  it('leaves the wird in Hafs, without the riwaya pill', async () => {
    mockReady.add('warsh');
    await renderWithApp(<MushafScreen at={0} portion={{ from: 0, to: 7 }} onBack={jest.fn()} />, { settings: withRiwaya('warsh') });
    await layout();
    expect(screen.queryByTestId('riwaya-chip')).toBeNull();
    // A small label in the top row beside the listen button, not a row over the page (Mohamed, 15 Dec).
    expect(screen.getByTestId('riwaya-label').props.accessibilityLabel).toBe('حفص عن عاصم');
    expect(screen.getByText('حفص')).toBeTruthy();
  });

  // Mohamed, 18 Dec: «زر حفص… ساعات يفتح وساعات لا». Opened from the index at a sura, a juz or a
  // bookmark, the pill was a plain label.
  it('opens a sura from the index in the riwaya last read, on the sura’s page', async () => {
    mockReady.add('warsh');
    await renderWithApp(<MushafScreen at={7} onBack={jest.fn()} />, { settings: withRiwaya('warsh', { warsh: 50 }) });
    await layout();
    await waitFor(() => expect(screen.getByTestId('riwaya-chip').props.accessibilityLabel).toContain('ورش'));
    expect(screen.getByTestId('mushaf-head-sub').props.children).toBe('صفحة ٢');
  });

  it('opens an ayah from search or a juz in Hafs, with the pill still switching, on the same page', async () => {
    mockReady.add('warsh');
    await renderWithApp(<MushafScreen at={500} mark onBack={jest.fn()} />, { settings: withRiwaya('warsh', { warsh: 50 }) });
    await layout();
    expect(screen.queryByTestId('riwaya-label')).toBeNull();
    expect(screen.getByTestId('riwaya-chip').props.accessibilityLabel).toContain('حفص');
    await fireEvent.press(screen.getByTestId('riwaya-chip'));
    await fireEvent.press(await screen.findByTestId('riwaya-warsh'));
    await waitFor(() => expect(screen.getByTestId('riwaya-chip').props.accessibilityLabel).toContain('ورش'));
    expect(screen.getByTestId('mushaf-head-sub').props.children).toBe('صفحة ٧٨');
  });

  it('counts a riwaya’s ayahs by its own suras, and keeps al-Susi’s al-Mulk 9 number with its word', () => {
    expect(refIn([7, 285, 200], 0)).toEqual({ sura: 1, aya: 1 });
    expect(refIn([7, 285, 200], 7)).toEqual({ sura: 2, aya: 1 });
    expect(refIn([7, 285, 200], 291)).toEqual({ sura: 2, aya: 285 });
    // The file has a plain space before ۝ there (the text stays as published; only the drawing joins it).
    const t = tokensOf([[5, 'قَالُواْ بَلَىٰ قَد جَّآءَنَا نَذِيرࣱ ۝٩ ']]);
    expect(t[t.length - 1].text).toBe('نَذِيرࣱ ۝٩');
    // Hafs, with its no-break space, is untouched.
    expect(tokensOf([[1, 'ٱلۡحَمۡدُ لِلَّهِ ۝٢ ']]).map((x) => x.text)).toEqual(['ٱلۡحَمۡدُ', 'لِلَّهِ ۝٢']);
  });
});
