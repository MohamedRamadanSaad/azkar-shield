import { screen } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { Lang } from '../../src/domain/types';
import { hadithData } from '../../src/ui/hadithData';
import { HadithReaderScreen } from '../../src/ui/screens/HadithReaderScreen';
import { HadithScreen } from '../../src/ui/screens/HadithScreen';
import { renderWithApp } from '../helpers';

const reader = (lang: Lang, id: number) =>
  renderWithApp(<HadithReaderScreen id={id} list={[id]} onOpen={jest.fn()} />, { settings: { ...DEFAULT_SETTINGS, language: lang } });

describe('hadith translations', () => {
  it('shows the Arabic, then the encyclopedia\'s English translation and explanation, with its version', async () => {
    await reader('en', 6274);
    const tr = hadithData('en').tr!.hadiths[6274];
    expect(await screen.findByTestId('hadith-arabic-text')).toBeTruthy();
    expect(screen.getByTestId('hadith-original-tr-text').props.children).toBe(tr.text);
    expect(screen.getByTestId('hadith-original-tr-explanation').props.children).toBe(tr.explanation);
    expect(screen.queryByTestId('hadith-arabic-explanation')).toBeNull();
    expect(screen.queryByTestId('hadith-no-translation')).toBeNull();
    expect(screen.getByText(/^Translation version \d+\.\d+\.\d+, \d{4}-\d{2}-\d{2}$/)).toBeTruthy();
  });

  it('keeps a hadith the encyclopedia has not translated in Arabic, and says so', async () => {
    expect(hadithData('de').tr!.hadiths[2952]).toBeUndefined();
    await reader('de', 2952);
    expect(await screen.findByTestId('hadith-no-translation')).toBeTruthy();
    expect(screen.queryByTestId('hadith-original-tr-text')).toBeNull();
    expect(screen.getByTestId('hadith-arabic-explanation')).toBeTruthy();
  });

  it('has no translation card in Arabic', async () => {
    await reader('ar', 6274);
    expect(await screen.findByTestId('hadith-arabic-text')).toBeTruthy();
    expect(screen.queryByTestId('hadith-translation')).toBeNull();
    expect(screen.queryByTestId('hadith-no-translation')).toBeNull();
  });

  it('lists topics in French and counts the translated hadiths', async () => {
    await renderWithApp(<HadithScreen onOpenCategory={jest.fn()} onOpenHadith={jest.fn()} />, { settings: { ...DEFAULT_SETTINGS, language: 'fr' } });
    const fr = hadithData('fr');
    expect((await screen.findByTestId('hadith-arabic-root-5')).props.children).toBe(fr.tr!.categoryTitles[5]);
    expect(screen.getByText(/traduits$/)).toBeTruthy();
  });
});
