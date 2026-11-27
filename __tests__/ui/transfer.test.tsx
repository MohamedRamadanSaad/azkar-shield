import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, Linking, Text } from 'react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { importUrl, makeBackup } from '../../src/domain/backup';
import { TransferCard } from '../../src/ui/components/TransferCard';
import { useTransferLinks } from '../../src/ui/useDataTransfer';
import { useApp } from '../../src/state/AppState';
import { renderWithApp } from '../helpers';

const session = (day: string, kind: 'm' | 'e') => ({ day, kind, done: 30, total: 30, essentialDone: 8, taps: 400, completedAt: 1 });

function Listener() {
  useTransferLinks();
  const { settings } = useApp();
  return <Text testID="lang">{settings.language}</Text>;
}

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

describe('Settings transfer card', () => {
  it('asks the earlier install for its data', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderWithApp(<TransferCard />);
    expect(screen.getByText('نقل بياناتي من النسخة السابقة')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('transfer-button'));
    expect(open).toHaveBeenCalledWith('azkarshieldlegacy://export');
    expect(screen.queryByTestId('transfer-missing')).toBeNull();
  });

  it('says so when the earlier install has not been updated', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no activity'));
    await renderWithApp(<TransferCard />);
    await fireEvent.press(screen.getByTestId('transfer-button'));
    await waitFor(() => expect(screen.getByTestId('transfer-missing').props.children).toMatch(/ثبّت تحديثها أولًا/));
  });

  it('in the legacy build, sends this install\'s data to the new app', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderWithApp(<TransferCard legacy />, { stats: { sessions: [session('2026-11-18', 'm')], extras: {} } });
    expect(screen.getByText('نقل بياناتي إلى التطبيق الجديد')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('transfer-button'));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    const url = open.mock.calls[0][0] as string;
    expect(url.startsWith('muslimshield://import?d=')).toBe(true);
    expect(decodeURIComponent(url)).toContain('"day":"2026-11-18"');
  });
});

describe('import link', () => {
  it('asks first, then replaces settings and statistics', async () => {
    const backup = makeBackup({ ...DEFAULT_SETTINGS, language: 'en' }, EMPTY_PROGRESS, { sessions: [session('2026-11-10', 'm'), session('2026-11-11', 'e')], extras: { '2026-11-10': 12 } }, 1);
    jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(importUrl(backup));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { services } = await renderWithApp(<Listener />);
    await waitFor(() => expect(alert).toHaveBeenCalledTimes(1));
    const [title, text, buttons] = alert.mock.calls[0];
    expect(title).toBe('نقل البيانات');
    expect(text).toMatch(/هل تريد أن تحلّ محلّ بيانات هذا التطبيق؟/);
    expect(screen.getByTestId('lang').props.children).toBe(DEFAULT_SETTINGS.language);

    await act(async () => buttons!.find((b) => b.text === 'نقل')!.onPress!());
    await waitFor(() => expect(screen.getByTestId('lang').props.children).toBe('en'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ language: 'en' })));
    const stats = await services.stats.load('0000-01-01', '9999-12-31');
    expect(stats.sessions.map((s) => s.day).sort()).toEqual(['2026-11-10', '2026-11-11']);
    expect(stats.extras['2026-11-10']).toBe(12);
    await waitFor(() => expect(alert).toHaveBeenCalledTimes(2));
    expect(alert.mock.calls[1][0]).toBe('تم النقل');
  });

  it('ignores links that are not transfers', async () => {
    jest.spyOn(Linking, 'getInitialURL').mockResolvedValue('muslimshield://other');
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderWithApp(<Listener />);
    await act(async () => undefined);
    expect(alert).not.toHaveBeenCalled();
  });
});
