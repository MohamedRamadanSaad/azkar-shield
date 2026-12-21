/**
 * «قيِّم درع المسلم» (Mohamed, 21 Dec, design ب): the card on the 4th counted open, on home only;
 * «قيِّم في المتجر» goes to Play, «أرسل ملاحظة» writes to us, «لاحقًا» and «لا تسألني» are kept; and a
 * permanent «قيّم التطبيق في المتجر» in «المزيد».
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ASK_AT_OPENS, SNOOZE_OPENS } from '../../src/domain/reviewPrompt';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { AppShell } from '../../src/ui/AppShell';
import { ar } from '../../src/i18n/strings.ar';
import { en } from '../../src/i18n/strings.en';
import { renderWithApp } from '../helpers';

const mockRate = jest.fn(() => Promise.resolve('sheet'));
const mockFeedback = jest.fn();
jest.mock('../../src/services/reviewPrompt', () => {
  const real = jest.requireActual('../../src/services/reviewPrompt');
  return { ...real, rateInStore: () => mockRate(), sendFeedback: (s: string, b: string) => mockFeedback(s, b) };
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
  mockFeedback.mockClear();
});

describe('the card', () => {
  it('shows on the 4th counted open with the text and the saying\'s source', async () => {
    await seed();
    await renderWithApp(shell, { settings });
    expect(await screen.findByTestId('review-prompt', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByTestId('review-body').props.children).toBe(ar.review.body);
    expect(ar.review.body).toContain('رحم الله من أهدى إليّ عيوبي');
    expect(screen.getByTestId('review-source').props.children).toContain('٦٤٩');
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

  it('«قيِّم في المتجر» goes to Play and never asks again', async () => {
    await seed();
    await renderWithApp(shell, { settings });
    await fireEvent.press(await screen.findByTestId('review-rate', {}, { timeout: 5000 }));
    expect(mockRate).toHaveBeenCalledTimes(1);
    await waitFor(async () => expect((await stored()).closed).toBe('done'));
    expect(screen.queryByTestId('review-prompt')).toBeNull();
  });

  it('«أرسل ملاحظة» writes to us with the version, and asks again later', async () => {
    await seed();
    await renderWithApp(shell, { settings });
    await fireEvent.press(await screen.findByTestId('review-feedback', {}, { timeout: 5000 }));
    expect(mockFeedback).toHaveBeenCalledWith(ar.review.feedbackSubject, expect.stringContaining('الإصدار'));
    await waitFor(async () => expect((await stored()).nextAt).toBe(ASK_AT_OPENS + SNOOZE_OPENS));
    expect((await stored()).closed).toBeNull();
  });

  it('«لاحقًا» waits five more opens; «لا تسألني» closes it for good', async () => {
    await seed();
    await renderWithApp(shell, { settings });
    await fireEvent.press(await screen.findByTestId('review-later', {}, { timeout: 5000 }));
    await waitFor(async () => expect((await stored()).nextAt).toBe(ASK_AT_OPENS + SNOOZE_OPENS));
    await AsyncStorage.clear();
    await seed();
    await renderWithApp(shell, { settings });
    await fireEvent.press(await screen.findByTestId('review-never', {}, { timeout: 5000 }));
    await waitFor(async () => expect((await stored()).closed).toBe('never'));
  });

  it('waits until the tour is done', async () => {
    await seed();
    await renderWithApp(shell, { settings: DEFAULT_SETTINGS });
    await new Promise((r) => setTimeout(r, 3200));
    expect(screen.queryByTestId('review-prompt')).toBeNull();
  });

  it('has the same parts in every language', () => {
    for (const s of [en]) expect(Object.keys(s.review).sort()).toEqual(Object.keys(ar.review).sort());
    expect(en.review.body).toMatch(/ʿUmar/);
  });
});

describe('«المزيد»', () => {
  it('has a permanent «قيّم التطبيق في المتجر» that goes to Play', async () => {
    await renderWithApp(shell, { settings });
    await fireEvent.press(screen.getAllByText(ar.tabs.more)[0]);
    await fireEvent.press(await screen.findByText(ar.about.rate));
    expect(mockRate).toHaveBeenCalledTimes(1);
  });
});
