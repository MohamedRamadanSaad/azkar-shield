/**
 * Screen switching, the header controls and the bottom navigation. Kept
 * separate from App.tsx so it is testable. The root view sets the layout
 * direction from the language (Arabic right-to-left, English left-to-right).
 */
import { purgeRecordings } from '../services/tasmeeRecordings';
import { HomeBell } from './components/HomeBell';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { goBack, navigate, replaceWith, type Nav } from './navHistory';
import { Alert, AppState as RNAppState, BackHandler, Linking, Share, StyleSheet, View } from 'react-native';
import { prayerVibration } from '../../modules/prayer-vibration';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { DeviceLocation, MuezzinId, PrayerId, SessionKind } from '../domain/types';
import { playingAdhan } from '../services/adhanPlayback';
import { AdhanScreen } from './components/AdhanScreen';
import { describe, type Portion } from '../domain/wird';
import { nudgeSession } from '../domain/notificationPlan';
import { bookIndexOf } from '../domain/riyadh';
import type { HeadingSource } from '../services/heading';
import type { AdhanArrivalSource, AzkarOpenSource } from '../services/notifications';
import type { TiltSource } from '../services/tilt';
import { useApp } from '../state/AppState';
import { SECTION_COLORS } from './components/ColorTile';
import { SURAS } from '../data/quranMeta';

/** Surat al-Kahf, opened by the Friday reminder. */
const KAHF = 18;
import { MoreSheet } from './components/MoreSheet';
import { SparkleProvider } from './components/Sparkle';
import { TabBar, type TabItem } from './components/TabBar';
import { IconButton } from './components/IconButton';
import { TopBar } from './components/TopBar';
import { AzkarScreen } from './screens/AzkarScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { HadithCategoryScreen } from './screens/HadithCategoryScreen';
import { NawawiScreen } from './screens/NawawiScreen';
import { TalibCert, TalibPopup, TalibQuiz, TalibScreen, TalibSetup, TalibStudy, TalibTest } from './screens/TalibScreen';
import { TalibPrograms } from './screens/TalibPrograms';
import { AppBackground, HeaderFade } from './components/AppBackground';
import { availableBuild, installedBuild, openUpdate } from '../services/appUpdate';
import { offerUpdate } from '../domain/appUpdate';
import { dateKey } from '../domain/sessions';
import { HadithReaderScreen } from './screens/HadithReaderScreen';
import { HadithScreen } from './screens/HadithScreen';
import { HisnChapterScreen } from './screens/HisnChapterScreen';
import { HisnScreen } from './screens/HisnScreen';
import { HomeScreen } from './screens/HomeScreen';
import { QiblaScreen } from './screens/QiblaScreen';
import { QuranNotesScreen } from './screens/QuranNotesScreen';
import { MushafScreen } from './screens/MushafScreen';
import { QuranScreen } from './screens/QuranScreen';
import { WirdColorIcon } from './components/ColorIcons';
import { SourcesScreen } from './screens/SourcesScreen';
import { AboutScreen, shareApp } from './screens/AboutScreen';
import { RiyadhChapterScreen } from './screens/RiyadhChapterScreen';
import { RIYADH_BOOKS, RiyadhBookScreen, RiyadhScreen } from './screens/RiyadhScreen';
import { RiyadhDrawer } from './components/RiyadhDrawer';
import { WirdScreen } from './screens/WirdScreen';
import { WirdSetupScreen } from './screens/WirdSetupScreen';
import { SettingsScreen, type ExactAlarmControl } from './screens/SettingsScreen';
import { MisbahaScreen } from './screens/MisbahaScreen';
import { StatsScreen } from './screens/StatsScreen';
import { ScreenFade } from './motion';
import { useUi } from './useUi';
import { Onboarding } from './components/Onboarding';

/**
 * The bottom bar. Calendar and stats open from «المزيد» (Mohamed, 29 Nov); the
 * qibla moved there too when «الأحاديث» joined the bar beside حصن المسلم (30 Nov).
 */
