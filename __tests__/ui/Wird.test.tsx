import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { Settings } from '../../src/domain/types';
import { newPlan, type WirdPlan } from '../../src/domain/wird';
import { AppShell } from '../../src/ui/AppShell';
import { QuranNotesScreen } from '../../src/ui/screens/QuranNotesScreen';
import { MushafScreen } from '../../src/ui/screens/MushafScreen';
import { QuranScreen } from '../../src/ui/screens/QuranScreen';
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

/** FlatList pages only render once the mushaf view has a size. */
const layout = async () => fireEvent(await screen.findByTestId('mushaf-view'), 'layout', { nativeEvent: { layout: { width: 400, height: 760 } } });

describe('mushaf', () => {
  it('shows the page with its side mark, and the ayah menu with tafsir, mark and note', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} onIndex={jest.fn()} />);
    await layout();
    expect(await screen.findByTestId('mushaf-page-1')).toBeTruthy();
    // On the phone the pages are in the native right-to-left pager.
    expect(screen.getByTestId('mushaf-pager')).toBeTruthy();
    expect(screen.getByTestId('mushaf-sura').props.children).toBe('سورة الفاتحة');
    expect(screen.getByText('يمين')).toBeTruthy();
    await fireEvent.press(await screen.findByTestId('ayah-1'));
    expect(await screen.findByTestId('ayah-menu')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('menu-mark'));
    await waitFor(() => expect(lastSaved(services).quranMarks).toEqual([1]));
    await fireEvent.press(screen.getByTestId('menu-tafsir'));
    expect(await screen.findByTestId('ayah-sheet')).toBeTruthy();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const sample = (require('../../scripts/quran/sample.json') as { ayahs: { g: number; tafsir: string }[] }).ayahs;
    await waitFor(() => expect(screen.getByTestId('ayah-tafsir-arabic').props.children).toBe(sample.find((r) => r.g === 1)!.tafsir));
  });

  it('opens the note editor straight from the menu', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />);
    await layout();
    await fireEvent.press(await screen.findByTestId('ayah-2'));
    await fireEvent.press(await screen.findByTestId('menu-note'));
    await fireEvent.changeText(await screen.findByTestId('ayah-note-input'), 'ملاحظة تجربة');
    await fireEvent.press(screen.getByTestId('ayah-note-save'));
    await waitFor(() => expect(lastSaved(services).quranNotes).toEqual([{ g: 2, text: 'ملاحظة تجربة', at: '2026-11-19' }]));
  });

  it('saves the view mode and the listening settings', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />);
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-options'));
    await fireEvent.press(await screen.findByTestId('view-scroll'));
    await waitFor(() => expect(lastSaved(services).quran.view).toBe('scroll'));
    await fireEvent.press(screen.getByTestId('mushaf-listen'));
    await fireEvent.press(await screen.findByTestId('reciter-husary'));
    await fireEvent.press(screen.getByTestId('scope-range'));
    // Choosing a range starts picking on the page; cancelling brings the sheet back.
    await fireEvent.press(await screen.findByTestId('pick-cancel'));
    await fireEvent.press(await screen.findByTestId('repeat-ayah-plus'));
    await fireEvent.press(screen.getByTestId('pause-plus'));
    await waitFor(() => expect(lastSaved(services).quran.listen).toMatchObject({ reciter: 'husary', scope: 'range', repeatAyah: 2, pause: 1 }));
    expect(screen.getByTestId('listen-to').props.children).toBe('إلى: سورة الفاتحة، الآية ٧');
    // Playing on in the background and saving on the phone are on by default.
    expect(screen.getByTestId('listen-background').props.value).toBe(true);
    await fireEvent(screen.getByTestId('listen-keep'), 'valueChange', false);
    await waitFor(() => expect(lastSaved(services).quran.listen).toMatchObject({ keep: false, background: true }));
  });

  it('marks the wird portion read', async () => {
    const onBack = jest.fn();
    const plan = plan30({ startAyah: 0, mode: { kind: 'days', days: 604 } });
    const { services } = await renderWithApp(<MushafScreen at={0} portion={{ from: 0, to: 7 }} onBack={onBack} />, { settings: withPlan(plan) });
    await fireEvent.press(await screen.findByTestId('reader-mark-read'));
    expect(onBack).toHaveBeenCalled();
    await waitFor(() => expect(lastSaved(services).wird.plan?.read).toBe(7));
  });
});

describe('picking the ayahs on the page', () => {
  it('takes the first tapped ayah, then the last, like a date range', async () => {
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, { settings: { ...DEFAULT_SETTINGS, quran: { ...DEFAULT_SETTINGS.quran, listen: { ...DEFAULT_SETTINGS.quran.listen, scope: 'range' } } } });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-listen'));
    // «إلى آية محددة» starts picking on the page.
    await fireEvent.press(await screen.findByTestId('scope-range'));
    expect(screen.getByTestId('pick-hint').props.children).toBe('اضغط على أول آية');
    // Tapping an ayah now picks it instead of opening its menu.
    await fireEvent.press((await screen.findAllByTestId('ayah-5'))[0]);
    expect(screen.queryByTestId('ayah-menu')).toBeNull();
    expect(screen.getByTestId('pick-hint').props.children).toBe('اضغط على آخر آية');
    await fireEvent.press(screen.getAllByTestId('ayah-2')[0]);
    expect(screen.queryByTestId('pick-banner')).toBeNull();
    // The sheet comes back with the two ayahs in order.
    expect((await screen.findByTestId('listen-from')).props.children).toBe('من: سورة الفاتحة، الآية ٣');
    expect(screen.getByTestId('listen-to').props.children).toBe('إلى: سورة الفاتحة، الآية ٦');
  });
});

