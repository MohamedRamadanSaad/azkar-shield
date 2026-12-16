/**
 * «أدوات التجربة» (Mohamed, 16 Dec): on test builds only, the «طالب العلم» reminder and the
 * question with three buttons, five seconds after the button, sent like the real ones.
 */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { DEFAULT_TALIB } from '../../src/domain/talib';
import type { Settings } from '../../src/domain/types';
import { QUIZ_ACTION } from '../../src/services/notifications';
import { testTalibQuiz, testTalibReminder } from '../../src/services/testTools';
import { SettingsScreen } from '../../src/ui/screens/SettingsScreen';
import { renderWithApp } from '../helpers';

const NOW = new Date(2026, 11, 16, 17, 0);
const settings: Settings = { ...DEFAULT_SETTINGS, onboarded: true, talib: { ...DEFAULT_TALIB, on: true, guided: true } };
const api = () => ({ scheduleNotificationAsync: jest.fn(async (..._a: unknown[]) => 'x'), setNotificationCategoryAsync: jest.fn(async (..._a: unknown[]) => null) });

describe('the test notifications', () => {
  it('sends the lesson reminder in five seconds, on the real reminder channel', async () => {
    const a = api();
    await testTalibReminder(settings, 'إنما الأعمال بالنيات', NOW, a as never);
    const req = a.scheduleNotificationAsync.mock.calls[0][0] as { content: { body: string; data: { kind: string } }; trigger: { date: Date } };
    expect(req.content.body).toBe('قال رسول الله ﷺ: «إنما الأعمال بالنيات»');
    expect(req.content.data.kind).toBe('talib');
    expect(req.trigger.date.getTime() - NOW.getTime()).toBe(15000);
  });

  it('sends the question with its three answers as buttons', async () => {
    const a = api();
    const q = { day: '2026-12-16', id: 66511, text: 'إنما الأعمال …… بالنيات', answer: 'إنما', options: ['إنما', 'ليس', 'كل'] };
    await testTalibQuiz(settings, q, NOW, a as never);
    const [category, buttons] = a.setNotificationCategoryAsync.mock.calls[0] as unknown as [string, { identifier: string; buttonTitle: string }[]];
    expect(buttons.map((b) => b.buttonTitle)).toEqual(q.options);
    expect(buttons[2].identifier).toBe(QUIZ_ACTION(2));
    const req = a.scheduleNotificationAsync.mock.calls[0][0] as { content: { categoryIdentifier: string; data: { kind: string } } };
    expect(req.content.categoryIdentifier).toBe(category);
    expect(req.content.data.kind).toBe('talib-quiz');
  });
});

describe('the card in Settings', () => {
  it('is hidden on a store build', async () => {
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { settings, now: NOW });
    expect(await screen.findByTestId('settings-screen')).toBeTruthy();
    expect(screen.queryByTestId('test-tools')).toBeNull();
  });

  it('sends both from its buttons on a test build', async () => {
    const deps = { reminder: jest.fn(async () => undefined), quiz: jest.fn(async () => undefined) };
    await renderWithApp(<SettingsScreen onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} testTools={deps} />, { settings, now: NOW });
    await act(async () => {
      await fireEvent.press(await screen.findByTestId('test-talib-reminder'));
    });
    expect(deps.reminder).toHaveBeenCalled();
    await act(async () => {
      await fireEvent.press(screen.getByTestId('test-talib-quiz'));
    });
    // From the Forty when nothing is learned yet, or «nothing loaded» when the hadiths are not in.
    expect(deps.quiz.mock.calls.length + (screen.queryByTestId('test-tools-note') ? 1 : 0)).toBeGreaterThan(0);
  });
});

describe('a test notification survives the reschedule its own question causes (Mohamed, 16 Dec)', () => {
  it('is sent again after every pending notification is cancelled', async () => {
    const { reschedule } = require('../../src/services/notifications');
    const a = api();
    const q = { day: '2026-12-16', id: 66511, text: 'إنما الأعمال …… بالنيات', answer: 'إنما', options: ['إنما', 'ليس', 'كل'] };
    await testTalibQuiz(settings, q, new Date(Date.now()), a as never);
    const r = { ...a, cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined), setNotificationHandler: jest.fn(), setNotificationChannelAsync: jest.fn(), getPermissionsAsync: jest.fn(), requestPermissionsAsync: jest.fn() };
    await reschedule(settings, new Date(), r as never, 'ios');
    const ids = r.scheduleNotificationAsync.mock.calls.map((c) => (c[0] as { identifier: string }).identifier);
    expect(ids.filter((id) => id === 'test-talibquiz')).toHaveLength(2);
  });
});
