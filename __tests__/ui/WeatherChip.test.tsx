/** The temperature on home, and its switch (Mohamed, 16 Dec). */
import { screen, waitFor, within } from '@testing-library/react-native';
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

describe('the weather beside each prayer (Mohamed, 21 Dec, design أ)', () => {
  const day0 = new Date(2026, 11, 16, 0, 0).getTime();
  const hours = Array.from({ length: 48 }, (_, i) => ({ t: day0 + i * 3_600_000, temp: 10 + (i % 24), code: i % 24 === 18 ? 61 : 0 }));
  const withHours: Weather = { ...reading, hours };

  it('shows that hour\'s degrees and sky in each prayer row, the passed ones faded', async () => {
    const noon = new Date(2026, 11, 16, 13, 0);
    const deps2b = { load: jest.fn(async () => ({ ...withHours, at: noon.getTime() - 60_000 })), fetch: jest.fn(async () => null) };
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} weather={deps2b} />, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: noon });
    // Sunrise too (Mohamed, 26 Dec).
    for (const id of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) expect(await screen.findByTestId(`prayer-weather-${id}`)).toBeTruthy();
    // At 13:00 Fajr has passed: faded; Isha is still to come: not faded.
    const style = (id: string) => [screen.getByTestId(`prayer-weather-${id}`).props.style].flat(3);
    expect(style('fajr').some((x: { opacity?: number } | undefined) => x?.opacity === 0.55)).toBe(true);
    expect(style('isha').some((x: { opacity?: number } | undefined) => x?.opacity === 0.55)).toBe(false);
    // The hour forecasts a number, and the label says the sky in words.
    expect(screen.getByTestId('prayer-weather-dhuhr').props.accessibilityLabel).toMatch(/°/);
  });

  it('stands the degrees under each other: every row takes the widest reading and the widest time (Mohamed, 21 Dec)', async () => {
    const noon = new Date(2026, 11, 16, 13, 0);
    const d = { load: jest.fn(async () => ({ ...withHours, at: noon.getTime() - 60_000 })), fetch: jest.fn(async () => null) };
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} weather={d} />, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: noon });
    const ids = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
    for (const id of ids) await screen.findByTestId(`prayer-weather-${id}`);
    // Nothing is measured: every row carries, unseen, the same widest name, countdown, reading and time.
    const held = (id: string) => {
      const cell = within(screen.getByTestId(id));
      const seen = cell.getAllByText(/./).length;
      const all = cell.getAllByText(/./, { includeHiddenElements: true }).map((x) => String(x.props.children));
      return all.slice(0, all.length - seen);
    };
    for (const cell of ['name', 'weather', 'time']) {
      const rows = ids.map((id) => held(`prayer-${cell}-cell-${id}`));
      expect(rows[0].length).toBeGreaterThan(0);
      for (const row of rows) expect(row).toEqual(rows[0]);
    }
    expect(held('prayer-name-cell-asr')).toContain('بعد ٣٣ س ٣٣ د ');
  });

  it('keeps each countdown on one line at every hour of the day, with nothing left from an earlier hour (Mohamed, 25 Dec)', async () => {
    const evening = new Date(2026, 11, 16, 17, 30);
    const none = { load: jest.fn(async () => null), fetch: jest.fn(async () => null) };
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} weather={none} />, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: evening });
    const line = await screen.findByTestId('prayer-left-isha');
    expect(line.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true });
    const room = () => within(screen.getByTestId('prayer-name-cell-isha')).getByText('بعد ٣٣ س ٣٣ د', { includeHiddenElements: true });
    // Only Isha is left and its countdown is short, yet the column already holds the longest a day can have.
    expect(room()).toBeTruthy();
  });

  it('shows nothing beside the prayers when the reading has no hours (offline or an old reading)', async () => {
    await renderWithApp(home, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: NOW });
    expect(await screen.findByTestId('weather-chip')).toBeTruthy();
    expect(screen.queryByTestId('prayer-weather-dhuhr')).toBeNull();
  });

  it('draws the sun after sunrise even if the reading was fetched in the night (the 6:51 moon)', async () => {
    const morning = new Date(2026, 11, 16, 9, 0);
    const night = { ...reading, at: morning.getTime() - 25 * 60_000, day: false };
    const deps3 = { load: jest.fn(async () => night), fetch: jest.fn(async () => null) };
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} weather={deps3} />, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: morning });
    expect((await screen.findByTestId('weather-chip')).props.accessibilityLabel).toContain('مشمس');
  });
});

describe('the sky as it is, on the card (board «weathericons», 21 Dec)', () => {
  const noon = new Date(2026, 11, 16, 12, 0);
  it('code 3 under thin high cloud and full sunshine: «غائم جزئيًا», with the weather on the sun of the card\'s arc', async () => {
    const thin = { ...reading, at: noon.getTime() - 60_000, code: 3, day: true, clouds: { low: 0, mid: 0, high: 100, sun: 1 } };
    const d = { load: jest.fn(async () => thin), fetch: jest.fn(async () => null) };
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} weather={d} />, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: noon });
    await waitFor(() => expect(screen.getByTestId('weather-chip').props.accessibilityLabel).toContain('غائم جزئيًا'));
    expect(await screen.findByTestId('sky-weather')).toBeTruthy();
  });

  it('a reading kept from before (no clouds) stays as it was drawn: code 3 «غائم»', async () => {
    const old = { ...reading, at: noon.getTime() - 60_000, code: 3, day: true };
    const d = { load: jest.fn(async () => old), fetch: jest.fn(async () => null) };
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} weather={d} />, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: noon });
    await waitFor(() => expect(screen.getByTestId('weather-chip').props.accessibilityLabel).toContain('، غائم،'));
  });

  it('no weather on the arc without a reading', async () => {
    const none = { load: jest.fn(async () => null), fetch: jest.fn(async () => null) };
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} weather={none} />, { settings: { ...DEFAULT_SETTINGS, onboarded: true }, now: noon });
    expect(await screen.findByTestId('next-card')).toBeTruthy();
    expect(screen.queryByTestId('sky-weather')).toBeNull();
  });
});
