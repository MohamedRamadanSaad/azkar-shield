/**
 * The first-launch tour (6 Dec): a new install opens on it, asks for the location so the prayer
 * times follow the reader's place instead of Riyadh, and ends for good on «تخطٍّ» or «ابدأ».
 * Also the mushaf's text ignores the phone's font-size setting (a reader's phone, 6 Dec).
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import { AppShell } from '../../src/ui/AppShell';
import { ONBOARDING_STEPS } from '../../src/ui/components/Onboarding';
import { MushafPage } from '../../src/ui/mushaf/MushafPage';
import { MUSHAF_DAY } from '../../src/ui/mushaf/mushafArt';
import { ALL_SHOWN, renderWithApp } from '../helpers';

const NEW_INSTALL = { ...ALL_SHOWN, onboarded: false };
const JEDDAH = { latitude: 21.54, longitude: 39.17, label: 'جدة', method: 'ummalqura' as const };

/** A press whose state update has landed before the next line looks. */
const press = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};

const shell = (props: Partial<Parameters<typeof AppShell>[0]> = {}) => (
  <AppShell onRequestLocation={jest.fn(async () => null)} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} {...props} />
);

describe('first-launch tour', () => {
  it('starts on a new install and not for someone who used an earlier version', () => {
    expect(DEFAULT_SETTINGS.onboarded).toBe(false);
    expect(mergeSettings(undefined).onboarded).toBe(false);
    expect(mergeSettings({}).onboarded).toBe(false);
    // Settings stored before the tour existed carry a version and no «onboarded».
    expect(mergeSettings({ settingsVersion: 7 }).onboarded).toBe(true);
    expect(mergeSettings({ settingsVersion: 7, onboarded: false }).onboarded).toBe(false);
    expect(mergeSettings({ onboarded: true }).onboarded).toBe(true);
  });

  it('covers the app on a new install and is gone once onboarded', async () => {
    await renderWithApp(shell(), { settings: NEW_INSTALL });
    expect(await screen.findByTestId('onboarding')).toBeTruthy();
    expect(screen.getByTestId('onboarding-title-welcome')).toBeTruthy();
    await press('onboarding-skip');
    await waitFor(() => expect(screen.queryByTestId('onboarding')).toBeNull());
  });

  it('never shows for the test default (onboarded)', async () => {
    await renderWithApp(shell());
    await screen.findByTestId('tab-home');
    expect(screen.queryByTestId('onboarding')).toBeNull();
  });

  it('asks for the location on its second card and moves the prayer times there', async () => {
    const onRequestLocation = jest.fn(async () => JEDDAH);
    const { services } = await renderWithApp(shell({ onRequestLocation }), { settings: NEW_INSTALL });
    await screen.findByTestId('onboarding-next');
    await press('onboarding-next');
    expect(screen.getByTestId('onboarding-title-location')).toBeTruthy();
    expect(screen.getByTestId('onboarding-place').props.children).toContain('الرياض');
    await press('onboarding-use-location');
    expect(onRequestLocation).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId('onboarding-loc-done')).toBeTruthy();
    expect(screen.getByTestId('onboarding-place').props.children).toContain('جدة');
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ location: expect.objectContaining({ label: 'جدة' }) })));
  });

  it('says so when the location is refused, and goes on with «لاحقًا»', async () => {
    await renderWithApp(shell(), { settings: NEW_INSTALL });
    await screen.findByTestId('onboarding-next');
    await press('onboarding-next');
    await press('onboarding-use-location');
    expect(await screen.findByTestId('onboarding-loc-failed')).toBeTruthy();
    expect(screen.getByText('لاحقًا')).toBeTruthy();
    await press('onboarding-next');
    expect(screen.getByTestId('onboarding-title-azkar')).toBeTruthy();
  });

  it('asks for notifications on the adhan card and ends with «ابدأ» on the last one', async () => {
    const onAskNotifications = jest.fn(async () => true);
    const { services } = await renderWithApp(shell({ onAskNotifications }), { settings: NEW_INSTALL });
    await screen.findByTestId('onboarding');
    for (let k = 0; k < ONBOARDING_STEPS.indexOf('adhan'); k++) await press('onboarding-next');
    expect(screen.getByTestId('onboarding-title-adhan')).toBeTruthy();
    await press('onboarding-notif');
    expect(onAskNotifications).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId('onboarding-notif-done')).toBeTruthy();
    await press('onboarding-next');
    expect(screen.getByTestId('onboarding-title-widget')).toBeTruthy();
    expect(screen.queryByTestId('onboarding-skip')).toBeNull();
    await press('onboarding-back');
    expect(screen.getByTestId('onboarding-title-adhan')).toBeTruthy();
    await press('onboarding-next');
    await press('onboarding-start');
    await waitFor(() => expect(screen.queryByTestId('onboarding')).toBeNull());
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ onboarded: true })));
  });
});

