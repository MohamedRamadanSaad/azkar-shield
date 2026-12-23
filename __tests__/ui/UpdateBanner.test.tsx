/**
 * «تحديث متاح» (Mohamed, 16 Dec): Google Play tells each phone which build it may have; home
 * shows a calm notice for it, «حدِّث الآن» opens Play's update, and the cross hides it until the
 * next build.
 */
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { offerUpdate } from '../../src/domain/appUpdate';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { AppShell } from '../../src/ui/AppShell';
import { renderWithApp } from '../helpers';

const mockOpen = jest.fn(() => Promise.resolve());
let mockStore = 142;
jest.mock('../../src/services/appUpdate', () => ({
  installedBuild: () => 141,
  availableBuild: () => Promise.resolve(mockStore),
  openUpdate: () => mockOpen(),
  fetchUpdateConfig: () => Promise.resolve(null),
}));

const NOW = new Date(2026, 11, 16, 13, 0);
const shell = <AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />;

describe('offerUpdate', () => {
  it('offers only a newer build that was not closed, and never beside a forced update', () => {
    expect(offerUpdate(141, 142, 0, false)).toBe(true);
    expect(offerUpdate(141, 0, 0, false)).toBe(false);
    expect(offerUpdate(142, 142, 0, false)).toBe(false);
    expect(offerUpdate(141, 142, 142, false)).toBe(false);
    expect(offerUpdate(141, 143, 142, false)).toBe(true);
    expect(offerUpdate(141, 142, 0, true)).toBe(false);
    expect(offerUpdate(null, 142, 0, false)).toBe(false);
  });
});

describe('the notice on home', () => {
  beforeEach(() => {
    mockOpen.mockClear();
    mockStore = 142;
  });

  it('opens Play\'s update from «حدِّث الآن»', async () => {
    await renderWithApp(shell, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: NOW });
    expect(await screen.findByTestId('update-banner')).toBeTruthy();
    expect(screen.getByText('السلام عليكم ورحمة الله وبركاته')).toBeTruthy();
    expect(screen.getByText('توجد تحسينات، كرمًا حدِّث التطبيق 🍀')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('update-banner-go'));
    expect(mockOpen).toHaveBeenCalledTimes(1);
  });

  it('hides until the next build once closed', async () => {
    const { services } = await renderWithApp(shell, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: NOW });
    await fireEvent.press(await screen.findByTestId('update-banner-close'));
    const saved = (services.saveSettings as jest.Mock).mock.calls.at(-1)?.[0] as Settings;
    expect(saved.updateDismissed).toBe(142);
    await waitFor(() => expect(screen.queryByTestId('update-banner')).toBeNull());
  });

  it('shows nothing when Play has nothing newer', async () => {
    mockStore = 0;
    await renderWithApp(shell, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: NOW });
    expect(await screen.findByTestId('home-screen')).toBeTruthy();
    expect(screen.queryByTestId('update-banner')).toBeNull();
  });
});
