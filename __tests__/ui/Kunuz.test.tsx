/** «مكتبة المواقع الإسلامية» (Mohamed, 22 Dec, board «kunuz», design أ): the sites by section, the search, opening and saving. */
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { KUNUZ } from '../../src/data/kunuz';
import { cleanKunuz, foldArabic, KUNUZ_ALL, kunuzHost, kunuzUrl, searchKunuz } from '../../src/domain/kunuz';
import { mergeSettings } from '../../src/domain/settings';
import { strings } from '../../src/i18n/strings';
import { AppShell } from '../../src/ui/AppShell';
import { at, renderWithApp } from '../helpers';

const press = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};
const shell = () => <AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />;
const ar = strings('ar');

describe('the sites', () => {
  it('are fourteen sections under four headings, every address once and well formed', () => {
    expect(KUNUZ).toHaveLength(14);
    expect(new Set(KUNUZ.map((s) => s.group)).size).toBe(4);
    expect(new Set(KUNUZ_ALL.map((s) => s.at)).size).toBe(KUNUZ_ALL.length);
    for (const s of KUNUZ_ALL) {
      expect(new URL(kunuzUrl(s)).protocol).toBe('https:');
      expect([s.at, /[\u0600-\u06FF]/.test(s.name), s.name === s.name.trim()]).toEqual([s.at, true, true]);
      expect(kunuzHost(s)).toMatch(/^[a-z0-9.-]+\.[a-z]+$/);
      // Social pages, news and the disputes of sects were left out of the directory's list.
      expect(s.at).not.toMatch(/facebook|twitter|^x\.com|t\.me|forum|\/vb\//);
    }
  });

  it('are found by name, address or section, whatever the hamza and the marks', () => {
    const name = (s: (typeof KUNUZ)[number]) => ar.kunuz.sections[s.id];
    expect(searchKunuz('الالوكه', name).length + searchKunuz('الوكة', name).length).toBeGreaterThan(0);
    expect(searchKunuz('tafsir.app', name).map((s) => s.at)).toContain('tafsir.app');
    expect(searchKunuz('الحفظ والتجويد', name).length).toBeGreaterThanOrEqual(KUNUZ.find((s) => s.id === 'hifz')!.sites.length);
    expect(searchKunuz('   ', name)).toEqual([]);
    expect(foldArabic('الأُلوكة')).toBe('الالوكه');
  });

  it('keep only known addresses among the saved', () => {
    expect(cleanKunuz(['tafsir.app', 'tafsir.app', 'evil.example', 3])).toEqual(['tafsir.app']);
    expect(mergeSettings({ kunuzSaved: 'x' } as never).kunuzSaved).toEqual([]);
  });
});

describe('the page', () => {
  let open: jest.SpyInstance;
  beforeEach(() => {
    open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  });
  afterEach(() => open.mockRestore());

  it('opens from «الأدوات», a section, a site in the browser; back returns to the sections', async () => {
    await renderWithApp(shell(), { now: at(13) });
    await press('tab-more');
    await press('more-kunuz');
    await waitFor(() => expect(screen.getByTestId('kunuz-screen')).toBeTruthy());
    for (const s of KUNUZ) expect(screen.getByTestId(`kunuz-${s.id}`)).toBeTruthy();
    expect(screen.queryByTestId('kunuz-saved')).toBeNull();
    await press('kunuz-tafsir');
    await waitFor(() => expect(screen.getByTestId('kunuz-sites')).toBeTruthy());
    const first = KUNUZ.find((s) => s.id === 'tafsir')!.sites[0];
    await press(`kunuz-site-${first.at}`);
    expect(open).toHaveBeenCalledWith(`https://${first.at}`);
    await press(`kunuz-save-${first.at}`);
    await press('top-back');
    await waitFor(() => expect(screen.getByTestId('kunuz-saved')).toBeTruthy());
  });

  it('searches every site at once', async () => {
    await renderWithApp(shell(), { now: at(13) });
    await press('tab-more');
    await press('more-kunuz');
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('kunuz-search'), 'الباحث القرآني');
    });
    expect(screen.getByTestId('kunuz-site-tafsir.app')).toBeTruthy();
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('kunuz-search'), 'ظظظظ');
    });
    expect(screen.getByTestId('kunuz-empty')).toBeTruthy();
  });
});