describe('recitation and the open page', () => {
  it('does not pull a newly opened mushaf back to a paused recitation', async () => {
    const { listenController } = jest.requireActual('../../src/services/quranListen') as typeof import('../../src/services/quranListen');
    const ctl = listenController();
    ctl.start({ from: 0, to: 6, repeatAyah: 1, repeatRange: 1 }, 'minshawi', 0, { background: true });
    ctl.toggle(); // paused
    await renderWithApp(<MushafScreen page={50} onBack={jest.fn()} />);
    await layout();
    expect(screen.getByTestId('mushaf-sura').props.children).toBe('سورة آل عمران');
    ctl.stop();
  });
});

describe('saved recitations («تلاوات»)', () => {
  const rec = {
    id: 'r1', name: 'حفظ جزء عمّ', reciter: 'minshawi' as const, repeatAyah: 3, repeatRange: 1, pause: 5,
    from: 7, to: 16, continues: true, count: 10, stopAt: 'sura' as const, next: 17,
    last: { from: 7, to: 16, day: '2026-11-18' },
  };
  const withRec = { ...DEFAULT_SETTINGS, quran: { ...DEFAULT_SETTINGS.quran, recitations: [rec] } };

  it('lists a recitation with where it stopped and where it goes on', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<QuranScreen onOpen={onOpen} />, { settings: withRec });
    await fireEvent.press(await screen.findByTestId('quran-tab-recs'));
    expect(screen.getByTestId('recitation-state-r1').props.children).toBe('آخر مرة: البقرة ١ إلى ١٠\nهذه المرة: البقرة ١١ إلى ٢٠');
    await fireEvent.press(screen.getByTestId('recitation-play-r1'));
    expect(onOpen).toHaveBeenCalledWith({ at: 17, recite: { id: 'r1' } });
    await fireEvent.press(screen.getByTestId('recitation-restart-r1'));
    expect(onOpen).toHaveBeenLastCalledWith({ at: 7, recite: { id: 'r1', fromStart: true } });
  });

  it('plays a recitation with its own reciter and settings, and keeps them for the next listen (15 Dec)', async () => {
    const { listenController } = jest.requireActual('../../src/services/quranListen') as typeof import('../../src/services/quranListen');
    const mine = { ...rec, reciter: 'husary' as const, repeatAyah: 3, pause: 2 };
    const { services } = await renderWithApp(<MushafScreen at={17} recite={{ id: 'r1' }} onBack={jest.fn()} />, {
      settings: { ...withRec, quran: { ...withRec.quran, recitations: [mine] } },
    });
    await layout();
    await waitFor(() => expect(lastSaved(services).quran.listen).toMatchObject({ reciter: 'husary', repeatAyah: 3, pause: 2 }));
    listenController().stop();
  });

  it('saves the settings as a recitation that continues in the same rhythm', async () => {
    const { services } = await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} />, {
      settings: { ...DEFAULT_SETTINGS, quran: { ...DEFAULT_SETTINGS.quran, listen: { ...DEFAULT_SETTINGS.quran.listen, scope: 'range', repeatAyah: 2 } } },
    });
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-listen'));
    await fireEvent.press(await screen.findByTestId('listen-save'));
    await fireEvent.changeText(await screen.findByTestId('recitation-name'), 'الفاتحة');
    await fireEvent.press(screen.getByTestId('recitation-count-minus'));
    await fireEvent.press(screen.getByTestId('stop-sura'));
    await fireEvent.press(screen.getByTestId('recitation-save'));
    await waitFor(() =>
      expect(lastSaved(services).quran.recitations).toEqual([
        expect.objectContaining({ name: 'الفاتحة', from: 0, to: 6, continues: true, count: 6, stopAt: 'sura', next: 0, repeatAyah: 2, reciter: 'minshawi' }),
      ]),
    );
  });

  it('deletes a recitation after a second tap', async () => {
    const { services } = await renderWithApp(<QuranScreen onOpen={jest.fn()} />, { settings: withRec });
    await fireEvent.press(await screen.findByTestId('quran-tab-recs'));
    await fireEvent.press(screen.getByTestId('recitation-delete-r1'));
    await fireEvent.press(screen.getByTestId('recitation-delete-confirm-r1'));
    await waitFor(() => expect(lastSaved(services).quran.recitations).toEqual([]));
  });
});