export type TabKey = 'home' | 'azkar' | 'misbaha' | 'hisn' | 'quran' | 'more';
export type Route =
  | { name: 'home' }
  | { name: 'azkar'; kind: SessionKind; essential?: boolean; at?: number }
  | { name: 'misbaha' }
  | { name: 'hisn' }
  | { name: 'hisnChapter'; id: number }
  | { name: 'hadith' }
  | { name: 'riyadh' }
  | { name: 'riyadhBook'; book: number }
  | { name: 'riyadhChapter'; page: number; hadith?: number }
  | { name: 'hadithCat'; id: number; back: Route }
  | { name: 'nawawi'; back: Route }
  | { name: 'talib'; back: Route }
  | { name: 'talibSetup'; back: Route }
  | { name: 'talibPrograms'; back: Route }
  | { name: 'talibStudy'; mode: 'new' | 'review' | 'stage'; ids?: readonly number[]; back: Route }
  | { name: 'talibTest'; back: Route }
  | { name: 'talibCert'; stage: number; back: Route }
  | { name: 'talibQuiz'; pick: number; back: Route }
  | { name: 'hadithRead'; id: number; list: readonly number[]; back: Route }
  | { name: 'stats' }
  | { name: 'qibla' }
  | { name: 'calendar'; lead?: 'hijri' | 'greg' }
  | { name: 'wird' }
  | { name: 'wirdSetup' }
  | { name: 'quran' }
  | { name: 'mushaf'; page?: number; at?: number; mark?: boolean; portion?: Portion; recite?: { id: string; fromStart?: boolean }; listen?: boolean; tasmee?: number; back: Route }
  | { name: 'quranNotes' }
  | { name: 'sources'; back: Route }
  | { name: 'about' }
  | { name: 'settings'; back?: Route };

/** The pages of «طالب العلم», each with the page to go back to. */
const isTalib = (r: Route): r is Extract<Route, { name: 'talib' | 'talibSetup' | 'talibStudy' | 'talibTest' | 'talibCert' | 'talibQuiz' | 'talibPrograms' }> =>
  r.name === 'talib' || r.name === 'talibSetup' || r.name === 'talibStudy' || r.name === 'talibTest' || r.name === 'talibCert' || r.name === 'talibQuiz' || r.name === 'talibPrograms';

interface Props {
  onRequestLocation: () => Promise<DeviceLocation | null>;
  /** Asks for notifications (the tour's adhan card). */
  onAskNotifications?: () => Promise<boolean>;
  onPreviewAdhan: (id: MuezzinId) => void;
  onStopPreview: () => void;
  exactAlarms?: ExactAlarmControl;
  heading?: HeadingSource;
  tilt?: TiltSource;
  /** Tapped azkar reminders open the matching session. */
  azkarOpens?: AzkarOpenSource;
  adhanArrivals?: AdhanArrivalSource;
}

