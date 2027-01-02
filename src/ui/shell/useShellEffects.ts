/**
 * AppShell's side effects, one hook each: the store's build, the recordings purge, the tapping
 * azkar reminder, the adhan screen, notification targets, the app's links, the crash report and
 * the phone's back button. AppShell keeps the state; these only listen and call back.
 */
import { IPHONE } from '../../phone';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Linking, Share } from 'react-native';
import { prayerVibration } from '../../../modules/prayer-vibration';
import { nudgeSession } from '../../domain/notificationPlan';
import type { PrayerId, SessionKind, Settings } from '../../domain/types';
import type { Strings } from '../../i18n/strings';
import { continueAdhan, playingAdhan } from '../../services/adhanPlayback';
import { availableBuild } from '../../services/appUpdate';
import type { AdhanArrivalSource, AzkarOpenSource } from '../../services/notifications';
import { purgeRecordings } from '../../services/tasmeeRecordings';
import { alertTarget, isTalibTarget, openForTarget, parseDeepLink, type Route } from '../routes';
import { touched } from '../heavy';
import { useOnForeground } from '../useOnForeground';

/** «تحديث متاح»: what Play offers this phone, asked at launch and whenever the app comes back. */
export function useStoreBuild(): number {
  const [build, setBuild] = useState(0);
  const alive = useRef(true);
  const ask = () => {
    availableBuild()
      .then((n) => alive.current && setBuild(n))
      .catch(() => undefined);
  };
  useEffect(() => {
    alive.current = true;
    ask();
    return () => {
      alive.current = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useOnForeground(ask);
  return build;
}

/**
 * «تسجيلات التسميع»: recordings past their days, and files no record keeps, go when the app starts
 * (as well as when the tasmee sheet opens), so the promise «يُحذف بعد المدة» holds even for a reader
 * who stopped reciting (Islamic review, 18 Dec). Once a launch.
 */
export function usePurgeRecordingsOnce(tasmee: Settings['quran']['tasmee']): void {
  const purged = useRef(false);
  useEffect(() => {
    if (purged.current) return;
    purged.current = true;
    purgeRecordings(tasmee.history, tasmee.keepDays, Date.now());
  }, [tasmee]);
}

/**
 * While the azkar reminder taps (AzkarNudge), the app opens on that session's azkar by any way in:
 * the launcher, the recent apps, a widget, a notification (Mohamed, 20 Dec). Opening the azkar
 * silences the taps (openedAzkar), and from then on everything opens as before. Returns `toNudge`,
 * which routes to the tapping session's azkar and is false when no reminder is tapping.
 */
export function useAzkarNudge(opts: { settings: Settings; now: Date; route: Route; setRoute: (r: Route) => void; closeMore: () => void }): () => boolean {
  const latest = useRef(opts);
  latest.current = opts;
  const toNudge = useCallback((): boolean => {
    const { settings, now, route, setRoute, closeMore } = latest.current;
    const until = prayerVibration.activeNudge();
    const kind: SessionKind | null = until > 0 ? nudgeSession(until, now, settings) : null;
    if (!kind) return false;
    if (route.name !== 'azkar' || route.kind !== kind) {
      closeMore();
      setRoute({ name: 'azkar', kind, essential: false });
    }
    return true;
  }, []);
  useEffect(() => {
    toNudge();
  }, [toNudge]);
  useOnForeground(toNudge);
  return toNudge;
}

/**
 * The adhan screen: from a tapped adhan notification, a link, as the adhan arrives with the app
 * open («إظهار شاشة الأذان»), or when the app comes up while the app itself plays an adhan (once per
 * adhan: closing it leaves that adhan alone).
 */
export function useAdhanScreen(settings: Settings, arrivals?: AdhanArrivalSource): { adhanFor: PrayerId | null; showAdhan: (p: PrayerId) => void; closeAdhan: () => void } {
  const [adhanFor, setAdhanFor] = useState<PrayerId | null>(null);
  const closedAdhan = useRef<string | null>(null);
  const now = useRef(settings);
  now.current = settings;
  const closeAdhan = useCallback(() => setAdhanFor(null), []);
  const showAdhan = useCallback((prayer: PrayerId) => {
    if (IPHONE) continueAdhan(prayer, now.current);
    setAdhanFor(prayer);
  }, []);
  const check = () => {
    const playing = playingAdhan();
    if (playing && closedAdhan.current !== playing.id) {
      closedAdhan.current = playing.id;
      setAdhanFor(playing.prayer);
    }
  };
  useEffect(check, []); // eslint-disable-line react-hooks/exhaustive-deps
  useOnForeground(check);
  // With the app open an iPhone always shows it: the adhan is the app's to sound then, and here is where it is stopped.
  useEffect(() => arrivals?.subscribe((prayer) => (IPHONE || now.current.adhanScreen) && showAdhan(prayer)), [arrivals, showAdhan]);
  return { adhanFor, showAdhan, closeAdhan };
}

/** A tapped notification: the adhan screen comes first; any other gives way to the tapping azkar. */
export function useNotificationTargets(opens: AzkarOpenSource | undefined, toNudge: () => boolean, setRoute: (r: Route) => void, showAdhan: (p: PrayerId) => void, openTalib: (target: string) => void, openAcademy: (target: string) => void): void {
  const talib = useRef(openTalib);
  talib.current = openTalib;
  const school = useRef(openAcademy);
  school.current = openAcademy;
  useEffect(
    () =>
      opens?.subscribe((target) => {
        if (isTalibTarget(target)) {
          if (!toNudge()) talib.current(target);
          return;
        }
        if (alertTarget(target)) return school.current(target);
        const open = openForTarget(target);
        if ('adhan' in open) showAdhan(open.adhan);
        else if (!toNudge()) setRoute(open.route);
      }),
    [opens, toNudge], // eslint-disable-line react-hooks/exhaustive-deps
  );
}

/**
 * The wird widget opens muslimshield://wird (cold start included), and gives way to the tapping
 * azkar; the alarm at the adhan opens muslimshield://adhan/<prayer> («إظهار شاشة الأذان»); an academy's
 * invitation opens muslimshield://circle/<code>; the phone's own player opens muslimshield://clips.
 */
export function useAppLinks(toNudge: () => boolean, setRoute: (r: Route) => void, showAdhan: (p: PrayerId) => void, openCircle: (code: string) => void, openTalib: (target: string) => void): void {
  const talib = useRef(openTalib);
  talib.current = openTalib;
  useEffect(() => {
    const open = (url: string | null | undefined) => {
      const link = parseDeepLink(url);
      if (link.wird && !toNudge()) setRoute({ name: 'wird' });
      if (link.azkar && !toNudge()) setRoute({ name: 'azkar', kind: link.azkar, essential: false });
      if (link.adhan) showAdhan(link.adhan);
      if (link.circle) openCircle(link.circle);
      if (link.cup) setRoute({ name: 'home' });
      if (link.clips) setRoute({ name: 'clips', show: Date.now() });
      if (link.talib && !toNudge()) talib.current(link.talib);
    };
    Linking.getInitialURL().then(open).catch(() => undefined);
    const sub = Linking.addEventListener('url', (e) => open(e.url));
    return () => sub.remove();
  }, [toNudge]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** The app closed by itself last time: offer to send why (once). */
export function useCrashReportPrompt(t: Strings): void {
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
}

/**
 * The phone's back button. Registered once, so sheets and the adhan screen, which add their own
 * listener later, still close first; always calls the latest `onBack`.
 */
export function useHardwareBack(onBack: () => boolean): void {
  const latest = useRef(onBack);
  latest.current = onBack;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      touched();
      return latest.current();
    });
    return () => sub.remove();
  }, []);
}
