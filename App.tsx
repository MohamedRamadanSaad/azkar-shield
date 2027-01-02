import { Amiri_400Regular, Amiri_700Bold, useFonts as useAmiriFonts } from '@expo-google-fonts/amiri';
import { NotoNastaliqUrdu_400Regular } from '@expo-google-fonts/noto-nastaliq-urdu/400Regular';
import {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  IBMPlexSansArabic_700Bold,
  useFonts as usePlexFonts,
} from '@expo-google-fonts/ibm-plex-sans-arabic';
import { useEffect, useMemo, useState } from 'react';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { AppState as RNAppState, Linking, View } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import type { Settings } from './src/domain/types';
import { playPreview, stopPreview } from './src/services/adhanPreview';
import { deviceHeading } from './src/services/heading';
import { refreshHijri } from './src/services/hijriSync';
import { deviceTilt } from './src/services/tilt';
import { getDeviceLocation } from './src/services/location';
import {
  askExactAlarms,
  configureNotificationHandler,
  ensureChannels,
  ensurePermission,
  exactAlarmsAllowed,
  adhanArrivals,
  notificationOpens,
  reschedule,
} from './src/services/notifications';
import { keepReplanning } from './src/services/iphoneAlerts';
import { IPHONE } from './src/phone';
import { sqliteStatsStore } from './src/services/statsDb';
import { prayerVibration } from './modules/prayer-vibration';
import { updateWidgets } from './src/services/widgetSync';
import { sqliteQuran } from './src/services/quranDb';
import { AppProvider, type AppServices } from './src/state/AppState';
import { AppShell } from './src/ui/AppShell';
import { IntroSplash, SPLASH_NAVY } from './src/ui/components/IntroSplash';
import { ForceUpdate } from './src/ui/components/ForceUpdate';
import { mustUpdate, type UpdateConfig } from './src/domain/appUpdate';
import { fetchUpdateConfig, installedBuild, openUpdate } from './src/services/appUpdate';

configureNotificationHandler();

// The system splash stays up until the opening screen is drawn over the app, in the same navy.
SplashScreen.preventAutoHideAsync().catch(() => undefined);
/** Opened from a notification or a widget link: the opening screen steps aside at once. */
const OPENED_FROM_SOMETHING: Promise<boolean> = Promise.all([
  Notifications.getLastNotificationResponseAsync().catch(() => null),
  Linking.getInitialURL().catch(() => null),
]).then(([response, url]) => !!response || !!url);

const EXACT_ALARMS = { check: () => exactAlarmsAllowed(), request: () => askExactAlarms() };
const AZKAR_OPENS = notificationOpens();
const ADHAN_ARRIVALS = adhanArrivals();

export default function App() {
  const [plexLoaded] = usePlexFonts({
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    IBMPlexSansArabic_700Bold,
  });
  const [amiriLoaded] = useAmiriFonts({ Amiri_400Regular, Amiri_700Bold });
  // The King Fahd Complex's Hafs font for the mushaf pages (bundled unchanged, as its licence asks).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const [mushafLoaded] = useAmiriFonts({ KFGQPCHafs: require('./assets/fonts/KFGQPC-Hafs-V30.ttf') });
  // Urdu reading texts. Not waited for: the other languages never use it.
  useAmiriFonts({ NotoNastaliqUrdu_400Regular });
  const [intro, setIntro] = useState(true);

  useEffect(() => {
    ensureChannels().catch(() => undefined);
  }, []);

  // Moon-sighting adjustments for the Hijri calendar: now, and whenever the app comes back.
  const [, setHijriVersion] = useState(0);
  useEffect(() => {
    const check = () =>
      refreshHijri(new Date())
        .then((changed) => changed && setHijriVersion((v) => v + 1))
        .catch(() => undefined);
    check();
    const sub = RNAppState.addEventListener('change', (state) => state === 'active' && check());
    return () => sub.remove();
  }, []);

  // The forced update: checked at launch and whenever the app comes back (domain/appUpdate).
  const [forced, setForced] = useState<UpdateConfig | null>(null);
  useEffect(() => {
    const build = installedBuild();
    if (build === null) return;
    let alive = true;
    const check = () =>
      fetchUpdateConfig().then((config) => {
        if (alive && config) setForced(mustUpdate(build, config) ? config : null);
      });
    check();
    const sub = RNAppState.addEventListener('change', (state) => state === 'active' && check());
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const services = useMemo<Partial<AppServices>>(
    () => ({
      reschedule: async (settings: Settings, now: Date) => {
        // The first-launch tour asks for notifications on its adhan card; the system prompt waits for it.
        if (!settings.onboarded) return;
        if (await ensurePermission()) {
          await reschedule(settings, now);
          if (IPHONE) await keepReplanning();
        }
      },
      dismissNudges: (until: number) => prayerVibration.dismissNudges(until),
      updateWidgets,
      stats: sqliteStatsStore(),
      quran: sqliteQuran,
    }),
    [],
  );

  if (!plexLoaded || !amiriLoaded || !mushafLoaded) {
    // Under the system splash, in its colour.
    return <View style={{ flex: 1, backgroundColor: SPLASH_NAVY }} />;
  }

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <AppProvider services={services}>
        <AppShell
          onRequestLocation={getDeviceLocation}
          onAskNotifications={() => ensurePermission()}
          exactAlarms={EXACT_ALARMS}
          onPreviewAdhan={(id, name, onEnd) => { playPreview(id, name, onEnd).catch(() => undefined); }}
          onStopPreview={stopPreview}
          heading={deviceHeading}
          tilt={deviceTilt}
          azkarOpens={AZKAR_OPENS}
          adhanArrivals={ADHAN_ARRIVALS}
          covered={intro || !!forced}
        />
        {intro ? (
          <IntroSplash
            skip={OPENED_FROM_SOMETHING}
            onShown={() => {
              SplashScreen.hide();
            }}
            onDone={() => setIntro(false)}
          />
        ) : null}
        {forced && !intro ? <ForceUpdate messages={forced.message} onUpdate={() => { openUpdate().catch(() => undefined); }} /> : null}
      </AppProvider>
    </SafeAreaProvider>
  );
}
