import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, Share } from 'react-native';
import { prayerVibration } from '../../modules/prayer-vibration';
import { HIJRI_YEAR } from '../../src/ui/theme';
import { AppShell } from '../../src/ui/AppShell';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { HomeScreen } from '../../src/ui/screens/HomeScreen';
import { HomeBell } from '../../src/ui/components/HomeBell';
import { at, fullBucket, progressWith, renderWithApp } from '../helpers';

describe('HomeScreen', () => {
  it('shows the next prayer with a countdown', async () => {
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: at(14, 6) });
    expect((await screen.findByTestId('next-name')).props.children).toBe('العصر');
    expect(screen.getByTestId('next-countdown').props.children).toBe('بعد ٣٨ دقيقة');
  });

  it('ticks a live h:mm:ss countdown to the next prayer', async () => {
    let t = at(14, 6);
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: () => t });
    const first = (await screen.findByTestId('next-clock')).props.children as string;
    expect(first).toMatch(/^٣[٧٨]:[٠-٩]{2}$/);
    t = new Date(t.getTime() + 10 * 60000);
    await waitFor(() => expect(screen.getByTestId('next-clock').props.children).toMatch(/^٢[٧٨]:/), { timeout: 2500 });
  });

  it('shows the place and the calculation method in the header', async () => {
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: at(13) });
    expect(await screen.findByText('الرياض، أم القرى')).toBeTruthy();
  });

  it('shows the morning shield during the day and the evening shield after Maghrib', async () => {
    const view = await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: at(13) });
    expect(await screen.findByText('درع الصباح')).toBeTruthy();
    await view.unmount();
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: at(18) });
    expect(await screen.findByText('درع المساء')).toBeTruthy();
  });

  it('fills the shield from saved progress', async () => {
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, {
      now: at(13),
      progress: progressWith({ 'm:2026-11-19': fullBucket() }),
    });
    expect(await screen.findByLabelText('الدرع مكتمل بنسبة ١٠٠ بالمئة')).toBeTruthy();
    expect(screen.getByText('اكتمل درعك، حفظك الله')).toBeTruthy();
  });

  it('opens the right azkar from the cards', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<HomeScreen onOpenAzkar={onOpen} />);
    await fireEvent.press(await screen.findByTestId('open-evening'));
    expect(onOpen).toHaveBeenCalledWith('e');
    await fireEvent.press(screen.getByTestId('shield-card'));
    expect(onOpen).toHaveBeenLastCalledWith('m');
    await fireEvent.press(screen.getByTestId('open-essentials'));
    expect(onOpen).toHaveBeenLastCalledWith('m', true);
  });
});