describe('full screen', () => {
  it('hides the header (the page number stays under the page), and comes back', async () => {
    const onFull = jest.fn();
    await renderWithApp(<MushafScreen page={1} onBack={jest.fn()} onFull={onFull} />);
    await layout();
    await fireEvent.press(screen.getByTestId('mushaf-full'));
    expect(screen.queryByTestId('mushaf-sura')).toBeNull();
    expect(screen.getByTestId('page-side-1')).toBeTruthy();
    expect(onFull).toHaveBeenLastCalledWith(true);
    await fireEvent.press(screen.getByTestId('mushaf-full-exit'));
    expect(screen.getByTestId('mushaf-sura')).toBeTruthy();
    expect(onFull).toHaveBeenLastCalledWith(false);
  });
});

describe('mushaf header', () => {
  it('names both ajza on a page where a juz starts below the top', async () => {
    await renderWithApp(<MushafScreen page={62} onBack={jest.fn()} />);
    expect(await screen.findByText('صفحة ٦٢، الجزء الثالث / الرابع')).toBeTruthy();
  });
});

describe('Quran index', () => {
  it('finds a sura by name without the article, and goes to a page number', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<QuranScreen onOpen={onOpen} />);
    await fireEvent.press(await screen.findByTestId('quran-search-open'));
    // «سور» is chosen first: a sura by its name, without the article and with ه for ة.
    expect(screen.getByTestId('quran-find-suras').props.accessibilityState).toEqual({ checked: true });
    await fireEvent.changeText(await screen.findByTestId('quran-search'), 'بقره');
    expect(screen.queryByTestId('quran-sura-1')).toBeNull();
    await fireEvent.press(await screen.findByTestId('quran-sura-2'));
    expect(onOpen).toHaveBeenCalledWith({ at: 7 });
    // «صفحة»: a page number, in Arabic digits too.
    await fireEvent.press(screen.getByTestId('quran-find-page'));
    await fireEvent.changeText(screen.getByTestId('quran-search'), '٦٠٥');
    expect(screen.queryByTestId('quran-go-page')).toBeNull();
    expect(screen.getByTestId('quran-page-hint')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('quran-search'), '٥٠');
    await fireEvent.press(await screen.findByTestId('quran-go-page'));
    expect(onOpen).toHaveBeenLastCalledWith({ page: 50 });
  });

  it('lists the ajza from their first ayah', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<QuranScreen onOpen={onOpen} />);
    await fireEvent.press(await screen.findByTestId('quran-tab-juz'));
    await fireEvent.press(await screen.findByTestId('quran-juz-2'));
    expect(onOpen).toHaveBeenCalledWith({ at: 148, mark: true });
  });
});

describe('notes and sources', () => {
  it('lists notes and opens the ayah on its page', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<QuranNotesScreen onOpen={onOpen} />, { settings: { ...DEFAULT_SETTINGS, quranNotes: [{ g: 10, text: 'تدبر', at: '2026-11-18' }] } });
    await fireEvent.press(await screen.findByTestId('note-10'));
    expect(onOpen).toHaveBeenCalledWith(10);
  });

  it('names the Quran text source and version', async () => {
    await renderWithApp(<SourcesScreen />);
    expect(await screen.findByText('مجمع الملك فهد لطباعة المصحف الشريف، خط حفص العثماني، الإصدار ٣٫٠')).toBeTruthy();
    expect(screen.getByTestId('source-audio')).toBeTruthy();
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

  it('opens «القرآن الكريم» from its tab and a sura in the mushaf, the tab staying lit', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await fireEvent.press(await screen.findByTestId('tab-quran'));
    expect(screen.getByTestId('tab-quran').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('tab-more'));
    // The Quran left «المزيد» for the tab bar.
    expect(screen.queryByTestId('more-quran')).toBeNull();
    await fireEvent.press(screen.getByTestId('tab-quran'));
    await fireEvent.press(await screen.findByTestId('quran-sura-1'));
    expect(await screen.findByTestId('mushaf-screen')).toBeTruthy();
    expect(screen.getByTestId('tab-quran').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('mushaf-index'));
    expect(await screen.findByTestId('quran-index')).toBeTruthy();
  });

  it('full screen hides the tab bar in the app and brings it back', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await fireEvent.press(await screen.findByTestId('tab-quran'));
    await fireEvent.press(await screen.findByTestId('quran-sura-1'));
    expect(await screen.findByTestId('mushaf-screen')).toBeTruthy();
    await layout();
    expect(screen.getByTestId('tab-home')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('mushaf-full'));
    expect(screen.queryByTestId('tab-home')).toBeNull();
    await fireEvent.press(screen.getByTestId('mushaf-full-exit'));
    expect(screen.getByTestId('tab-home')).toBeTruthy();
  });

  it('shows today\'s wird on Home while a plan is active, and opens it', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { settings: withPlan(plan30()) });
    await fireEvent.press(await screen.findByTestId('home-wird'));
    expect(await screen.findByTestId('wird-today')).toBeTruthy();
  });

  it('offers to start a khatma from the Home wird tile when there is no plan (design أ, 15 Dec)', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('home-screen');
    expect(screen.getByTestId('home-wird').props.accessibilityLabel).toContain('ابدأ ختمة');
  });
});
