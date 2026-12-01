import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { newPlan, type WirdPlan } from '../../src/domain/wird';
import { AppShell } from '../../src/ui/AppShell';
import { QuranNotesScreen } from '../../src/ui/screens/QuranNotesScreen';
import { QuranReaderScreen } from '../../src/ui/screens/QuranReaderScreen';
import { SourcesScreen } from '../../src/ui/screens/SourcesScreen';
import { WirdScreen } from '../../src/ui/screens/WirdScreen';
import { WirdSetupScreen } from '../../src/ui/screens/WirdSetupScreen';
import { renderWithApp } from '../helpers';

const plan30 = (over: Partial<WirdPlan> = {}): WirdPlan => ({ ...newPlan({ startDate: '2026-11-19', startAyah: 0, mode: { kind: 'days', days: 30 }, now: 1 }), ...over });
const withPlan = (plan: WirdPlan | null, extra: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, ...extra, wird: { ...DEFAULT_SETTINGS.wird, plan, ...(extra.wird ?? {}) } });
const lastSaved = (services: { saveSettings: jest.Mock }) => services.saveSettings.mock.calls[services.saveSettings.mock.calls.length - 1][0] as Settings;
const noop = { onRead: jest.fn(), onSetup: jest.fn(), onNotes: jest.fn(), onSources: jest.fn() };

describe('wird screen', () => {
  it('offers to start a khatma when there is no plan', async () => {
    const onSetup = jest.fn();
    await renderWithApp(<WirdScreen {...noop} onSetup={onSetup} />);
    await fireEvent.press(await screen.findByTestId('wird-start'));
    expect(onSetup).toHaveBeenCalled();
  });

  it('shows day one of a 30-day plan as the first juz, and marks it read', async () => {
    const { services } = await renderWithApp(<WirdScreen {...noop} />, { settings: withPlan(plan30()) });
    expect((await screen.findByTestId('wird-day')).props.children).toBe('اليوم ١ من ٣٠');
    expect(screen.getByTestId('wird-from').props.children).toBe('سورة الفاتحة، الآية ١');
    expect(screen.getByTestId('wird-to').props.children).toBe('سورة البقرة، الآية ١٤١');
    expect(screen.getByText('الجزء الأول')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('wird-mark'));
    expect(await screen.findByTestId('wird-done-today')).toBeTruthy();
    await waitFor(() => expect(lastSaved(services).wird.plan?.read).toBe(148));
  });

  it('asks how to continue after missed days, once', async () => {
    const { services } = await renderWithApp(<WirdScreen {...noop} />, { settings: withPlan(plan30({ startDate: '2026-11-16' })) });
    expect(await screen.findByText('فاتك ٣ أيام')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('wird-extend'));
    await waitFor(() => expect(lastSaved(services).wird.plan).toMatchObject({ missed: 'extend', missedSeen: 3 }));
    expect(screen.queryByTestId('wird-missed')).toBeNull();
  });

  it('shows the finished khatma with an empty place for the khatm dua', async () => {
    const done = plan30({ read: 6236, lastDoneDay: '2026-11-19', lastDone: { from: 6000, to: 6236 } });
    const settings: Settings = { ...DEFAULT_SETTINGS, wird: { ...DEFAULT_SETTINGS.wird, plan: done, history: [{ started: '2026-10-21', finished: '2026-11-19', days: 30 }] } };
    await renderWithApp(<WirdScreen {...noop} />, { settings });
    expect(await screen.findByTestId('wird-done')).toBeTruthy();
    expect(screen.getByTestId('wird-dua-slot')).toBeTruthy();
    expect(screen.getByText('فارغ عن قصد: لا يُضاف نص قبل أن يعتمده المراجع الشرعي.')).toBeTruthy();
  });
});