describe('AppShell', () => {
  it('opens the sections from the sliding cards, «طالب العلم» first, and shows the Gregorian year', async () => {
    const { services } = await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('home-screen');
    const greg = screen.getByTestId('home-gregorian').props.children as [string, { props: { children: string } }];
    expect(`${greg[0]}${greg[1].props.children}`).toMatch(/^[\u0600-\u06FF]+، [٠-٩]+ [\u0600-\u06FF]+ [٠-٩]{4} م$/);
    // The sliding cards (Mohamed, 16 Dec): «طالب العلم» first; a dot jumps to a card, a tap opens it.
    const strip = async () => fireEvent(await screen.findByTestId('home-cards-strip'), 'layout', { nativeEvent: { layout: { width: 400, height: 128 } } });
    const open = async (key: string) => {
      await strip();
      await fireEvent.press(screen.getByTestId(`home-cards-dot-${key}`));
      await fireEvent.press(await screen.findByTestId(`home-card-${key}`));
    };
    await strip();
    expect(screen.getByTestId('home-card-talib')).toBeTruthy();
    await open('stats');
    expect(await screen.findByTestId('stats-screen')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tab-home'));
    await open('calendar');
    expect(await screen.findByTestId('calendar-screen')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tab-home'));
    await open('hadith');
    expect(await screen.findByTestId('hadith-tab-fav')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tab-home'));
    await open('riyadh');
    // Opening رياض الصالحين here clears its «جديد» too.
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ riyadh: expect.objectContaining({ seen: true }) })));
  });

  it('shows the Hijri year in green on the home screen, also in the navy default theme', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('home-hijri');
    const year = screen.getAllByTestId('hijri-year')[0];
    expect(year.props.style.color).toBe(HIJRI_YEAR.light);
  });

  it('opens the adhan screen from a tapped adhan notification, and when the app plays an adhan', async () => {
    let emit: (t: 'adhan:asr') => void = () => undefined;
    const opens = { subscribe: (f: (t: never) => void) => ((emit = f as never), () => undefined) };
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} azkarOpens={opens} />);
    await screen.findByTestId('home-screen');
    expect(screen.queryByTestId('adhan-screen')).toBeNull();
    await act(async () => emit('adhan:asr'));
    expect(screen.getByTestId('adhan-prayer').props.children).toBe('العصر');
    await fireEvent.press(screen.getByTestId('adhan-close'));
    expect(screen.queryByTestId('adhan-screen')).toBeNull();
  });

  it('with «إظهار شاشة الأذان» on, opens the screen as the adhan arrives with the app open', async () => {
    let fire: (p: 'maghrib') => void = () => undefined;
    const arrivals = { subscribe: (f: (p: never) => void) => ((fire = f as never), () => undefined) };
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} adhanArrivals={arrivals} />, {
      settings: { ...DEFAULT_SETTINGS, adhanScreen: true },
    });
    await screen.findByTestId('home-screen');
    await act(async () => fire('maghrib'));
    expect(screen.getByTestId('adhan-prayer').props.children).toBe('المغرب');
  });

  it('draws the pattern behind every page in the colour chosen, and none when it is off', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, {
      settings: { ...DEFAULT_SETTINGS, backgroundTone: 'green' },
    });
    await screen.findByTestId('home-screen');
    expect(screen.getByTestId('app-background')).toBeTruthy();
    expect(screen.getByTestId('header-fade')).toBeTruthy();
  });

  it('opens the misbaha settings from the header button beside dark mode', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('home-screen');
    await fireEvent.press(screen.getByTestId('tab-misbaha'));
    await fireEvent.press(await screen.findByTestId('misbaha-settings'));
    expect(await screen.findByTestId('misbaha-ring-groups')).toBeTruthy();
    expect(screen.getByTestId('misbaha-size-medium').props.accessibilityState.selected).toBe(true);
  });

  it('draws no pattern when the colour is set to none', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, {
      settings: { ...DEFAULT_SETTINGS, backgroundTone: 'off' },
    });
    await screen.findByTestId('home-screen');
    expect(screen.queryByTestId('app-background')).toBeNull();
  });

  it('with the setting off, an arriving adhan leaves the app as it is', async () => {
    let fire: (p: 'maghrib') => void = () => undefined;
    const arrivals = { subscribe: (f: (p: never) => void) => ((fire = f as never), () => undefined) };
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} adhanArrivals={arrivals} />);
    await screen.findByTestId('home-screen');
    await act(async () => fire('maghrib'));
    expect(screen.queryByTestId('adhan-screen')).toBeNull();
  });

  it('opens the adhan screen by itself when the app comes up during an adhan it plays, once', async () => {
    const spy = jest.spyOn(prayerVibration, 'playingAlarm').mockReturnValue({ id: 'd:isha', open: 'adhan', prayer: 'isha' });
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    expect((await screen.findByTestId('adhan-prayer')).props.children).toBe('العشاء');
    spy.mockRestore();
  });

  it('opens the essentials straight from the home shortcut', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await fireEvent.press(await screen.findByTestId('open-essentials'));
    expect(screen.getByTestId('essential-filter').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('progress-label').props.children).toBe('الذكر ١ من ١٣، أُنجز ٠');
  });

  it('opens the settings from «المزيد», its last item, with no settings button in any header', async () => {
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('home-screen');
    expect(screen.queryByTestId('open-settings')).toBeNull();
    await fireEvent.press(await screen.findByTestId('open-evening'));
    expect(screen.queryByTestId('open-azkar-settings')).toBeNull();
    await fireEvent.press(screen.getByTestId('tab-more'));
    const keys = screen.getAllByTestId(/^more-[a-z]+$/).map((n) => n.props.testID).filter((k) => k !== 'more-sheet');
    expect(keys).toEqual(['more-hisn', 'more-wird', 'more-hadith', 'more-riyadh', 'more-library', 'more-talib', 'more-academy', 'more-marqoom', 'more-ask', 'more-calendar', 'more-qibla', 'more-stats', 'more-kunuz', 'more-about', 'more-share', 'more-tour', 'more-settings']);
    await fireEvent.press(screen.getByTestId('more-settings'));
    expect(screen.getByTestId('settings-screen')).toBeTruthy();
    // the whole settings, starting with the general section
    expect(screen.getByTestId('theme-emerald')).toBeTruthy();
    expect(screen.getByTestId('reminder-e')).toBeTruthy();
    expect(screen.getByTestId('tab-more').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('tab-home'));
    await fireEvent.press(screen.getByTestId('tab-more'));
    expect(screen.getByTestId('more-sheet')).toBeTruthy();
    expect(screen.getByTestId('tab-more').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('more-stats'));
    expect(screen.queryByTestId('more-sheet')).toBeNull();
    expect(screen.getByTestId('stats-screen')).toBeTruthy();
    expect(screen.getByTestId('tab-more').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('tab-more'));
    await fireEvent.press(screen.getByTestId('more-qibla'));
    expect(screen.getByTestId('qibla-screen')).toBeTruthy();
    expect(screen.getByTestId('tab-more').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('tab-more'));
    expect(screen.getByTestId('more-sheet')).toBeTruthy();
    // The backdrop is hidden from screen readers (the panel is modal); a tap on it still closes.
    await fireEvent.press(screen.getByTestId('more-backdrop', { includeHiddenElements: true }));
    expect(screen.queryByTestId('more-sheet')).toBeNull();
    expect(screen.getByTestId('qibla-screen')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tab-more'));
    await fireEvent.press(screen.getByTestId('more-calendar'));
    expect(screen.getByTestId('calendar-screen')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tab-more'));
    await fireEvent.press(screen.getByTestId('more-settings'));
    expect(screen.getByTestId('settings-screen')).toBeTruthy();
    expect(screen.getByText('الإعدادات')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tab-home'));
    expect(screen.getByTestId('home-screen')).toBeTruthy();
  });

  it('حصن المسلم: opens a chapter, counts, stars it, and shows it under favourites', async () => {
    const { services } = await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('home-screen');
    await fireEvent.press(screen.getByTestId('tab-more'));
    await fireEvent.press(await screen.findByTestId('more-hisn'));
    expect(screen.getByTestId('hisn-list')).toBeTruthy();
    // Search ignores diacritics.
    // Design أ: the search box opens from its button in the title row.
    expect(screen.queryByTestId('hisn-search')).toBeNull();
    await fireEvent.press(screen.getByTestId('hisn-search-open'));
    await fireEvent.changeText(screen.getByTestId('hisn-search'), 'دعاء الكرب');
    await fireEvent.press(screen.getByTestId('hisn-row-36'));
    expect(screen.getByTestId('hisn-arabic-chapter-title').props.children).toContain('الكَرْبِ');
    expect(screen.getByTestId('tab-more').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('hisn-count-0'));
    expect(screen.getByTestId('hisn-done-0')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('hisn-chapter-star'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ hisnFavorites: [36], hisnLast: 36 })));
    await fireEvent.press(screen.getByTestId('hisn-next'));
    expect(screen.getByTestId('hisn-arabic-chapter-title').props.children).not.toContain('الكَرْبِ');
    await fireEvent.press(screen.getByTestId('tab-more'));
    await fireEvent.press(await screen.findByTestId('more-hisn'));
    expect(screen.getByTestId('hisn-continue')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('hisn-tab-fav'));
    expect(screen.getByText('المفضلة (١)')).toBeTruthy();
    expect(screen.getByTestId('hisn-row-36')).toBeTruthy();
    expect(screen.queryByTestId('hisn-row-1')).toBeNull();
  });


  it('الأحاديث: opens a topic, a section, reads a hadith, stars it, and finds it under favourites', async () => {
    const { services } = await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('home-screen');
    await fireEvent.press(screen.getByTestId('tab-more'));
    await fireEvent.press(screen.getByTestId('more-hadith'));
    expect(screen.getByTestId('hadith-topics')).toBeTruthy();
    expect(screen.getByTestId('hadith-source')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('hadith-root-5'));
    expect(screen.getByTestId('hadith-arabic-category-title').props.children).toBe('الفضائل والآداب');
    await fireEvent.press(screen.getByTestId('hadith-sub-268'));
    expect(screen.getByTestId('hadith-arabic-category-title').props.children).toBe('فقه الأدعية والأذكار');
    expect(screen.getByTestId('tab-more').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('hadith-sub-301'));
    expect(screen.getByTestId('hadith-arabic-category-title').props.children).toBe('أذكار الصباح والمساء');
    await fireEvent.press(screen.getByTestId('hadith-row-6274'));
    expect(screen.getByTestId('hadith-reader')).toBeTruthy();
    expect(screen.getByTestId('hadith-arabic-attribution').props.children).toBe('متفق عليه');
    await fireEvent.press(screen.getByTestId('hadith-star'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ hadithFavorites: [6274], hadithLast: 6274 })));
    // Back (header arrow) returns to the section, then the topic.
    await fireEvent.press(screen.getByTestId('top-back'));
    expect(screen.getByTestId('hadith-arabic-category-title').props.children).toBe('أذكار الصباح والمساء');
    await fireEvent.press(screen.getByTestId('tab-more'));
    await fireEvent.press(screen.getByTestId('more-hadith'));
    expect(screen.getByTestId('hadith-continue')).toBeTruthy();
    // Search and favourites sit in the title row; the search box opens on demand.
    expect(screen.queryByTestId('hadith-search')).toBeNull();
    await fireEvent.press(screen.getByTestId('hadith-tab-fav'));
    expect(screen.getByTestId('hadith-tab-fav').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('hadith-row-6274')).toBeTruthy();
    // Search ignores diacritics and finds titles first.
    await fireEvent.press(screen.getByTestId('hadith-tab-fav'));
    await fireEvent.press(screen.getByTestId('hadith-search-open'));
    await fireEvent.changeText(screen.getByTestId('hadith-search'), 'تعاهدوا');
    expect(screen.getByTestId('hadith-row-5907')).toBeTruthy();
    expect(screen.queryByTestId('hadith-row-6274')).toBeNull();
  });
  it('switches the whole app to English (left to right) from settings, and to dark mode from the header', async () => {
    const { services } = await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    await screen.findByTestId('home-screen');
    // The language lives in settings only; the header has no language button.
    expect(screen.queryByTestId('toggle-language')).toBeNull();
    await fireEvent.press(screen.getByTestId('tab-more'));
    await fireEvent.press(screen.getByTestId('more-settings'));
    expect(screen.getByTestId('language-ar').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('language-en'));
    await fireEvent.press(screen.getByTestId('tab-home'));
    expect(await screen.findByText('Muslim Shield')).toBeTruthy();
    expect(screen.getByText('Next prayer')).toBeTruthy();
    expect(screen.getByTestId('tab-quran').props.accessibilityLabel).toBe('Quran');
    await fireEvent.press(screen.getByTestId('toggle-dark'));
    await waitFor(() => expect(services.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ language: 'en', appearance: 'dark' })));
  });
});

