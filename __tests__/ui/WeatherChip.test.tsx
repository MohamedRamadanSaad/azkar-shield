/** The temperature on home, and its switch (Mohamed, 16 Dec). */
import { screen, waitFor } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { Weather } from '../../src/domain/weather';
import { HomeScreen } from '../../src/ui/screens/HomeScreen';
import { renderWithApp } from '../helpers';

const NOW = new Date(2026, 11, 16, 19, 0);
const loc = DEFAULT_SETTINGS.location;
const reading: Weather = { at: NOW.getTime() - 60_000, lat: Math.round(loc.latitude * 100) / 100, lon: Math.round(loc.longitude * 100) / 100, temp: 19, max: 24, min: 11, code: 0, day: false };
const deps = { load: jest.fn(async () => reading), fetch: jest.fn(async () => null) };
const home = <HomeScreen onOpenAzkar={jest.fn()} weather={deps} />;

describe('the temperature in the next-prayer card', () => {
  it('shows the kept reading with the sky and the day\'s high and low', async () => {
    await renderWithApp(home, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: NOW });
    expect((await screen.findByTestId('weather-temp')).props.children).toBe('١٩°');
    expect(screen.getByTestId('weather-chip').props.accessibilityLabel).toBe('درجة الحرارة ١٩°، صافٍ، العظمى ٢٤° والصغرى ١١°');
  });

  it('is gone when switched off in Settings', async () => {
    await renderWithApp(home, { settings: { ...DEFAULT_SETTINGS, onboarded: true, showWeather: false }, now: NOW });
    expect(await screen.findByTestId('next-card')).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId('weather-chip')).toBeNull());
  });

  it('hides a reading from more than two hours ago (offline)', async () => {
    const old = { load: jest.fn(async () => ({ ...reading, at: NOW.getTime() - 3 * 3_600_000 })), fetch: jest.fn(async () => null) };
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} weather={old} />, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: NOW });
    expect(await screen.findByTestId('next-card')).toBeTruthy();
    expect(screen.queryByTestId('weather-chip')).toBeNull();
  });
});
