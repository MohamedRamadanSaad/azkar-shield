/**
 * Screen switching, the header controls and the bottom navigation. Kept
 * separate from App.tsx so it is testable. The root view sets the layout
 * direction from the language (Arabic right-to-left, English left-to-right).
 */
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, View, type HostInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AcademyAlert } from '../domain/academy';
import type { DeviceLocation, MuezzinId, SessionKind } from '../domain/types';
import { bookIndexOf } from '../domain/riyadh';
import { ASK_BOOK_URL } from '../domain/library';
import { LIBRARY_TEXT } from '../i18n/library';
import { FOCUS_TEXT } from '../i18n/focus';
import { LETTERS_TEXT } from '../i18n/letters';
import { TOUR_TEXT } from '../i18n/tour';
import { discover, type Discovery } from '../domain/tour';
import { onAskDiscover } from './tour/bus';
import { DiscoverSheet, type DiscoverLook } from './tour/DiscoverSheet';
import { reveal, toTop } from './tour/reveal';
import { measureSpot } from './tour/spots';
import { Tour, type TourStep } from './tour/Tour';
import type { HeadingSource } from '../services/heading';
import type { AdhanArrivalSource, AzkarOpenSource } from '../services/notifications';
import type { TiltSource } from '../services/tilt';
import { installedBuild } from '../services/appUpdate';
import { useApp } from '../state/AppState';
import { backTo, goBack, navigate, replaceWith, restartAt, type Nav } from './navHistory';
import { academy, useAcademy } from './academy/store';
import { takeBackStep } from './backSteps';
import { academyText, setAcademyLang } from '../i18n/academy';
import { AcademyBell, openAlert } from './academy/alerts';
import { acceptInvite } from './academy/find';
import { morphBack, MorphLayer, morphTo } from './academy/morph';
import { academyTitle, type AcademyView } from './academy/views';
import { WhoBadge, whoIsIn } from './academy/who';
import { dateKey } from '../domain/sessions';
import { settleActive, switchProgram } from '../domain/talib';
import { alertTarget, hasOwnHeader, isLibrary, isRiyadh, isTalib, openTalibTarget, HADITH_ROUTES, parentOf, quickRoute, tabOf, titleOf, WIRD_ROUTES, type Route, type TabKey } from './routes';
import { useAdhanScreen, useAppLinks, useAzkarNudge, useCrashReportPrompt, useHardwareBack, useNotificationTargets, usePurgeRecordingsOnce, useStoreBuild } from './shell/useShellEffects';
import { AdhanScreen } from './components/AdhanScreen';
import { HomeBell } from './components/HomeBell';
import { HomeMail, mailMoved, MailPointer } from './letters/HomeMail';
import { LettersGuard } from './letters/LettersGuard';
import { SECTION_COLORS } from './components/ColorTile';
import type { BeadsDhikr } from '../domain/beads';
import { BeadsFan, type FanPick, type FanPlace } from './quick/BeadsFan';
import { BeadsSheet } from './quick/BeadsSheet';
import type { Quick } from '../domain/quick';
import { moreSections, MoreSheet, WAVE_MS } from './components/MoreSheet';
import { SparkleProvider } from './components/Sparkle';
import { TabBar, type TabItem } from './components/TabBar';
import { IconButton } from './components/IconButton';
import { TopBar } from './components/TopBar';
import { AppBackground, HeaderFade } from './components/AppBackground';
import { offerUpdate } from '../domain/appUpdate';
import { MarqoomIcon, WirdColorIcon } from './components/ColorIcons';
import { shareApp } from './screens/AboutScreen';
import { RIYADH_BOOKS } from './screens/RiyadhScreen';
import type { ExactAlarmControl } from './screens/SettingsScreen';
import { KeptTabs, isKept } from './shell/KeptTabs';
import { RouteView } from './shell/RouteView';
import { touched } from './heavy';
import { ScreenFade, pageMoveOf, type PageMove } from './motion';
import { CONTACT_URL } from './links';
import { useUi } from './useUi';
import { Onboarding } from './components/Onboarding';
import { ReviewPrompt } from './components/ReviewPrompt';
import { useAcademyWords } from './shell/useAcademyWords';
import { academyCups, academyFeed, checkAcademyAlerts } from '../services/academyAlerts';
import { WinnerCup } from './components/WinnerCup';
import { useReviewPrompt } from './shell/useReviewPrompt';
import { DECOR_TEXT } from '../i18n/decor';
import { Celebration } from './decor/Celebration';
import { DecorStrip } from './decor/DecorStrip';
import { useClipNews } from './clips/useClipNews';
import { useMailFresh } from './letters/useLetters';
import { useDecorFresh, useDecorNow, useParty, useWordsNow } from './decor/useDecor';
import { WordsLine } from './decor/WordsLine';
import { rateInStore } from '../services/reviewPrompt';

export type { Route, TabKey } from './routes';