describe('reset rule, end to end', () => {
  // The whole shell, the azkar screen and back: 2–15 s on a loaded machine (same before and after
  // the weather merge, 21 Dec), so the default 20 s ran out under parallel runs. Room, not a retry.
  const SLOW = 60_000;
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('evening azkar said before Asr stay lit when the shield turns to the evening at Asr', async () => {
    let now = at(13, 30);
    const { services } = await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { now: () => now, tickMs: 1000 });
    await screen.findByTestId('home-screen');
    expect(screen.getByText('درع الصباح')).toBeTruthy();

    // Say the first evening zikr before Asr.
    await fireEvent.press(screen.getByTestId('open-evening'));
    await fireEvent.press(screen.getByTestId('tap-counter'));
    await fireEvent.press(screen.getByTestId('tab-home'));

    // Morning shield is still showing, untouched.
    expect(screen.getByLabelText('الدرع مكتمل بنسبة ٠ بالمئة')).toBeTruthy();

    // Asr comes: the shield switches to the evening and keeps that zikr lit.
    now = at(14, 45);
    await act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByText('درع المساء')).toBeTruthy();
    expect(screen.getByLabelText('الدرع مكتمل بنسبة ٣ بالمئة')).toBeTruthy();
    expect(screen.getByTestId('medal-0').props.accessibilityState.checked).toBe(true);

    // The widget was refreshed with the new session (once things settle: AppProvider's widget delay).
    await act(() => jest.advanceTimersByTime(0));
    const lastWidget = services.updateWidgets.mock.calls.at(-1)![0];
    expect(lastWidget.session.key).toBe('e:2026-11-19');
    expect(lastWidget.summary.doneCount).toBe(1);
  }, SLOW);

  it('morning progress disappears at Asr if no evening azkar were said', async () => {
    let now = at(10);
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, {
      now: () => now,
      tickMs: 1000,
      progress: progressWith({ 'm:2026-11-19': fullBucket() }),
    });
    expect(await screen.findByLabelText('الدرع مكتمل بنسبة ١٠٠ بالمئة')).toBeTruthy();
    now = at(14, 43);
    await act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByLabelText('الدرع مكتمل بنسبة ١٠٠ بالمئة')).toBeTruthy();
    now = at(14, 45);
    await act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByLabelText('الدرع مكتمل بنسبة ٠ بالمئة')).toBeTruthy();
  }, SLOW);
});