describe('wird setup', () => {
  it('starts a 7-day khatma from al-Fatiha', async () => {
    const onStarted = jest.fn();
    const { services } = await renderWithApp(<WirdSetupScreen onStarted={onStarted} />);
    await fireEvent.press(await screen.findByTestId('wird-days-7'));
    await fireEvent.press(screen.getByTestId('wird-begin'));
    expect(onStarted).toHaveBeenCalled();
    await waitFor(() => expect(lastSaved(services).wird.plan).toMatchObject({ startDate: '2026-11-19', startAyah: 0, mode: { kind: 'days', days: 7 } }));
  });

  it('starts by a daily amount from a chosen sura', async () => {
    const { services } = await renderWithApp(<WirdSetupScreen onStarted={jest.fn()} />);
    await fireEvent.press(await screen.findByTestId('wird-mode-amount').catch(() => screen.getByText('بالمقدار اليومي')));
    await fireEvent.press(screen.getByTestId('wird-unit-juz'));
    await fireEvent.press(screen.getByTestId('wird-from-sura'));
    await fireEvent.press(await screen.findByTestId('wird-sura-3'));
    await fireEvent.press(screen.getByTestId('wird-begin'));
    await waitFor(() => expect(lastSaved(services).wird.plan).toMatchObject({ startAyah: 293, mode: { kind: 'amount', unit: 'juz', amount: 1 } }));
  });
});

describe('Quran reader', () => {
  it('shows the sura header and the Tanzil text, and the ayah sheet with tafsir, mark and note', async () => {
    const { services } = await renderWithApp(<QuranReaderScreen ayahs={[0, 1, 2, 3, 4, 5, 6]} onBack={jest.fn()} />);
    expect((await screen.findAllByText('سورة الفاتحة')).length).toBe(2);
    await fireEvent.press(screen.getByTestId('ayah-1'));
    expect(await screen.findByTestId('ayah-sheet')).toBeTruthy();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const sample = require('../../scripts/quran/sample.json') as { g: number; tafsir: string }[];
    await waitFor(() => expect(screen.getByTestId('ayah-tafsir-arabic').props.children).toBe(sample.find((r) => r.g === 1)!.tafsir));
    await fireEvent.press(screen.getByTestId('ayah-mark'));
    await waitFor(() => expect(lastSaved(services).quranMarks).toEqual([1]));
    await fireEvent.press(screen.getByTestId('ayah-note'));
    await fireEvent.changeText(screen.getByTestId('ayah-note-input'), 'ملاحظة تجربة');
    await fireEvent.press(screen.getByTestId('ayah-note-save'));
    await waitFor(() => expect(lastSaved(services).quranNotes).toEqual([{ g: 1, text: 'ملاحظة تجربة', at: '2026-11-19' }]));
  });

  it('marks the wird portion read from the end of the reader', async () => {
    const onBack = jest.fn();
    const plan = plan30({ startAyah: 0, mode: { kind: 'days', days: 604 } });
    const { services } = await renderWithApp(<QuranReaderScreen ayahs={[0, 1, 2, 3, 4, 5, 6]} portion={{ from: 0, to: 7 }} onBack={onBack} />, { settings: withPlan(plan) });
    await fireEvent.press(await screen.findByTestId('reader-mark-read'));
    expect(onBack).toHaveBeenCalled();
    await waitFor(() => expect(lastSaved(services).wird.plan?.read).toBe(7));
  });
});

describe('notes and sources', () => {
  it('lists notes and opens the ayah on its page', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<QuranNotesScreen onOpen={onOpen} />, { settings: { ...DEFAULT_SETTINGS, quranNotes: [{ g: 10, text: 'تدبر', at: '2026-11-18' }] } });
    await fireEvent.press(await screen.findByTestId('note-10'));
    expect(onOpen).toHaveBeenCalledWith([7, 8, 9, 10, 11], 10);
  });

  it('names the Quran text source and version', async () => {
    await renderWithApp(<SourcesScreen />);
    expect(await screen.findByText('مشروع تنزيل، الرسم العثماني، الإصدار ١٫١')).toBeTruthy();
  });
});

describe('shell', () => {
  it('opens the wird from «المزيد», marked new until a plan starts', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await fireEvent.press(await screen.findByTestId('tab-more').catch(() => screen.getByText('المزيد')));
    expect(screen.getByTestId('more-wird-badge')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('more-wird'));
    expect(await screen.findByTestId('wird-screen')).toBeTruthy();
  });

  it('shows today\'s wird on Home while a plan is active, and opens it', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { settings: withPlan(plan30()) });
    await fireEvent.press(await screen.findByTestId('home-wird'));
    expect(await screen.findByTestId('wird-today')).toBeTruthy();
  });

  it('has no wird card on Home without a plan', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('home-screen');
    expect(screen.queryByTestId('home-wird')).toBeNull();
  });
});