interface Props {
  onRequestLocation: () => Promise<DeviceLocation | null>;
  /** Asks for notifications (the tour's adhan card). */
  onAskNotifications?: () => Promise<boolean>;
  onPreviewAdhan: (id: MuezzinId, name: string, onEnd: () => void) => void;
  onStopPreview: () => void;
  exactAlarms?: ExactAlarmControl;
  heading?: HeadingSource;
  tilt?: TiltSource;
  /** Tapped azkar reminders open the matching session. */
  azkarOpens?: AzkarOpenSource;
  adhanArrivals?: AdhanArrivalSource;
  /** Something of the app's own is over the shell (its opening picture, the forced update): the tour waits. */
  covered?: boolean;
}

/** The Riyadh book a chapter's page belongs to. */
/** Every press is noted, and none is taken. */
const noteTouch = () => {
  touched();
  return false;
};
const riyadhBookOf = (page: number) => bookIndexOf(RIYADH_BOOKS, page);

/** How long home has been up, with nothing else over it, before the walk begins; and after «المزيد» closes. */
export const TOUR_AFTER_MS = 1600;
export const TOUR_AGAIN_MS = 450;
/** «المزيد» pressed again within this does not close: it is a hurried second press, not a change of mind. */
export const MORE_AGAIN_MS = 500;