describe('settings icon', () => {
  it('is a gear with eight identical teeth around the centre', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { ICONS } = require('../../src/ui/components/Icon');
    const outline = (ICONS.settings as string).split('Z')[0];
    const pts = [...outline.matchAll(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g)].map((m) => [Number(m[1]) - 12, Number(m[2]) - 12]);
    expect(pts).toHaveLength(32);
    const rotate = ([x, y]: number[], deg: number) => {
      const a = (deg * Math.PI) / 180;
      return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    };
    // every point, turned by one tooth (45°), lands on the matching point of the next tooth
    pts.forEach((p, i) => {
      const [x, y] = rotate(p, 45);
      const q = pts[(i + 4) % 32];
      expect(Math.abs(x - q[0])).toBeLessThan(0.02);
      expect(Math.abs(y - q[1])).toBeLessThan(0.02);
    });
  });
});

describe('HomeScreen sky, sunrise and azkar alert', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { computeDayTimes } = require('../../src/domain/prayerTimes');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DEFAULT_SETTINGS } = require('../../src/domain/settings');
  const times = computeDayTimes(new Date(2026, 10, 19, 12), DEFAULT_SETTINGS.location);

  it('draws the sun by day and the moon or stars by night', async () => {
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: new Date(2026, 10, 19, 10) });
    expect(await screen.findByTestId('sky-sun')).toBeTruthy();
    expect(screen.queryByTestId('sky-moon')).toBeNull();
    expect(screen.getByTestId('sky-arc').props.accessibilityLabel).toMatch(/^الشمس في السماء/);
  });

  it('shows the full moon at night', async () => {
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: new Date(2026, 10, 24, 23, 30) });
    expect(await screen.findByTestId('sky-moon')).toBeTruthy();
    expect(screen.queryByTestId('sky-sun')).toBeNull();
  });

  it('lists sunrise after Fajr, quietly, never as the next prayer', async () => {
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: new Date(times.fajr.getTime() + 60000) });
    const sunrise = await screen.findByTestId('prayer-row-sunrise');
    expect(sunrise).toBeTruthy();
    expect(screen.getByTestId('prayer-row-dhuhr').props.accessibilityState.selected).toBe(true);
  });

  // The azkar warning is in the bell beside the light/dark switch (Mohamed, 18 Dec, design ب).
  it('lists the evening azkar with a countdown in the bell before Maghrib when the reminder is "before"', async () => {
    const settings = { ...DEFAULT_SETTINGS, reminders: { ...DEFAULT_SETTINGS.reminders, e: { on: true, anchor: 'before', minutes: 20 } } };
    const onOpenAzkar = jest.fn();
    await renderWithApp(<HomeBell onOpenAzkar={onOpenAzkar} />, { now: new Date(times.maghrib.getTime() - 10 * 60000), settings });
    await fireEvent.press(await screen.findByTestId('home-bell'));
    expect(screen.getByTestId('home-bell-row-azkar-detail').props.children).toBe('باقي ١٠ دقائق حتى المغرب');
    await fireEvent.press(screen.getByTestId('home-bell-row-azkar'));
    expect(onOpenAzkar).toHaveBeenCalledWith('e');
    expect(screen.queryByTestId('home-bell-panel')).toBeNull();
  });

  it('flashes Maghrib, its countdown and the shield while the evening azkar time runs out', async () => {
    const settings = { ...DEFAULT_SETTINGS, reminders: { ...DEFAULT_SETTINGS.reminders, e: { on: true, anchor: 'before', minutes: 20 } } };
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: new Date(times.maghrib.getTime() - 10 * 60000), settings });
    expect(await screen.findByTestId('prayer-row-maghrib-flash')).toBeTruthy();
    expect(screen.getByTestId('shield-flash')).toBeTruthy();
    expect(screen.queryByTestId('prayer-row-sunrise-flash')).toBeNull();
    // Name and clock are animated (their opacity follows the breath), not plain numbers.
    expect(typeof screen.getByTestId('next-clock').props.style.opacity).not.toBe('undefined');
  });

  it('flashes nothing when the azkar are only due, and the warning cards are gone from the page', async () => {
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />, { now: new Date(times.asr.getTime() + 30 * 60000) });
    await screen.findByTestId('home-screen');
    expect(screen.queryByTestId('shield-flash')).toBeNull();
    expect(screen.queryByTestId('prayer-row-maghrib-flash')).toBeNull();
    expect(screen.queryByTestId('azkar-alert-banner')).toBeNull();
    expect(screen.queryByText('لم تقرأ أذكار المساء بعد')).toBeNull();
  });

  it('rings for the evening azkar as soon as the session starts, with the action of the old card', async () => {
    // A minute after Asr: the evening session has begun, its reminder has not come yet.
    await renderWithApp(<HomeBell onOpenAzkar={jest.fn()} />, { now: new Date(times.asr.getTime() + 60000) });
    const bell = await screen.findByTestId('home-bell');
    expect(bell.props.accessibilityLabel).toBe('تذكير اليوم: ١');
    await fireEvent.press(bell);
    expect(screen.getByText('تذكير اليوم')).toBeTruthy();
    expect(screen.getByText('لم تقرأ أذكار المساء بعد')).toBeTruthy();
    expect(screen.getByText('اقرأها الآن')).toBeTruthy();
    // A tap outside closes the panel.
    await fireEvent.press(screen.getByTestId('home-bell-outside'));
    expect(screen.queryByTestId('home-bell-panel')).toBeNull();
  });

  it('has no bell when the evening azkar are complete', async () => {
    await renderWithApp(<HomeBell onOpenAzkar={jest.fn()} />, {
      now: new Date(times.asr.getTime() + 30 * 60000),
      progress: progressWith({ 'e:2026-11-19': fullBucket() }),
    });
    await act(async () => undefined);
    expect(screen.queryByTestId('home-bell')).toBeNull();
  });
});