describe('the mushaf and the phone’s font size', () => {
  it('draws every text of the page at the size it computes, whatever the system font scale', async () => {
    const lines = [
      { k: 'sura' as const, t: 'سُورَةُ الفَاتِحَةِ' },
      { k: 'bsm' as const, t: 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ' },
      { k: 'txt' as const, w: 12, p: [[1, 'ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ']] as [number, string][] },
    ];
    await renderWithApp(
      <MushafPage page={3} lines={lines as never} width={360} height={600} c={MUSHAF_DAY} tints={{}} onAyah={jest.fn()} ayahLabel={() => ''} />,
    );
    type Node = { type: string; props: Record<string, unknown>; children: (Node | string)[] | null };
    const texts: Node[] = [];
    const walk = (n: Node | string | null) => {
      if (!n || typeof n === 'string') return;
      if (n.type === 'Text') texts.push(n);
      n.children?.forEach(walk);
    };
    const tree = screen.toJSON() as Node | Node[];
    (Array.isArray(tree) ? tree : [tree]).forEach(walk);
    expect(texts.length).toBeGreaterThan(3);
    for (const t of texts) expect(t.props.allowFontScaling).toBe(false);
  });

  it.each([false, true])('draws the basmala word by word, so «الرحيم» can never wrap out of its line (bold %s; Mohamed, 17 Dec)', async (bold) => {
    const lines = [
      { k: 'sura' as const, t: 'سُورَةُ الأَنفَالِ', s: 8 },
      { k: 'bsm' as const, t: 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ' },
      { k: 'txt' as const, w: 12, p: [[1, 'يَسۡـَٔلُونَكَ عَنِ ٱلۡأَنفَالِ']] as [number, string][] },
    ];
    {
      await renderWithApp(
        <MushafPage page={177} lines={lines as never} width={320} height={560} c={MUSHAF_DAY} tints={{}} onAyah={jest.fn()} ayahLabel={() => ''} bold={bold} />,
      );
      type Node = { type: string; props: Record<string, unknown>; children: (Node | string)[] | null };
      let row: Node | null = null;
      const find = (n: Node | string | null) => {
        if (!n || typeof n === 'string') return;
        if (n.props.testID === 'mushaf-basmala') row = n;
        n.children?.forEach(find);
      };
      const tree = screen.toJSON() as Node | Node[];
      (Array.isArray(tree) ? tree : [tree]).forEach(find);
      // Each word its own Text, and together exactly the source, letter for letter, in order.
      const flat = (n: Node | string | null): string => (!n ? '' : typeof n === 'string' ? n : (n.children ?? []).map(flat).join(''));
      const words: string[] = [];
      const texts = (n: Node | string | null) => {
        if (!n || typeof n === 'string') return;
        if (n.type === 'Text') words.push(flat(n).replace(/\u00a0/g, ''));
        else n.children?.forEach(texts);
      };
      texts(row);
      expect(words).toHaveLength(4);
      expect(words.join(' ')).toBe(lines[1].t);
    }
  });
});
