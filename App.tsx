import { Amiri_400Regular, Amiri_700Bold, useFonts as useAmiriFonts } from '@expo-google-fonts/amiri';
import {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  IBMPlexSansArabic_700Bold,
  useFonts as usePlexFonts,
} from '@expo-google-fonts/ibm-plex-sans-arabic';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import type { Settings } from './src/domain/types';
import { playPreview, stopPreview } from './src/services/adhanPreview';
import { getDeviceLocation } from './src/services/location';
import {
  askExactAlarms,
  configureNotificationHandler,
  ensureChannels,
  ensurePermission,
  exactAlarmsAllowed,
  reschedule,
} from './src/services/notifications';
import { updateWidgets } from './src/services/widgetSync';
import { AppProvider, type AppServices } from './src/state/AppState';
import { AppShell } from './src/ui/AppShell';

configureNotificationHandler();

const EXACT_ALARMS = { check: () => exactAlarmsAllowed(), request: () => askExactAlarms() };

export default function App() {
  const [plexLoaded] = usePlexFonts({
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    IBMPlexSansArabic_700Bold,
  });
  const [amiriLoaded] = useAmiriFonts({ Amiri_400Regular, Amiri_700Bold });

  useEffect(() => {
    ensureChannels().catch(() => undefined);
  }, []);

  const services = useMemo<Partial<AppServices>>(
    () => ({
      reschedule: async (settings: Settings, now: Date) => {
        if (await ensurePermission()) await reschedule(settings, now);
      },
      updateWidgets,
    }),
    [],
  );

  if (!plexLoaded || !amiriLoaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <AppProvider services={services}>
        <StatusBar style="dark" />
        <AppShell
          onRequestLocation={getDeviceLocation}
          exactAlarms={EXACT_ALARMS}
          onPreviewAdhan={(id) => { playPreview(id).catch(() => undefined); }}
          onStopPreview={stopPreview}
        />
      </AppProvider>
    </SafeAreaProvider>
  );
}