export function AppShell({ onRequestLocation, onAskNotifications, onPreviewAdhan, onStopPreview, exactAlarms, heading, tilt, azkarOpens, adhanArrivals, covered = false }: Props) {
  const { snapshot, settings, updateSettings, now } = useApp();
  const { t, f, rtl, tokens, lang } = useUi();
  // The page shown, and the pages behind it for the phone's back button.
  const [nav, setNav] = useState<Nav<Route>>({ route: { name: 'home' }, history: [] });
  const route = nav.route;
  // How the next page comes in (Mohamed, 20 Dec, option «أ»): a tab or a finished page fades,
  // a page opened slides in the reading direction, back slides the other way. A hint lasts a moment
  // only, so a tab tapped on the page already shown cannot colour a later move.
  const moveHint = useRef<{ kind: 'tab' | 'replace'; at: number } | null>(null);
  const shown = useRef({ nav, move: 'fade' as PageMove });
  if (shown.current.nav !== nav) {
    const hint = moveHint.current && Date.now() - moveHint.current.at < 1000 ? moveHint.current.kind : null;
    shown.current = { nav, move: pageMoveOf(shown.current.nav, nav, hint) };
    moveHint.current = null;
  }
  const setRoute = useCallback((r: Route) => setNav((n) => navigate(n, r)), []);
  /** Leaves a finished page (a lesson, a test, a quiz) without keeping it for the back button. */
  const finishTo = useCallback((r: Route) => {
    moveHint.current = { kind: 'replace', at: Date.now() };
    setNav((n) => replaceWith(n, r));
  }, []);
  /** A flow of the academies is over: its pages are not kept for back. */
  const academyHome = useCallback(() => {
    moveHint.current = { kind: 'replace', at: Date.now() };
    setNav((n) => {
      const rest = restartAt(n, n.route, (r) => r.name === 'academy');
      return { ...rest, route: { name: 'academy', view: { at: 'home' }, back: rest.history[rest.history.length - 1] ?? { name: 'home' } } };
    });
  }, []);
  const academyState = useAcademy();
  setAcademyLang(lang);
  // The phone closed the app while he was sending his code from WhatsApp: it opens again on the
  // code's page, with the pages he came through behind it (Mohamed, 23 Dec).
  useEffect(() => {
    void academy
      .open()
      .catch(() => undefined)
      .then(() => {
        if (!academy.get().sending) return;
        const home: Route = { name: 'home' };
        const first: Route = { name: 'academy', view: { at: 'home' }, back: home };
        const enter: Route = { name: 'academy', view: { at: 'enter' }, back: first };
        const phone: Route = { name: 'academy', view: { at: 'phone' }, back: enter };
        setNav((n) => (n.route.name === 'home' && !n.history.length ? { route: { name: 'academy', view: { at: 'confirm' }, back: phone }, history: [home, first, enter, phone] } : n));
      });
  }, []);
  /** The mushaf asked for full screen: the tab bar steps aside. */
  const [fullScreen, setFullScreen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [riyadhMenu, setRiyadhMenu] = useState(false);
  const [misbahaOptions, setMisbahaOptions] = useState(false);
  const [talibTrash, setTalibTrash] = useState(false);
  // The misbaha's button opens three over it (Mohamed, 30 Dec, design أ), and a dhikr of the book may be brought to it.
  const [fan, setFan] = useState(false);
  const [beadsList, setBeadsList] = useState(false);
  const [bring, setBring] = useState<{ text: string; count: number } | null>(null);
  const [beadsAt, setBeadsAt] = useState<FanPlace | null>(null);
  const closeFan = useCallback(() => setFan(false), []);
  const onPlace = useCallback((key: TabKey, p: FanPlace) => {
    if (key === 'misbaha') setBeadsAt((o) => (o && o.x === p.x && o.w === p.w && o.bar === p.bar ? o : p));
  }, []);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  const moreIsOpen = useRef(false);
  moreIsOpen.current = moreOpen;
  const moreAt = useRef(0);
  /** The page last opened from «المزيد», and how deep it is in the trail. */
  const fromMore = useRef<{ name: Route['name']; depth: number } | null>(null);
  const go = (r: Route) => {
    if (moreOpen) {
      const next = navigate(nav, r);
      fromMore.current = next.history.length > nav.history.length ? { name: r.name, depth: next.history.length } : null;
    }
    setMoreOpen(false);
    setRoute(r);
  };
  const insets = useSafeAreaInsets();
  /** The mail's icon on home: the words under the header point at it. */
  const mailAt = useRef<HostInstance>(null);
  // The mail could not be drawn on home: its icon and its words go together, and home stays (LettersGuard).
  const [mailOk, setMailOk] = useState(true);
  const mailBroke = useCallback(() => setMailOk(false), []);
  /** «جديد» seen: the badge in «المزيد» goes. */
  const markSeen = (key: 'wird' | 'riyadh' | 'library') => {
    if (!settings[key].seen) updateSettings((s) => ({ ...s, [key]: { ...s[key], seen: true } }));
  };
  const storeBuild = useStoreBuild();
  usePurgeRecordingsOnce(settings.quran.tasmee);
  const showUpdate = offerUpdate(installedBuild(), storeBuild, settings.updateDismissed, false);
  // «طالب العلم» from home (its tile, its banner and the quick button at the top): the list of
  // programmes once there is one, else the first programme's start.
  const openTalib = () => go(settings.talib.on || settings.talibPrograms.length || settings.talibTrash.length ? { name: 'talibPrograms', back: { name: 'home' } } : { name: 'talib', back: { name: 'home' } });
  const openQuick = (q: Quick) => {
    const to = quickRoute(q, settings);
    if (!to) return;
    if (to.name === 'talibPrograms') return openTalib();
    if (to.name === 'wird' || to.name === 'riyadh' || to.name === 'library') markSeen(to.name);
    go(to);
  };
  const openAzkar = (kind: SessionKind, essential = false, at?: number) => setRoute({ name: 'azkar', kind, essential, at });
  const toNudge = useAzkarNudge({ settings, now, route, setRoute, closeMore });
  /** Something that reached him from an academy, pressed outside the app: its page, or the list when it is not known. */
  const openAcademy = async (x: AcademyAlert | string) => {
    const first: Route = { name: 'academy', view: { at: 'home' }, back: { name: 'home' } };
    if (typeof x === 'string' && !academyFeed.get()) await checkAcademyAlerts(true, academy.get().api);
    const alert = typeof x === 'string' ? academyFeed.get()?.find((y) => y.id === x) : x;
    const view: AcademyView | null = alert ? await openAlert(alert).catch(() => null) : { at: 'alerts' };
    setRoute(view && view.at !== 'home' ? { name: 'academy', view, back: first } : first);
  };
  const win = useAcademyWords(true);
  const { adhanFor, showAdhan, closeAdhan } = useAdhanScreen(settings.adhanScreen, adhanArrivals);
  const openTalibOf = (target: string) => {
    const open = openTalibTarget(target, settings, dateKey(now));
    if (open.id) updateSettings((x) => ({ ...x, ...switchProgram(x.talib, x.talibPrograms, open.id!) }));
    setRoute(open.route);
  };
  useNotificationTargets(azkarOpens, toNudge, setRoute, showAdhan, openTalibOf, (target) => void openAcademy(alertTarget(target)!));
  // A new programme left before it was started gives way, on home, to the one that runs: the card,
  // the bell and the day's reminder are that one's. The unfinished one waits in «برامجي».
  const atHome = route.name === 'home';
  // «جولة في التطبيق» (Mohamed, 1 Jan, design أ): once, on home, with nothing else up; again from «المزيد». And «اكتشف
  // درع المسلم» (design ج), from the icon under the place's name on home.
  const [tour, setTour] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  useEffect(() => onAskDiscover(() => setDiscovering(true)), []);
  // «الإعلانات والزينة» (Mohamed, 1 Jan): the bunting of the occasion on the pages, its celebration once a day and at a
  // press on the lantern, and the moving words on home. What shows is chosen on the site.
  useDecorFresh();
  const newClipCount = useClipNews();
  useMailFresh();
  const decorNow = useDecorNow(settings.decor, now);
  const wordsNow = useWordsNow(now);
  const party = useParty(decorNow, now, covered || !atHome || !!adhanFor || moreOpen || !settings.onboarded || !!win || discovering || tour);
  const tourWaits = covered || !atHome || !!adhanFor || moreOpen || !settings.onboarded || settings.tourSeen || !!win || discovering || party.on || party.waiting;
  useEffect(() => {
    if (tourWaits) return undefined;
    const timer = setTimeout(() => setTour(true), TOUR_AFTER_MS);
    return () => clearTimeout(timer);
  }, [tourWaits]);
  const endTour = useCallback(() => {
    setTour(false);
    // Home as it was: the menu it opened closes, and the page goes back to its top.
    setMoreOpen(false);
    toTop('home');
    updateSettings((x) => (x.tourSeen ? x : { ...x, tourSeen: true }));
  }, [updateSettings]);
  useEffect(() => {
    if (!atHome || !settleActive(settings.talib, settings.talibPrograms)) return;
    updateSettings((x) => ({ ...x, ...(settleActive(x.talib, x.talibPrograms) ?? {}) }));
  }, [atHome, settings.talib, settings.talibPrograms, updateSettings]);
  useAppLinks(toNudge, setRoute, showAdhan, (code) => {
    const first: Route = { name: 'academy', view: { at: 'home' }, back: { name: 'home' } };
    setRoute(first);
    void acceptInvite(code, () => setRoute({ name: 'academy', view: { at: 'enter' }, back: first }));
    // The hadith widget: with no programme running it asks for one, so its tap opens where one is made.
  }, (target) => (settings.talib.on || settings.talibPrograms.some((p) => p.on) ? openTalibOf(target) : setRoute({ name: 'talibPrograms', back: { name: 'home' } })));
  // The manager's parts and «+» shrink back into their buttons when they are left.
  const academyAt = route.name === 'academy' ? route.view.at : null;
  const wasAt = useRef(academyAt);
  useEffect(() => {
    if (wasAt.current && wasAt.current !== academyAt && (academyAt === 'home' || (academyAt === 'contests' && wasAt.current === 'contestEdit'))) morphBack(wasAt.current);
    wasAt.current = academyAt;
  }, [academyAt]);
  const plus = useRef<HostInstance>(null);
  useCrashReportPrompt(t);
  // «قيِّم درع المسلم» (Mohamed, 21 Dec, design ب): on the home page only, with nothing else up.
  const review = useReviewPrompt(route.name !== 'home' || !!adhanFor || moreOpen || !settings.onboarded || !!win || party.on);
  // The phone's back button returns to the page before (Mohamed, 15 Dec), and
  // leaves the app only from home. With no trail behind a page (opened from a
  // link or a widget) it goes to the page's parent: a chapter to its list.
  // A page opened from «المزيد» goes back to «المزيد», which was the step before it (Mohamed, 29 Dec).
  const goBackOne = () => {
    if (takeBackStep()) return true;
    const next = goBack(nav, { name: 'home' } as Route, parentOf(route, riyadhBookOf));
    if (!next) return false;
    const from = fromMore.current;
    const toMore = !!from && from.depth === nav.history.length && from.name === route.name;
    if (toMore || (from && next.history.length < from.depth)) fromMore.current = null;
    setMoreOpen(toMore);
    setNav(next);
    return true;
  };
  useHardwareBack(goBackOne);

  // The same list until something in it changes, so the bar is not drawn again with every page (memo in TabBar).
  const fresh = !settings.riyadh.seen || !settings.wird.seen || !settings.library.seen || newClipCount > 0;
  const tabs = useMemo<TabItem<TabKey>[]>(() => [
    { key: 'home', label: t.tabs.home, icon: 'home', color: SECTION_COLORS.home },
    { key: 'azkar', label: t.tabs.azkar, icon: 'azkar', color: SECTION_COLORS.azkar },
    // The Quran in the bar, the hadith in «المزيد» (Mohamed, 3 Dec); after the azkar, by its full name (26 Dec).
    { key: 'quran', label: t.tabs.quran, icon: 'quran', color: SECTION_COLORS.quran },
    { key: 'misbaha', label: t.tabs.misbaha, icon: 'misbaha', color: SECTION_COLORS.misbaha },
    { key: 'hisn', label: t.tabs.hisn, short: t.tabs.hisnTab, icon: 'hisn', color: SECTION_COLORS.hisn },
    { key: 'more', label: t.tabs.more, icon: 'more', color: SECTION_COLORS.more, dot: fresh },
  ], [t, fresh]);
  const activeTab: TabKey = moreOpen ? 'more' : tabOf(route);
  const pressTab = useRef<(key: TabKey) => void>(() => undefined);
  const onTab = useCallback((key: TabKey) => pressTab.current(key), []);
  pressTab.current = (key) => {
    if (key === 'more') {
      // A second press right after the first is the same press (the phone was slow to answer): it does not close what it opened.
      if (Date.now() - moreAt.current < MORE_AGAIN_MS) return setMoreOpen(true);
      if (!moreOpen) moreAt.current = Date.now();
      return setMoreOpen(!moreOpen);
    }
    // Where its place is not known yet, the misbaha opens at once.
    if (key === 'misbaha' && beadsAt) return setFan(true);
    moveHint.current = { kind: 'tab', at: Date.now() };
    if (key === 'azkar') {
      setMoreOpen(false);
      return openAzkar(snapshot.session.kind);
    }
    go({ name: key } as Route);
  };
  const count = (d: BeadsDhikr) => {
    moveHint.current = { kind: 'tab', at: Date.now() };
    setBring({ text: d.text, count: d.count });
    go({ name: 'misbaha' });
  };
  const onFan = (p: FanPick) => {
    setFan(false);
    if (p === 'hisn') return setBeadsList(true);
    if (typeof p === 'object') return count(p);
    moveHint.current = { kind: 'tab', at: Date.now() };
    go({ name: p });
  };
  const fromWird = route.name === 'mushaf' && !!route.portion;
  /** Made only when «المزيد» is open. */
  const moreItems = () => [
    { key: 'wird', label: t.wird.title, icon: 'quran' as const, group: 'reading' as const, art: <WirdColorIcon />, badge: settings.wird.seen ? undefined : t.wird.newBadge, selected: WIRD_ROUTES.includes(route.name) || fromWird, onPress: () => {
      markSeen('wird');
      go({ name: 'wird' });
    } },
    { key: 'hadith', label: t.tabs.hadith, icon: 'hadith' as const, group: 'reading' as const, color: SECTION_COLORS.hadith, selected: HADITH_ROUTES.includes(route.name), onPress: () => go({ name: 'hadith' }) },
    // رياض الصالحين (Mohamed, 11 Dec): beside the hadith encyclopedia.
    { key: 'riyadh', label: t.riyadh.title, icon: 'riyadh' as const, group: 'reading' as const, color: SECTION_COLORS.riyadh, badge: settings.riyadh.seen ? undefined : t.wird.newBadge, selected: isRiyadh(route), onPress: () => {
      markSeen('riyadh');
      go({ name: 'riyadh' });
    } },
    // «المكتبة الإسلامية» after رياض الصالحين, with «المتون» inside it (Mohamed, 29 Dec).
    { key: 'library', label: LIBRARY_TEXT[settings.language].title, icon: 'books' as const, group: 'reading' as const, color: SECTION_COLORS.library, badge: settings.library.seen ? undefined : t.wird.newBadge, selected: isLibrary(route), onPress: () => {
      markSeen('library');
      go({ name: 'library' });
    } },
    // «البرامج» (Mohamed, 27 Dec): what goes on from day to day, «طالب العلم» and the academies with their contests.
    { key: 'talib', label: t.talib.title, icon: 'book' as const, group: 'programs' as const, color: SECTION_COLORS.talib, selected: isTalib(route), onPress: openTalib },
    { key: 'academy', label: t.academy, icon: 'school' as const, group: 'programs' as const, color: SECTION_COLORS.academy, selected: route.name === 'academy', onPress: () => go({ name: 'academy', view: { at: 'home' }, back: route.name === 'academy' ? route.back : route }) },
    // «صوتيات إسلامية» (Mohamed, 1 Jan: «هسميها صوتيات إسلامية وهخليها في البرامج»).
    { key: 'clips', label: t.clips.title, icon: 'headphones' as const, group: 'programs' as const, color: SECTION_COLORS.clips, badge: newClipCount ? f.num(newClipCount) : undefined, selected: route.name === 'clips', onPress: () => go({ name: 'clips' }) },
    // «مرقوم» beside the academies, dimmed until it opens (Mohamed, 27 Dec).
    { key: 'marqoom', label: t.marqoom.title, icon: 'world' as const, group: 'programs' as const, art: <MarqoomIcon size={38} />, soon: t.marqoom.soon, selected: false, onPress: () => undefined },
    // «طلب نشر كتاب» (Mohamed, 29 Dec): the site's own page, where the owner's number is confirmed and the file is checked.
    { key: 'ask', label: LIBRARY_TEXT[settings.language].ask, icon: 'bookUpload' as const, group: 'programs' as const, color: SECTION_COLORS.library, selected: false, onPress: () => {
      setMoreOpen(false);
      void Linking.openURL(ASK_BOOK_URL).catch(() => undefined);
    } },
    { key: 'calendar', label: t.tabs.calendar, icon: 'calendar' as const, group: 'tools' as const, color: SECTION_COLORS.calendar, selected: route.name === 'calendar', onPress: () => go({ name: 'calendar' }) },
    { key: 'qibla', label: t.tabs.qibla, icon: 'qibla' as const, group: 'tools' as const, color: SECTION_COLORS.qibla, selected: route.name === 'qibla', onPress: () => go({ name: 'qibla' }) },
    { key: 'stats', label: t.tabs.stats, icon: 'stats' as const, group: 'tools' as const, color: SECTION_COLORS.stats, selected: route.name === 'stats', onPress: () => go({ name: 'stats' }) },
    // «مكتبة المواقع الإسلامية» (Mohamed, 22 Dec): the fourth of «الأدوات».
    { key: 'kunuz', label: t.kunuz.title, icon: 'world' as const, group: 'tools' as const, color: SECTION_COLORS.kunuz, selected: route.name === 'kunuz' || route.name === 'kunuzSection', onPress: () => go({ name: 'kunuz' }) },
    // About the app (no developer's name: made for the reward, asking for a dua) and sharing it (Mohamed, 8 Dec).
    { key: 'about', label: t.about.title, icon: 'heart' as const, group: 'app' as const, color: SECTION_COLORS.heart, selected: route.name === 'about', onPress: () => go({ name: 'about' }) },
    {
      key: 'share',
      label: t.about.share,
      icon: 'share' as const,
      group: 'app' as const,
      color: SECTION_COLORS.share,
      selected: false,
      onPress: () => {
        setMoreOpen(false);
        void shareApp(t.about.shareMessage);
      },
    },
    // «جولة في التطبيق» again, whenever he likes (Mohamed, 1 Jan).
    { key: 'tour', label: TOUR_TEXT[settings.language].replay, icon: 'compass' as const, group: 'app' as const, color: SECTION_COLORS.kunuz, selected: false, onPress: () => {
      setMoreOpen(false);
      go({ name: 'home' });
      setTimeout(() => setTour(true), TOUR_AGAIN_MS);
    } },
    // Settings left every header (Mohamed, 3 Dec): it is here, last.
    { key: 'settings', label: t.tabs.settings, icon: 'settings' as const, group: 'app' as const, color: SECTION_COLORS.settings, selected: route.name === 'settings', onPress: () => go({ name: 'settings' }) },
  ];
  const tw = TOUR_TEXT[settings.language];
  // The stops of the walk, each found where it stands when its turn comes. The mail's is passed over where the mail is away.
  const inMore = async (key: string) => {
    if (!moreIsOpen.current) {
      setMoreOpen(true);
      // Its tiles are still coming to their places until then.
      await new Promise((ok) => setTimeout(ok, WAVE_MS + 250));
    }
    return reveal(`more-${key}`, 'more');
  };
  const tourSteps = (): TourStep[] => {
    const tab = (key: 'azkar' | 'quran' | 'misbaha' | 'hisn' | 'more'): TourStep => ({ id: key, title: t.tabs[key], text: tw.stops[key], round: true, find: () => measureSpot(`tab-${key}`) });
    const own = { ...tw.items, ...tw.tiles } as Readonly<Record<string, string | undefined>>;
    const tiles = moreSections(moreItems()).flatMap((x) => x.items).filter((x) => !x.soon && own[x.key]);
    return [
      { id: 'mail', title: LETTERS_TEXT[settings.language].title, text: tw.stops.mail, round: true, find: () => (mailOk ? measureSpot('home-mail') : Promise.resolve(null)) },
      { id: 'discover', title: tw.discover, text: tw.stops.discover, round: true, find: () => reveal('home-discover', 'home') },
      { id: 'cards', title: tw.cards, text: tw.stops.cards, find: () => reveal('home-cards', 'home') },
      { id: 'times', title: t.home.prayerTimes, text: tw.stops.times, find: () => reveal('home-times', 'home') },
      { id: 'teach', title: t.home.teach, text: tw.stops.teach, find: () => reveal('home-teach', 'home') },
      { id: 'nawawi', title: t.nawawi.title, text: tw.stops.nawawi, find: () => reveal('home-nawawi', 'home') },
      tab('azkar'),
      tab('quran'),
      tab('misbaha'),
      tab('hisn'),
      tab('more'),
      // «وكمان تفتح المزيد» (Mohamed, 1 Jan): it opens, and each of its pages in turn.
      ...tiles.map((x, i): TourStep => ({ id: x.key, title: x.label, text: own[x.key]!, seen: i === 0, find: () => inMore(x.key) })),
    ];
  };
  const discoverLooks = (): Record<Discovery, DiscoverLook> => ({
    mail: { title: LETTERS_TEXT[settings.language].title, icon: 'mail', color: '#C8941E' },
    focus: { title: FOCUS_TEXT[settings.language].tab, icon: 'bulb', color: SECTION_COLORS.azkar },
    tasmee: { title: tw.tasmee, icon: 'mic', color: SECTION_COLORS.quran },
    library: { title: LIBRARY_TEXT[settings.language].title, icon: 'books', color: SECTION_COLORS.library },
    talib: { title: t.talib.title, icon: 'book', color: SECTION_COLORS.talib },
    academy: { title: t.academy, icon: 'school', color: SECTION_COLORS.academy },
    clips: { title: t.clips.title, icon: 'headphones', color: SECTION_COLORS.clips },
    riyadh: { title: t.riyadh.title, icon: 'riyadh', color: SECTION_COLORS.riyadh },
    kunuz: { title: t.kunuz.title, icon: 'world', color: SECTION_COLORS.kunuz },
    stats: { title: t.tabs.stats, icon: 'stats', color: SECTION_COLORS.stats },
  });
  // The thing itself opens, and it is ticked from then on.
  const onDiscover = (d: Discovery) => {
    setDiscovering(false);
    updateSettings((x) => (x.discovered.includes(d) ? x : { ...x, discovered: discover(x.discovered, d) }));
    const open: Record<Discovery, () => void> = {
      mail: () => go({ name: 'letters' }),
      focus: () => onTab('azkar'),
      tasmee: () => onTab('quran'),
      library: () => {
        markSeen('library');
        go({ name: 'library' });
      },
      talib: openTalib,
      academy: () => moreItems().find((i) => i.key === 'academy')?.onPress(),
      clips: () => go({ name: 'clips' }),
      riyadh: () => {
        markSeen('riyadh');
        go({ name: 'riyadh' });
      },
      kunuz: () => go({ name: 'kunuz' }),
      stats: () => go({ name: 'stats' }),
    };
    open[d]();
  };
  const title = route.name === 'academy' ? academyTitle(route.view, academyState) : titleOf(route, t, settings);
  const who = route.name === 'academy' && route.view.at === 'home' ? whoIsIn(academyState) : null;
  const ownHeader = hasOwnHeader(route);
  // The mushaf when asked for, and a book of the library always, have the whole screen.
  const noBar = (fullScreen && route.name === 'mushaf') || route.name === 'libraryRead';
  // The header's back arrow: the same parent as the phone's back button (pages with their own header have their own).
  const headerParent = parentOf(route, riyadhBookOf);
  const page = (
    <RouteView
      route={route}
      go={go}
      setRoute={setRoute}
      finishTo={finishTo}
      goBackOne={() => void goBackOne()}
      academyHome={academyHome}
      openAzkar={openAzkar}
      adhanShown={!!adhanFor}
      riyadhMenu={riyadhMenu}
      setRiyadhMenu={setRiyadhMenu}
      talibTrash={talibTrash}
      setTalibTrash={setTalibTrash}
      setFullScreen={setFullScreen}
      onRequestLocation={onRequestLocation}
      onPreviewAdhan={onPreviewAdhan}
      onStopPreview={onStopPreview}
      exactAlarms={exactAlarms}
      heading={heading}
      tilt={tilt}
    />
  );

  return (
    <SparkleProvider>
      <View
        onStartShouldSetResponderCapture={noteTouch}
        style={[
          styles.root,
          // Full-screen mushaf: no tab bar, so the page keeps clear of the phone's navigation bar itself.
          { paddingTop: insets.top, paddingBottom: noBar ? insets.bottom : 0, backgroundColor: tokens.bg, direction: rtl ? 'rtl' : 'ltr' },
        ]}
      >
        <StatusBar style={tokens.mode === 'dark' ? 'light' : 'dark'} />
        {/* The geometric background (design أ), fixed behind every page but the mushaf's paper (Mohamed, 16 Dec). */}
        {route.name !== 'mushaf' && route.name !== 'libraryRead' ? <AppBackground dark={tokens.mode === 'dark'} bg={tokens.bg} tone={settings.backgroundTone} /> : null}
        {decorNow && route.name !== 'mushaf' && !noBar ? (
          <DecorStrip decor={decorNow} dark={tokens.mode === 'dark'} rtl={rtl} busy={party.on} label={DECOR_TEXT[settings.language].lantern} onLantern={decorNow.party === 'off' ? undefined : party.start} />
        ) : null}
        {wordsNow && atHome ? <WordsLine words={wordsNow} /> : null}
        {!ownHeader ? (
          <TopBar
            title={title}
            under={who ? <WhoBadge {...who} /> : undefined}
            tokens={tokens}
            darkA11y={tokens.mode === 'dark' ? t.topBar.light : t.topBar.dark}
            onToggleDark={() => updateSettings((s) => ({ ...s, appearance: s.appearance === 'dark' ? 'light' : 'dark' }))}
            onBack={headerParent ? () => void (takeBackStep() || setNav((n) => backTo(n, headerParent))) : undefined}
            backA11y={t.common.back}
            extra={
              // The programme's own settings beside the dark-mode button, coloured like the azkar
              // settings button so it does not look like the app's gear (Mohamed, 16 Dec).
              route.name === 'talib' && settings.talib.on ? (
                <IconButton testID="talib-settings" icon="sliders" label={t.talib.settings} onPress={() => go({ name: 'talibSetup', back: route })} background={tokens.accent} color={tokens.onAccent} />
              ) : route.name === 'talibPrograms' ? (
                // «المهملات» of «برامجي», beside the dark-mode button, not inside a programme (Mohamed, 21 Dec).
                <IconButton testID="talib-trash" icon="trash" label={t.talib.trash} onPress={() => setTalibTrash(true)} background={tokens.card} color={tokens.mode === 'dark' ? '#F2B8B5' : '#B3261E'} />
              ) : route.name === 'academy' && route.view.at === 'home' && (!academyState.session || academyState.choosing === 'academy') ? (
                // «+»: an academy asks to join (Mohamed, 25 Dec). It turns into its page.
                <View ref={plus} collapsable={false}>
                  <IconButton testID="academy-plus" icon="plus" label={academyText.manage.apply.plus} onPress={() => morphTo(plus, 'apply', tokens.accent, () => go({ name: 'academy', view: { at: 'apply' }, back: route }))} background={tokens.accent} color={tokens.onAccent} size={24} />
                </View>
              ) : route.name === 'academy' && route.view.at === 'home' && academyState.me ? (
                // «الإشعارات» of whoever is in (Mohamed, 27 Dec).
                <AcademyBell onPress={() => go({ name: 'academy', view: { at: 'alerts' }, back: route })} />
              ) : route.name === 'home' ? (
                // The day's warnings, beside the dark-mode button (Mohamed, 18 Dec, design ب).
                <View style={styles.homeExtra} onLayout={mailMoved}>
                  {mailOk ? (
                    <LettersGuard onBroken={mailBroke}>
                      <HomeMail at={mailAt} onOpen={() => go({ name: 'letters' })} />
                    </LettersGuard>
                  ) : null}
                  <HomeBell onOpenAzkar={(kind) => openAzkar(kind)} onOpenTalib={openTalib} />
                </View>
              ) : route.name === 'misbaha' ? (
                // The misbaha's own settings beside dark mode, like Hisn al-Muslim (Mohamed, 16 Dec).
                <IconButton testID="misbaha-settings" icon="sliders" label={t.misbaha.options} onPress={() => setMisbahaOptions(true)} background={tokens.accent} color={tokens.onAccent} />
              ) : route.name === 'library' ? (
                // «طلب نشر كتاب» (Mohamed, 29 Dec): its page on the site.
                <IconButton testID="library-ask" icon="bookUpload" label={LIBRARY_TEXT[settings.language].ask} onPress={() => void Linking.openURL(ASK_BOOK_URL).catch(() => undefined)} background={tokens.accent} color={tokens.onAccent} size={24} />
              ) : undefined
            }
            // «برامجي» keeps its bin beside dark mode; a longer translated title («Mes programmes») on a
            // narrow phone or with large text lets the header's own rule put the bin on the row under it.
            extraFits={route.name === 'talib' || (route.name === 'talibPrograms' && rtl) || route.name === 'library' || route.name === 'misbaha' || route.name === 'home' || route.name === 'academy'}
            menu={
              route.name === 'riyadhBook' || route.name === 'riyadhChapter'
                ? { onPress: () => setRiyadhMenu(true), a11y: t.riyadh.menuA11y, testID: 'riyadh-menu', color: SECTION_COLORS.riyadh }
                : undefined
            }
            rtl={rtl}
          />
        ) : null}
        {route.name === 'home' && mailOk ? (
          <LettersGuard onBroken={mailBroke}>
            <MailPointer at={mailAt} onOpen={() => go({ name: 'letters' })} />
          </LettersGuard>
        ) : null}
        <View style={styles.body}>
          {/* Each page fades into place, sliding a little when opened or left for (Mohamed, 14 and 20 Dec). */}
          {/* Home, the misbaha, Hisn and the Quran index stay built, so their tabs open at once (23 Dec). */}
          <KeptTabs
            route={route}
            move={shown.current.move}
            rtl={rtl}
            go={go}
            openAzkar={openAzkar}
            openTalib={openTalib}
            openQuick={openQuick}
            bring={bring}
            markSeen={markSeen}
            showUpdate={showUpdate}
            storeBuild={storeBuild}
            exactAlarms={exactAlarms}
            misbahaOptions={misbahaOptions}
            setMisbahaOptions={setMisbahaOptions}
          />
          {isKept(route.name) ? (
            page
          ) : (
            <ScreenFade key={route.name === 'academy' ? `academy-${route.view.at}` : route.name} testID="screen-fade" move={shown.current.move} rtl={rtl}>
              {page}
            </ScreenFade>
          )}
          {/* The header does not cut the page: what scrolls up fades into it (Mohamed, 16 Dec). */}
          {!ownHeader ? <HeaderFade color={tokens.bg} /> : null}
          {moreOpen ? <MoreSheet items={moreItems()} labels={t.more} onClose={closeMore} tokens={tokens} rtl={rtl} /> : null}
        </View>
        {noBar ? null : <TabBar items={tabs} active={activeTab} onChange={onTab} tokens={tokens} rtl={rtl} bottomInset={insets.bottom} onPlace={onPlace} />}
        {beadsAt && !noBar ? <BeadsFan open={fan} place={beadsAt} pins={settings.beadsPins} onPick={onFan} onClose={closeFan} /> : null}
        <BeadsSheet
          visible={beadsList}
          onClose={() => setBeadsList(false)}
          onPick={(d) => {
            setBeadsList(false);
            count(d);
          }}
        />
        <MorphLayer />
        {tour && atHome && !adhanFor && !covered ? <Tour steps={tourSteps()} onDone={endTour} /> : null}
        <DiscoverSheet visible={discovering} found={settings.discovered} looks={discoverLooks()} onPick={onDiscover} onClose={() => setDiscovering(false)} />
        {settings.onboarded ? null : <Onboarding onRequestLocation={onRequestLocation} onAskNotifications={onAskNotifications} />}
        <ReviewPrompt
          visible={review.visible}
          went={review.went}
          onRate={() => {
            review.answer('rate');
            void rateInStore();
          }}
          onRated={() => review.answer('rated')}
          onWrite={() => {
            review.answer('later');
            void Linking.openURL(CONTACT_URL).catch(() => undefined);
          }}
          onLater={() => review.answer('later')}
        />
        {win && atHome && !adhanFor && !moreOpen && settings.onboarded ? (
          <WinnerCup
            key={win.id}
            win={win}
            onSee={() => {
              void academyCups.seen(win.id);
              void openAcademy(win);
            }}
            onClose={() => void academyCups.seen(win.id)}
          />
        ) : null}
        {decorNow && party.on && !adhanFor ? <Celebration decor={decorNow} label={DECOR_TEXT[settings.language].close} onDone={party.end} /> : null}
        <AdhanScreen
          prayer={adhanFor}
          onClose={closeAdhan}
          onOpenHadith={(id) => {
            closeAdhan();
            setRoute({ name: 'hadithRead', id, list: [id], back: route });
          }}
        />
      </View>
    </SparkleProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  homeExtra: { flexDirection: 'row', gap: 8 },
  body: { flex: 1 },
});