export function AppShell({ onRequestLocation, onAskNotifications, onPreviewAdhan, onStopPreview, exactAlarms, heading, tilt, azkarOpens, adhanArrivals }: Props) {
  const { snapshot, settings, updateSettings, now } = useApp();
  const { t, rtl, tokens } = useUi();
  // The page shown, and the pages behind it for the phone's back button.
  const [nav, setNav] = useState<Nav<Route>>({ route: { name: 'home' }, history: [] });
  const route = nav.route;
  const setRoute = useCallback((r: Route) => setNav((n) => navigate(n, r)), []);
  /** Leaves a finished page (a lesson, a test, a quiz) without keeping it for the back button. */
  const finishTo = useCallback((r: Route) => setNav((n) => replaceWith(n, r)), []);
  /** The mushaf asked for full screen: the tab bar steps aside. */
  const [fullScreen, setFullScreen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [riyadhMenu, setRiyadhMenu] = useState(false);
  const [misbahaOptions, setMisbahaOptions] = useState(false);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  const go = (r: Route) => {
    setMoreOpen(false);
    setRoute(r);
  };
  const insets = useSafeAreaInsets();
  // «تحديث متاح»: what Play offers this phone, asked at launch and whenever the app comes back.
  const [storeBuild, setStoreBuild] = useState(0);
  useEffect(() => {
    let alive = true;
    const ask = () => availableBuild().then((n) => alive && setStoreBuild(n)).catch(() => undefined);
    ask();
    const sub = RNAppState.addEventListener('change', (state) => state === 'active' && ask());
    return () => {
      alive = false;
      sub?.remove();
    };
  }, []);
  // «تسجيلات التسميع»: recordings past their days, and files no record keeps, go when the app starts
  // (as well as when the tasmee sheet opens), so the promise «يُحذف بعد المدة» holds even for a reader
  // who stopped reciting (Islamic review, 18 Dec). Once a launch.
  const purged = useRef(false);
  useEffect(() => {
    if (purged.current) return;
    purged.current = true;
    const ts = settings.quran.tasmee;
    purgeRecordings(ts.history, ts.keepDays, Date.now());
  }, [settings.quran.tasmee]);
  const showUpdate = offerUpdate(installedBuild(), storeBuild, settings.updateDismissed, false);
  // «طالب العلم» from home (its tile, its banner and the quick button at the top): the list of
  // programmes once there is one, else the first programme's start.
  const openTalib = () => go(settings.talib.on || settings.talibPrograms.length ? { name: 'talibPrograms', back: { name: 'home' } } : { name: 'talib', back: { name: 'home' } });
  const openAzkar = (kind: SessionKind, essential = false, at?: number) => setRoute({ name: 'azkar', kind, essential, at });
  // While the azkar reminder taps (AzkarNudge), the app opens on that session's azkar by any way in:
  // the launcher, the recent apps, a widget, a notification (Mohamed, 20 Dec). Opening the azkar
  // silences the taps (openedAzkar), and from then on everything opens as before.
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const nowRef = useRef(now);
  nowRef.current = now;
  const routeRef = useRef(route);
  routeRef.current = route;
  const nudgeKind = useCallback((): SessionKind | null => {
    const until = prayerVibration.activeNudge();
    return until > 0 ? nudgeSession(until, nowRef.current, settingsRef.current) : null;
  }, []);
  /** Routes to the tapping session's azkar; false when no reminder is tapping. */
  const toNudge = useCallback((): boolean => {
    const kind = nudgeKind();
    if (!kind) return false;
    const r = routeRef.current;
    if (r.name !== 'azkar' || r.kind !== kind) {
      setMoreOpen(false);
      setRoute({ name: 'azkar', kind, essential: false });
    }
    return true;
  }, [nudgeKind, setRoute]);
  useEffect(() => {
    toNudge();
    const sub = RNAppState.addEventListener?.('change', (state) => state === 'active' && toNudge());
    return () => sub?.remove();
  }, [toNudge]);
  // The adhan screen: from a tapped adhan notification, or when the app comes up while the app
  // itself plays an adhan (once per adhan: closing it leaves that adhan alone).
  const [adhanFor, setAdhanFor] = useState<PrayerId | null>(null);
  const closedAdhan = useRef<string | null>(null);
  const closeAdhan = useCallback(() => setAdhanFor(null), []);
  useEffect(() => {
    const check = () => {
      const now = playingAdhan();
      if (now && closedAdhan.current !== now.id) {
        closedAdhan.current = now.id;
        setAdhanFor(now.prayer);
      }
    };
    check();
    const sub = RNAppState.addEventListener?.('change', (state) => state === 'active' && check());
    return () => sub?.remove();
  }, []);
  // «إظهار شاشة الأذان» with the app open: the screen comes up as the adhan arrives.
  const screenOn = useRef(settings.adhanScreen);
  screenOn.current = settings.adhanScreen;
  useEffect(() => adhanArrivals?.subscribe((prayer) => screenOn.current && setAdhanFor(prayer)), [adhanArrivals]);
  useEffect(
    () =>
      azkarOpens?.subscribe((target) =>
        // The adhan screen comes first; any other notification gives way to the tapping azkar.
        target.startsWith('adhan:') ? setAdhanFor(target.slice(6) as PrayerId) : toNudge() ? undefined : target.startsWith('talibquiz:') ? setRoute({ name: 'talibQuiz', pick: Number(target.slice(10)), back: { name: 'home' } }) : setRoute(
          target === 'wird'
            ? { name: 'wird' }
            : target === 'kahf'
              ? { name: 'mushaf', at: SURAS[KAHF - 1].start, back: { name: 'quran' } }
              : target === 'talib'
                ? { name: 'talib', back: { name: 'home' } }
              : { name: 'azkar', kind: target as SessionKind, essential: false },
        ),
      ),
    [azkarOpens, toNudge],
  );
  // The wird widget opens muslimshield://wird (cold start included).
  useEffect(() => {
    const open = (url: string | null | undefined) => {
      // The wird widget gives way to the tapping azkar too (the adhan link below does not).
      if (url && /^muslimshield:\/\/wird/.test(url) && !toNudge()) setRoute({ name: 'wird' });
      // «إظهار شاشة الأذان»: the alarm at the adhan opens muslimshield://adhan/<prayer>.
      const adhan = url ? /^muslimshield:\/\/adhan\/(fajr|dhuhr|asr|maghrib|isha)/.exec(url) : null;
      if (adhan) setAdhanFor(adhan[1] as PrayerId);
    };
    Linking.getInitialURL().then(open).catch(() => undefined);
    const sub = Linking.addEventListener('url', (e) => open(e.url));
    return () => sub.remove();
  }, [toNudge]); // eslint-disable-line react-hooks/exhaustive-deps
  // The app closed by itself last time: offer to send why (once).
  useEffect(() => {
    const report = prayerVibration.crashReport();
    if (!report) return;
    const done = () => prayerVibration.clearCrash();
    Alert.alert(t.crash.title, t.crash.body, [
      { text: t.crash.later, style: 'cancel', onPress: done },
      {
        text: t.crash.send,
        onPress: () => {
          done();
          Share.share({ message: report }).catch(() => undefined);
        },
      },
    ]);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The phone's back button returns to the page before (Mohamed, 15 Dec), and
  // leaves the app only from home. With no trail behind a page (opened from a
  // link or a widget) it goes to the page's parent: a chapter to its list.
  const backRef = useRef<() => boolean>(() => false);
  const onBackPress = () => {
    const parent: Route | undefined =
      route.name === 'settings' || route.name === 'hadithCat' || route.name === 'nawawi' || route.name === 'hadithRead' || route.name === 'mushaf' || route.name === 'sources' || isTalib(route)
        ? route.back
        : route.name === 'hisnChapter'
          ? { name: 'hisn' }
          : route.name === 'riyadhChapter'
            ? { name: 'riyadhBook', book: bookIndexOf(RIYADH_BOOKS, route.page) }
            : route.name === 'riyadhBook'
              ? { name: 'riyadh' }
              : route.name === 'wirdSetup' || route.name === 'quranNotes'
                ? { name: 'wird' }
                : undefined;
    const next = goBack(nav, { name: 'home' } as Route, parent);
    if (!next) return false;
    setMoreOpen(false);
    setNav(next);
    return true;
  };
  useEffect(() => {
    backRef.current = onBackPress;
  });
  // Registered once, so sheets and the adhan screen, which add their own
  // listener later, still close first.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => backRef.current());
    return () => sub.remove();
  }, []);

  const tabs: TabItem<TabKey>[] = [
    { key: 'home', label: t.tabs.home, icon: 'home', color: SECTION_COLORS.home },
    { key: 'azkar', label: t.tabs.azkar, icon: 'azkar', color: SECTION_COLORS.azkar },
    { key: 'misbaha', label: t.tabs.misbaha, icon: 'misbaha', color: SECTION_COLORS.misbaha },
    { key: 'hisn', label: t.tabs.hisn, icon: 'hisn', color: SECTION_COLORS.hisn },
    // The Quran in the bar, the hadith in «المزيد» (Mohamed, 3 Dec).
    { key: 'quran', label: t.tabs.quran, icon: 'quran', color: SECTION_COLORS.quran },
    { key: 'more', label: t.tabs.more, icon: 'more', color: SECTION_COLORS.more, dot: !settings.riyadh.seen || !settings.wird.seen },
  ];
  const tabOf = (r: Route): TabKey => {
    switch (r.name) {
      case 'hisnChapter':
        return 'hisn';
      case 'quran':
        return 'quran';
      case 'mushaf':
        // Read from the wird plan, the mushaf belongs to «ورد الختمة» in «المزيد».
        return r.portion ? 'more' : 'quran';
      // «طالب العلم» lives on the home page now (Mohamed, 16 Dec: «البرامج»).
      case 'talib':
      case 'talibSetup':
      case 'talibStudy':
      case 'talibTest':
      case 'talibCert':
      case 'talibQuiz':
      case 'talibPrograms':
        return 'home';
      case 'settings':
      case 'hadith':
      case 'hadithCat':
      case 'nawawi':
      case 'hadithRead':
      case 'riyadh':
      case 'riyadhBook':
      case 'riyadhChapter':
      case 'calendar':
      case 'stats':
      case 'qibla':
      case 'wird':
      case 'wirdSetup':
      case 'quranNotes':
      case 'sources':
      case 'about':
        return 'more';
      default:
        return r.name;
    }
  };
  const activeTab: TabKey = moreOpen ? 'more' : tabOf(route);
  const onTab = (key: TabKey) => {
    if (key === 'more') return setMoreOpen((v) => !v);
    if (key === 'azkar') {
      setMoreOpen(false);
      return openAzkar(snapshot.session.kind);
    }
    go({ name: key } as Route);
  };
  const wirdRoutes = ['wird', 'wirdSetup', 'quranNotes'];
  const fromWird = route.name === 'mushaf' && !!route.portion;
  const moreItems = [
    { key: 'wird', label: t.wird.title, icon: 'quran' as const, art: <WirdColorIcon />, badge: settings.wird.seen ? undefined : t.wird.newBadge, selected: wirdRoutes.includes(route.name) || fromWird, onPress: () => {
      if (!settings.wird.seen) updateSettings((s) => ({ ...s, wird: { ...s.wird, seen: true } }));
      go({ name: 'wird' });
    } },
    { key: 'hadith', label: t.tabs.hadith, icon: 'hadith' as const, color: SECTION_COLORS.hadith, selected: ['hadith', 'hadithCat', 'nawawi', 'hadithRead'].includes(route.name), onPress: () => go({ name: 'hadith' }) },
    // رياض الصالحين (Mohamed, 11 Dec): beside the hadith encyclopedia.
    { key: 'riyadh', label: t.riyadh.title, icon: 'riyadh' as const, color: SECTION_COLORS.riyadh, badge: settings.riyadh.seen ? undefined : t.wird.newBadge, selected: route.name === 'riyadh' || route.name === 'riyadhBook' || route.name === 'riyadhChapter', onPress: () => {
      if (!settings.riyadh.seen) updateSettings((s) => ({ ...s, riyadh: { ...s.riyadh, seen: true } }));
      go({ name: 'riyadh' });
    } },
    { key: 'calendar', label: t.tabs.calendar, icon: 'calendar' as const, color: SECTION_COLORS.calendar, selected: route.name === 'calendar', onPress: () => go({ name: 'calendar' }) },
    { key: 'qibla', label: t.tabs.qibla, icon: 'qibla' as const, color: SECTION_COLORS.qibla, selected: route.name === 'qibla', onPress: () => go({ name: 'qibla' }) },
    { key: 'stats', label: t.tabs.stats, icon: 'stats' as const, color: SECTION_COLORS.stats, selected: route.name === 'stats', onPress: () => go({ name: 'stats' }) },
    // About the app (no developer's name: made for the reward, asking for a dua) and sharing it (Mohamed, 8 Dec).
    { key: 'about', label: t.about.title, icon: 'heart' as const, color: SECTION_COLORS.heart, selected: route.name === 'about', onPress: () => go({ name: 'about' }) },
    {
      key: 'share',
      label: t.about.share,
      icon: 'share' as const,
      color: SECTION_COLORS.share,
      selected: false,
      onPress: () => {
        setMoreOpen(false);
        void shareApp(t.about.shareMessage);
      },
    },
    // Settings left every header (Mohamed, 3 Dec): it is here, last.
    { key: 'settings', label: t.tabs.settings, icon: 'settings' as const, color: SECTION_COLORS.settings, selected: route.name === 'settings', onPress: () => go({ name: 'settings' }) },
  ];
  const title =
    route.name === 'settings'
      ? t.settings.title
      : route.name === 'home'
        ? t.appName
        : route.name === 'azkar'
          ? t.tabs.azkar
          : route.name === 'hisnChapter'
            ? t.tabs.hisn
            : route.name === 'hadithCat' || route.name === 'nawawi'
              ? t.tabs.hadith
              : route.name === 'talibSetup'
                ? t.talib.settings
              : route.name === 'talibTest'
                ? t.talib.testTitle(t.talib.stage(settings.talib.certs.length + 1))
              : route.name === 'talibPrograms'
                ? t.talib.myPrograms
              : isTalib(route)
                ? settings.talib.title || t.talib.title
              : route.name === 'hadithRead'
                ? t.hadith.hadith
                : route.name === 'wird'
                  ? t.wird.title
                  : route.name === 'quran' || route.name === 'mushaf'
                    ? t.quran.title
                  : route.name === 'wirdSetup'
                    ? settings.wird.plan
                      ? t.wird.settings
                      : t.wird.setup.title
                    : route.name === 'quranNotes'
                      ? t.wird.list.title
                      : route.name === 'sources'
                        ? t.sources.title
                        : route.name === 'about'
                          ? t.about.title
                          : route.name === 'riyadh' || route.name === 'riyadhBook' || route.name === 'riyadhChapter'
                            ? t.riyadh.title
                          : t.tabs[route.name];
  // The reader, a Hisn chapter and the calendar (its views in the title row) draw their own header.
  const ownHeader = route.name === 'azkar' || route.name === 'hadith' || route.name === 'hisn' || route.name === 'hisnChapter' || route.name === 'mushaf' || route.name === 'calendar' || route.name === 'quran' || route.name === 'riyadh';

  return (
    <SparkleProvider>
      <View
        style={[
          styles.root,
          // Full-screen mushaf: no tab bar, so the page keeps clear of the phone's navigation bar itself.
          { paddingTop: insets.top, paddingBottom: fullScreen && route.name === 'mushaf' ? insets.bottom : 0, backgroundColor: tokens.bg, direction: rtl ? 'rtl' : 'ltr' },
        ]}
      >
        <StatusBar style={tokens.mode === 'dark' ? 'light' : 'dark'} />
        {/* The geometric background (design أ), fixed behind every page but the mushaf's paper (Mohamed, 16 Dec). */}
        {route.name !== 'mushaf' ? <AppBackground dark={tokens.mode === 'dark'} bg={tokens.bg} tone={settings.backgroundTone} /> : null}
        {!ownHeader ? (
          <TopBar
            title={title}
            tokens={tokens}
            darkA11y={tokens.mode === 'dark' ? t.topBar.light : t.topBar.dark}
            onToggleDark={() => updateSettings((s) => ({ ...s, appearance: s.appearance === 'dark' ? 'light' : 'dark' }))}
            onBack={
              route.name === 'settings' && route.back
                ? () => setRoute(route.back!)
                : route.name === 'hadithCat' || route.name === 'nawawi' || route.name === 'hadithRead' || route.name === 'sources' || isTalib(route)
                  ? () => setRoute(route.back)
                  : route.name === 'wirdSetup' || route.name === 'quranNotes'
                    ? () => setRoute({ name: 'wird' })
                    : route.name === 'riyadhChapter'
                      ? () => setRoute({ name: 'riyadhBook', book: bookIndexOf(RIYADH_BOOKS, route.page) })
                      : route.name === 'riyadhBook'
                        ? () => setRoute({ name: 'riyadh' })
                    : undefined
            }
            backA11y={t.common.back}
            extra={
              // The programme's own settings beside the dark-mode button, coloured like the azkar
              // settings button so it does not look like the app's gear (Mohamed, 16 Dec).
              route.name === 'talib' && settings.talib.on ? (
                <IconButton testID="talib-settings" icon="sliders" label={t.talib.settings} onPress={() => go({ name: 'talibSetup', back: route })} background={tokens.accent} color={tokens.onAccent} />
              ) : route.name === 'home' ? (
                // The day's warnings, beside the dark-mode button (Mohamed, 18 Dec, design ب).
                <HomeBell onOpenAzkar={(kind) => openAzkar(kind)} onOpenTalib={openTalib} />
              ) : route.name === 'misbaha' ? (
                // The misbaha's own settings beside dark mode, like Hisn al-Muslim (Mohamed, 16 Dec).
                <IconButton testID="misbaha-settings" icon="sliders" label={t.misbaha.options} onPress={() => setMisbahaOptions(true)} background={tokens.accent} color={tokens.onAccent} />
              ) : undefined
            }
            extraFits={route.name === 'talib' || route.name === 'misbaha' || route.name === 'home'}
            menu={
              route.name === 'riyadhBook' || route.name === 'riyadhChapter'
                ? { onPress: () => setRiyadhMenu(true), a11y: t.riyadh.menuA11y, testID: 'riyadh-menu', color: SECTION_COLORS.riyadh }
                : undefined
            }
            rtl={rtl}
          />
        ) : null}
        <View style={styles.body}>
          {/* Each page fades and rises into place (Mohamed, 14 Dec: calm motion everywhere). */}
          <ScreenFade key={route.name} testID="screen-fade">
          {route.name === 'home' && (
            <HomeScreen
              onOpenAzkar={openAzkar}
              onOpenWird={() => go({ name: 'wird' })}
              onOpenCalendar={(lead) => go({ name: 'calendar', lead })}
              onOpenSettings={() => go({ name: 'settings', back: { name: 'home' } })}
              onOpenSection={(key) => {
                if (key === 'riyadh' && !settings.riyadh.seen) updateSettings((s) => ({ ...s, riyadh: { ...s.riyadh, seen: true } }));
                go(key === 'nawawi' ? { name: 'nawawi', back: { name: 'home' } } : { name: key });
              }}
              onOpenQuran={({ page, listen, tasmee }) => go({ name: 'mushaf', page, listen, tasmee, back: { name: 'home' } })}
              // One programme not started yet: straight in (guide, then sources); otherwise «برامجي».
              onOpenTalib={openTalib}
              update={
                showUpdate
                  ? {
                      onUpdate: () => {
                        openUpdate().catch(() => undefined);
                      },
                      onClose: () => updateSettings((x) => ({ ...x, updateDismissed: storeBuild })),
                    }
                  : undefined
              }
              exactAlarms={exactAlarms}
            />
          )}
          {route.name === 'azkar' && (
            <AzkarScreen
              key={`${route.kind}-${route.essential ? 'e' : 'a'}-${route.at ?? ''}`}
              initialKind={route.kind}
              initialEssential={route.essential}
              initialAt={route.at}
            />
          )}
          {route.name === 'misbaha' && <MisbahaScreen optionsOpen={misbahaOptions} onOptionsChange={setMisbahaOptions} />}
          {route.name === 'hisn' && <HisnScreen onOpen={(id) => go({ name: 'hisnChapter', id })} />}
          {route.name === 'hisnChapter' && <HisnChapterScreen key={route.id} id={route.id} onOpen={(id) => go({ name: 'hisnChapter', id })} />}
          {route.name === 'riyadh' && <RiyadhScreen onOpen={(page, hadith) => go({ name: 'riyadhChapter', page, hadith })} onBook={(book) => go({ name: 'riyadhBook', book })} onMenu={() => setRiyadhMenu(true)} />}
          {route.name === 'home' && settings.talib.on && settings.talib.popupDay !== dateKey(now) && !adhanFor ? (
            <TalibPopup onStart={(mode) => go({ name: 'talibStudy', mode, back: { name: 'talib', back: { name: 'home' } } })} />
          ) : null}
          <RiyadhDrawer
            visible={riyadhMenu && (route.name === 'riyadh' || route.name === 'riyadhBook' || route.name === 'riyadhChapter')}
            onClose={() => setRiyadhMenu(false)}
            page={route.name === 'riyadhChapter' ? route.page : undefined}
            book={route.name === 'riyadhBook' ? route.book : undefined}
            onOpen={(page) => go({ name: 'riyadhChapter', page })}
          />
          {route.name === 'riyadhBook' && <RiyadhBookScreen book={route.book} onOpen={(page) => go({ name: 'riyadhChapter', page })} />}
          {route.name === 'riyadhChapter' && <RiyadhChapterScreen key={route.page} page={route.page} hadith={route.hadith} onOpen={(page) => go({ name: 'riyadhChapter', page })} />}
          {route.name === 'hadith' && (
            <HadithScreen
              onOpenCategory={(id) => go({ name: 'hadithCat', id, back: route })}
              onOpenHadith={(id, list) => go({ name: 'hadithRead', id, list, back: route })}
              onOpenNawawi={() => go({ name: 'nawawi', back: route })}
            />
          )}
          {route.name === 'talib' && (
            <TalibScreen
              onStudy={(mode, ids) => go({ name: 'talibStudy', mode, ids, back: route })}
              onTest={() => go({ name: 'talibTest', back: route })}
              onCert={(stage) => go({ name: 'talibCert', stage, back: route })}
              onSetup={() => go({ name: 'talibSetup', back: route })}
            />
          )}
          {route.name === 'talibSetup' && <TalibSetup editing onDone={() => finishTo(route.back)} />}
          {route.name === 'talibPrograms' && (
            <TalibPrograms onOpen={() => go({ name: 'talib', back: route })} onNew={() => go({ name: 'talib', back: route })} />
          )}
          {route.name === 'talibStudy' && <TalibStudy mode={route.mode} ids={route.ids} onDone={() => finishTo(route.back)} />}
          {route.name === 'talibTest' && <TalibTest onCert={(stage) => finishTo({ name: 'talibCert', stage, back: route.back })} onDone={() => finishTo(route.back)} />}
          {route.name === 'talibCert' && <TalibCert stage={route.stage} />}
          {route.name === 'talibQuiz' && <TalibQuiz pick={route.pick} onRoad={() => finishTo({ name: 'talib', back: { name: 'home' } })} />}
          {route.name === 'nawawi' && <NawawiScreen onOpenHadith={(id, list) => go({ name: 'hadithRead', id, list, back: route })} />}
          {route.name === 'hadithCat' && (
            <HadithCategoryScreen
              key={route.id}
              id={route.id}
              onOpenCategory={(id) => go({ name: 'hadithCat', id, back: route })}
              onOpenHadith={(id, list) => go({ name: 'hadithRead', id, list, back: route })}
            />
          )}
          {route.name === 'hadithRead' && (
            // Previous and next replace the page, so back still returns to the list.
            <HadithReaderScreen id={route.id} list={route.list} onOpen={(id, list) => setRoute({ name: 'hadithRead', id, list, back: route.back })} />
          )}
          {route.name === 'stats' && <StatsScreen />}
          {route.name === 'qibla' && <QiblaScreen heading={heading} tilt={tilt} onRequestLocation={onRequestLocation} />}
          {route.name === 'calendar' && <CalendarScreen key={route.lead ?? 'tab'} initialLead={route.lead} openToday={!!route.lead} />}
          {route.name === 'wird' && (
            <WirdScreen
              onRead={(portion, at) => {
                const plan = settings.wird.plan;
                if (!plan || !portion) return;
                go({ name: 'mushaf', portion, at: at ?? describe(plan.startAyah, portion).ayahs[0], back: { name: 'wird' } });
              }}
              onSetup={() => go({ name: 'wirdSetup' })}
              onNotes={() => go({ name: 'quranNotes' })}
              onSources={() => go({ name: 'sources', back: { name: 'wird' } })}
            />
          )}
          {route.name === 'wirdSetup' && <WirdSetupScreen onStarted={() => setRoute({ name: 'wird' })} />}
          {route.name === 'quran' && <QuranScreen onOpen={(target) => go({ name: 'mushaf', ...target, back: { name: 'quran' } })} />}
          {route.name === 'mushaf' && (
            <MushafScreen
              key={`${route.page ?? ''}-${route.at ?? ''}-${route.recite?.id ?? ''}-${route.listen ? 'l' : ''}-${route.tasmee ?? ''}`}
              page={route.page}
              at={route.at}
              mark={route.mark}
              portion={route.portion}
              recite={route.recite}
              listen={route.listen}
              tasmee={route.tasmee}
              onFull={setFullScreen}
              onBack={() => setRoute(route.back)}
              onIndex={route.portion ? undefined : () => setRoute({ name: 'quran' })}
            />
          )}
          {route.name === 'quranNotes' && <QuranNotesScreen onOpen={(at) => go({ name: 'mushaf', at, back: { name: 'quranNotes' } })} />}
          {route.name === 'sources' && <SourcesScreen />}
          {route.name === 'about' && (
            <AboutScreen
              onOpenHadith={(id) => go({ name: 'hadithRead', id, list: [id], back: { name: 'about' } })}
              onSources={() => go({ name: 'sources', back: { name: 'about' } })}
            />
          )}
          {route.name === 'settings' && (
            <SettingsScreen onRequestLocation={onRequestLocation} onPreviewAdhan={onPreviewAdhan} onStopPreview={onStopPreview} exactAlarms={exactAlarms} />
          )}
          </ScreenFade>
          {/* The header does not cut the page: what scrolls up fades into it (Mohamed, 16 Dec). */}
          {!ownHeader ? <HeaderFade color={tokens.bg} /> : null}
          {moreOpen ? <MoreSheet items={moreItems} title={t.more.title} closeLabel={t.more.close} onClose={closeMore} tokens={tokens} /> : null}
        </View>
        {fullScreen && route.name === 'mushaf' ? null : <TabBar items={tabs} active={activeTab} onChange={onTab} tokens={tokens} rtl={rtl} bottomInset={insets.bottom} />}
        {settings.onboarded ? null : <Onboarding onRequestLocation={onRequestLocation} onAskNotifications={onAskNotifications} />}
        <AdhanScreen prayer={adhanFor} onClose={closeAdhan} />
      </View>
    </SparkleProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { flex: 1 },
});
