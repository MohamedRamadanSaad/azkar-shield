import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { TAFSIRS } from '../../src/data/quranMeta';
import { cleanQuran, DEFAULT_QURAN, sheetTab, sheetTabs } from '../../src/domain/quranSettings';
import { DEFAULT_SETTINGS, inLanguage } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { oldCopies } from '../../src/services/quranDb';
import type { AyahText } from '../../src/services/quranText';
import { AyahSheet } from '../../src/ui/components/AyahSheet';
import { renderWithApp } from '../helpers';

jest.mock('expo-sqlite', () => ({
  defaultDatabaseDirectory: '',
  deleteDatabaseAsync: jest.fn(),
  importDatabaseFromAssetAsync: jest.fn(),
  openDatabaseAsync: jest.fn(),
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const sample = (
  require('../../scripts/quran/sample.json') as {
    ayahs: (AyahText & { tafsir: string; mokhtasar: string; seraj: string })[];
  }
).ayahs;
const ayah = (g: number) => sample.find((a) => a.g === g)!;
const KURSI = 261; // البقرة ٢٥٥
const lastSaved = (services: { saveSettings: jest.Mock }) => services.saveSettings.mock.calls[services.saveSettings.mock.calls.length - 1][0] as Settings;
/** All the text inside a Text, nested parts included. */
const textOf = (node: unknown): string => {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  return textOf((node as { props?: { children?: unknown } }).props?.children);
};

describe('the ayah sheet: three tafsirs (design أ, 17 Dec)', () => {
  it('opens on التفسير الميسر with its book, publisher, version and source under it', async () => {
    await renderWithApp(<AyahSheet ayah={ayah(KURSI)} onClose={jest.fn()} />);
    await waitFor(() => expect(screen.getByTestId('ayah-tafsir-arabic').props.children).toBe(ayah(KURSI).tafsir));
    expect(screen.getByTestId('ayah-tafsir-books-muyassar').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('ayah-tafsir-credit').props.children).toBe('التفسير الميسر، مجمع الملك فهد لطباعة المصحف الشريف، الإصدار \u20661.0.1\u2069، عن موسوعة القرآن الكريم \u2066QuranEnc.com\u2069');
  });

  it('goes to the next and the previous ayah with the sheet open, and tells where it was left (25 Dec)', async () => {
    const onClose = jest.fn();
    await renderWithApp(<AyahSheet ayah={ayah(1)} onClose={onClose} />);
    await fireEvent.press(await screen.findByTestId('ayah-sheet-next'));
    await waitFor(() => expect(screen.getByTestId('ayah-tafsir-arabic').props.children).toBe(ayah(2).tafsir));
    await fireEvent.press(screen.getByTestId('ayah-sheet-prev'));
    await fireEvent.press(await screen.findByTestId('ayah-sheet-prev'));
    await waitFor(() => expect(screen.getByTestId('ayah-tafsir-arabic').props.children).toBe(ayah(0).tafsir));
    expect(screen.getByTestId('ayah-sheet-prev').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('ayah-sheet-close'));
    expect(onClose).toHaveBeenCalledWith(expect.objectContaining({ g: 0 }));
  });

  it('switches to المختصر, shows it unchanged, and remembers the choice', async () => {
    const { services } = await renderWithApp(<AyahSheet ayah={ayah(KURSI)} onClose={jest.fn()} />);
    await fireEvent.press(await screen.findByTestId('ayah-tafsir-books-mokhtasar'));
    await waitFor(() => expect(screen.getByTestId('ayah-tafsir-arabic').props.children).toBe(ayah(KURSI).mokhtasar));
    await waitFor(() => expect(lastSaved(services).quran.tafsir).toBe('mokhtasar'));
    expect(screen.getByTestId('ayah-tafsir-credit').props.children).toBe(
      'المختصر في تفسير القرآن الكريم، مركز تفسير للدراسات القرآنية، الإصدار \u20661.0.0\u2069، عن موسوعة القرآن الكريم \u2066QuranEnc.com\u2069',
    );
  });

  it('shows معاني الكلمات word by word, every character as published', async () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      quran: { ...DEFAULT_QURAN, tafsir: 'seraj' as const },
    };
    await renderWithApp(<AyahSheet ayah={ayah(KURSI)} onClose={jest.fn()} />, {
      settings,
    });
    const text = await screen.findByTestId('ayah-tafsir-arabic');
    expect(textOf(text)).toBe(ayah(KURSI).seraj);
    // Four lines, each word in its own bold part.
    const lines = text.props.children as { props: { children: unknown[] } }[];
    expect(lines).toHaveLength(4);
    expect(textOf(lines[0].props.children[0])).toBe(ayah(KURSI).seraj.split(':')[0]);
    expect(screen.getByTestId('ayah-tafsir-credit').props.children).toBe('معاني الكلمات، من كتاب «السراج في بيان غريب القرآن»، الإصدار \u20661.0.0\u2069، عن موسوعة القرآن الكريم \u2066QuranEnc.com\u2069');
  });

  it('says so when the book explains no word of an ayah', async () => {
    expect(ayah(2).seraj).toBe('');
    const settings = {
      ...DEFAULT_SETTINGS,
      quran: { ...DEFAULT_QURAN, tafsir: 'seraj' as const },
    };
    await renderWithApp(<AyahSheet ayah={ayah(2)} onClose={jest.fn()} />, {
      settings,
    });
    expect((await screen.findByTestId('ayah-tafsir-empty')).props.children).toBe('لا شرح لكلمات هذه الآية في هذا الكتاب. تجد معناها في «الميسر» أو «المختصر».');
    expect(screen.queryByTestId('ayah-tafsir-arabic')).toBeNull();
  });
});

describe('the tafsir setting and the database', () => {
  it('keeps a known tafsir and falls back to الميسر', () => {
    expect(cleanQuran({}).tafsir).toBe('muyassar');
    expect(cleanQuran({ tafsir: 'seraj' }).tafsir).toBe('seraj');
    expect(cleanQuran({ tafsir: 'jalalayn' }).tafsir).toBe('muyassar');
  });

  it('lists the three tafsirs and the Urdu translation from QuranEnc with their versions', () => {
    expect(TAFSIRS.map((x) => [x.id, x.version])).toEqual([
      ['muyassar', '1.0.1'],
      ['mokhtasar', '1.0.0'],
      ['seraj', '1.0.0'],
      ['junagarhi', '1.1.3'],
    ]);
    expect(TAFSIRS.every((x) => x.url.startsWith('https://quranenc.com/'))).toBe(true);
  });

  it('leads with the Urdu translation in Urdu alone', () => {
    expect(sheetTabs('ur')).toEqual(['junagarhi', 'muyassar', 'mokhtasar', 'seraj', 'sarf']);
    expect(sheetTabs('en')).not.toContain('junagarhi');
    expect(sheetTab('junagarhi', 'ar')).toBe('muyassar');
    const ur = inLanguage(DEFAULT_SETTINGS, 'ur');
    expect([ur.language, ur.quran.tafsir]).toEqual(['ur', 'junagarhi']);
    expect(inLanguage(ur, 'fr').quran.tafsir).toBe('muyassar');
  });

  it('deletes only the copies left by earlier builds of the Quran database', () => {
    const now = 'quran-527b62d7e2-0123abcd-d101a9102e.db';
    expect(oldCopies([now, 'quran-527b62d7e2-0123abcd-033a175166.db', 'muslim-shield.db', 'quran-x.db-journal'], now)).toEqual(['quran-527b62d7e2-0123abcd-033a175166.db']);
  });
});

describe('«الصرف» in the ayah sheet (design ب, 17 Dec)', () => {
  it('shows the words of the ayah with kind, root and case, and a word opens its details', async () => {
    const { services } = await renderWithApp(<AyahSheet ayah={ayah(1)} onClose={jest.fn()} />);
    await fireEvent.press(await screen.findByTestId('ayah-tafsir-books-sarf'));
    await waitFor(() => expect(lastSaved(services).quran.tafsir).toBe('sarf'));
    expect((await screen.findByTestId('sarf-word-arabic-0')).props.children).toBe(ayah(1).text.split(' ')[0]);
    expect(screen.getByTestId('sarf-kind-0').props.children).toBe('اسم');
    expect(screen.getByTestId('sarf-root-arabic-0').props.children).toBe('ح م د');
    expect(screen.getByTestId('sarf-state-0').props.children).toBe('مرفوع');
    expect(screen.queryByTestId('sarf-details-0')).toBeNull();
    await fireEvent.press(screen.getByTestId('sarf-row-0'));
    expect(screen.getByTestId('sarf-details-0')).toBeTruthy();
    expect(screen.getByText('ال التعريف + اسم')).toBeTruthy();
    expect(screen.getByTestId('ayah-tafsir-credit').props.children).toBe('المدونة القرآنية العربية \u2066(Quranic Arabic Corpus)\u2069، جامعة ليدز، الإصدار \u20660.4\u2069، \u2066corpus.quran.com\u2069');
  });
});
