import { render, screen } from '@testing-library/react-native';
import App from '../../App';

jest.mock('@expo-google-fonts/ibm-plex-sans-arabic', () => ({ useFonts: () => [true] }));
jest.mock('@expo-google-fonts/amiri', () => ({ useFonts: () => [true] }));
jest.mock('../../src/services/notifications', () => ({
  configureNotificationHandler: jest.fn(),
  ensureChannels: jest.fn(async () => undefined),
  ensurePermission: jest.fn(async () => false),
  reschedule: jest.fn(async () => 0),
  exactAlarmsAllowed: jest.fn(async () => true),
  askExactAlarms: jest.fn(async () => true),
  notificationOpens: () => ({ subscribe: () => () => undefined }),
  adhanArrivals: () => ({ subscribe: () => () => undefined }),
}));
jest.mock('../../src/services/hijriSync', () => ({ refreshHijri: jest.fn(async () => false) }));

jest.mock('../../src/services/adhanPreview', () => ({ playPreview: jest.fn(async () => undefined), stopPreview: jest.fn() }));

describe('App', () => {
  it('boots to the home screen with fonts, storage and services wired', async () => {
    await render(<App />);
    expect(await screen.findByTestId('home-screen')).toBeTruthy();
    expect(screen.getByTestId('tab-azkar')).toBeTruthy();
  });
});
