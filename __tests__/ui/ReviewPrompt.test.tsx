/**
 * «قيّمنا على المتجر» (Mohamed, 30 Dec): the card on the 4th counted open, on home only. «قيّم» goes to the store and
 * the card waits; «قيّمت من قبل» ends it; put away, or after writing to us, it comes back later. No item in «المزيد».
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { ASK_AT_OPENS } from '../../src/domain/reviewPrompt';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { AppShell } from '../../src/ui/AppShell';
import { ar } from '../../src/i18n/strings.ar';
import { STRINGS } from '../../src/i18n/strings';
import { renderWithApp } from '../helpers';

const mockRate = jest.fn(() => Promise.resolve('sheet'));
jest.mock('../../src/services/reviewPrompt', () => {
  const real = jest.requireActual('../../src/services/reviewPrompt');
  return { ...real, rateInStore: () => mockRate() };
});

const KEY = 'reviewPrompt.v1';
const H = 60 * 60 * 1000;
const shell = <AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />;
const settings = { ...DEFAULT_SETTINGS, onboarded: true };

/** Stored state as if the app was opened `opens` times, the first two days ago, the last 5 hours ago. */
async function seed(extra: Record<string, unknown> = {}) {
  const now = Date.now();
  await AsyncStorage.setItem(KEY, JSON.stringify({ opens: ASK_AT_OPENS - 1, firstAt: now - 48 * H, lastAt: now - 5 * H, asks: 0, nextAt: ASK_AT_OPENS, closed: null, ...extra }));
}
const stored = async () => JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}');

beforeEach(async () => {
  await AsyncStorage.clear();
  mockRate.mockClear();
});

describe('the card', () => {
  it('shows on the 4th counted open with his words and the link', async () => {
    await seed();
    await renderWithApp(shell, { settings });
    expect(await screen.findByTestId('review-prompt', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByTestId('review-body').props.children).toBe(ar.review.body);
    expect(screen.getByText('قيّمنا على المتجر')).toBeTruthy();
    expect(ar.review.body).toContain('فرحم الله امرأً أهدى إليّ عيوبي');
    expect(screen.getByTestId('review-link-latin').props.children).toBe('sabil-elmomneen.org/contact');
    expect((await stored()).opens).toBe(ASK_AT_OPENS);
  });

  it('is not shown before the 4th open, nor on the first day', async () => {
    await seed({ opens: 1 });
    await renderWithApp(shell, { settings });
    await new Promise((r) => setTimeout(r, 3200));
    expect(screen.queryByTestId('review-prompt')).toBeNull();
    await AsyncStorage.clear();
    await seed({ firstAt: Date.now() - 6 * H });
    await renderWithApp(shell, { settings });
    await new Promise((r) => setTimeout(r, 3200));
    expect(screen.queryByTestId('review-prompt')).toBeNull();
  });

  it('«قيّم» goes to the store and waits: only «قيّمت من قبل» ends the asking', async () => {
    await seed();
    await renderWithApp(shell, { settings });
    await fireEvent.press(await screen.findByTestId('review-rate', {}, { timeout: 5000 }));
    expect(mockRate).toHaveBeenCalledTimes(1);
    await waitFor(async () => expect(await stored()).toMatchObject({ closed: null, asks: 1, nextAt: ASK_AT_OPENS + 5 }));
    expect(screen.getByTestId('review-prompt')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('review-rated'));
    await waitFor(async () => expect((await stored()).closed).toBe('rated'));
    expect(screen.queryByTestId('review-prompt')).toBeNull();
  });

  it('put away after the store, it is one ask and comes back later', async () => {
    await seed();
    await renderWithApp(shell, { settings });
    await fireEvent.press(await screen.findByTestId('review-rate', {}, { timeout: 5000 }));
    await fireEvent.press(screen.getByTestId('review-later'));
    expect(screen.queryByTestId('review-prompt')).toBeNull();
    await waitFor(async () => expect(await stored()).toMatchObject({ closed: null, asks: 1, nextAt: ASK_AT_OPENS + 5 }));
  });

  it('the link opens our page to write to us, and the card comes back later', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    await seed({ asks: 1 });
    await renderWithApp(shell, { settings });
    await fireEvent.press(await screen.findByTestId('review-write', {}, { timeout: 5000 }));
    expect(open).toHaveBeenCalledWith('https://sabil-elmomneen.org/contact?app=muslim-shield');
    await waitFor(async () => expect(await stored()).toMatchObject({ closed: null, nextAt: ASK_AT_OPENS + 10 }));
    open.mockRestore();
  });

  it('waits until the tour is done', async () => {
    await seed();
    await renderWithApp(shell, { settings: DEFAULT_SETTINGS });
    await new Promise((r) => setTimeout(r, 3200));
    expect(screen.queryByTestId('review-prompt')).toBeNull();
  });

  it('has the same parts in every language', () => {
    for (const s of Object.values(STRINGS)) expect(Object.keys(s.review).sort()).toEqual(['body', 'later', 'rate', 'rated', 'title']);
  });
});

describe('«المزيد»', () => {
  it('has no rating item: Mohamed did not ask for one (21 Dec)', async () => {
    await renderWithApp(shell, { settings });
    await fireEvent.press(screen.getAllByText(ar.tabs.more)[0]);
    await screen.findByTestId('more-settings');
    expect(screen.queryByTestId('more-rate')).toBeNull();
  });
});