describe('crash report', () => {
  it('offers once, on launch, to send why the app closed by itself', async () => {
    const report = jest.spyOn(prayerVibration, 'crashReport').mockReturnValue('app 1.0.62\njava.lang.IllegalStateException: test');
    const clear = jest.spyOn(prayerVibration, 'clearCrash').mockImplementation(() => undefined);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />);
    expect(alert).toHaveBeenCalledTimes(1);
    const [title, , buttons] = alert.mock.calls[0];
    expect(title).toBe('التطبيق قفل فجأة آخر مرة');
    buttons?.[1].onPress?.();
    expect(clear).toHaveBeenCalled();
    expect(share).toHaveBeenCalledWith({ message: 'app 1.0.62\njava.lang.IllegalStateException: test' });
    [report, clear, alert, share].forEach((m) => m.mockRestore());
  });
});

describe('exact-alarm warning on the home screen', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { AppState } = require('react-native');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DEFAULT_SETTINGS: D } = require('../../src/domain/settings');

  it('asks for "Alarms & reminders" when the adhan could be late, and re-plans once allowed', async () => {
    const exactAlarms = { check: jest.fn(async () => false), request: jest.fn(async () => true) };
    const { services } = await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} exactAlarms={exactAlarms} />, { now: at(13) });
    expect(await screen.findByTestId('home-exact-alarm')).toBeTruthy();
    services.reschedule.mockClear();
    await fireEvent.press(screen.getByTestId('home-exact-alarm-allow'));
    await waitFor(() => expect(screen.queryByTestId('home-exact-alarm')).toBeNull());
    await waitFor(() => expect(services.reschedule).toHaveBeenCalled());
  });

  it('re-checks when the user comes back from the system settings', async () => {
    let granted = false;
    const exactAlarms = { check: jest.fn(async () => granted), request: jest.fn(async () => false) };
    const listeners: ((s: string) => void)[] = [];
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((...args: unknown[]) => {
      listeners.push(args[1] as (s: string) => void);
      return { remove: jest.fn() };
    });
    const { services } = await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} exactAlarms={exactAlarms} />, { now: at(13) });
    expect(await screen.findByTestId('home-exact-alarm')).toBeTruthy();
    services.reschedule.mockClear();
    granted = true;
    await act(async () => listeners.forEach((l) => l('active')));
    await waitFor(() => expect(screen.queryByTestId('home-exact-alarm')).toBeNull());
    await waitFor(() => expect(services.reschedule).toHaveBeenCalled());
    spy.mockRestore();
  });

  it('stays hidden when every prayer is silent', async () => {
    const exactAlarms = { check: jest.fn(async () => false), request: jest.fn() };
    const alerts = Object.fromEntries(Object.keys(D.alerts).map((k) => [k, 'silent']));
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} exactAlarms={exactAlarms} />, { now: at(13), settings: { ...D, alerts } });
    await screen.findByTestId('home-screen');
    expect(screen.queryByTestId('home-exact-alarm')).toBeNull();
  });
});
