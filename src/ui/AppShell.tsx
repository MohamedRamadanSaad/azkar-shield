/**
 * Screen switching, the header controls and the bottom navigation. Kept
 * separate from App.tsx so it is testable. The root view sets the layout
 * direction from the language (Arabic right-to-left, English left-to-right).
 */
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { DeviceLocation, MuezzinId, SessionKind } from '../domain/types';
import type { HeadingSource } from '../services/heading';
import type { AzkarOpenSource } from '../services/notifications';
import type { TiltSource } from '../services/tilt';
import { useApp } from '../state/AppState';
import { SparkleProvider } from './components/Sparkle';
import { languageName } from '../i18n/languages';
import { LanguageSheet } from './components/LanguageSheet';
import { TabBar, type TabItem } from './components/TabBar';
import { TopBar } from './components/TopBar';
import { AzkarScreen } from './screens/AzkarScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { HomeScreen } from './screens/HomeScreen';
import { QiblaScreen } from './screens/QiblaScreen';
import { SettingsScreen, type ExactAlarmControl } from './screens/SettingsScreen';
import { MisbahaScreen } from './screens/MisbahaScreen';
import { StatsScreen } from './screens/StatsScreen';
import { useUi } from './useUi';

export type TabKey = 'home' | 'azkar' | 'misbaha' | 'stats' | 'qibla' | 'calendar';
export type Route = { name: 'home' } | { name: 'azkar'; kind: SessionKind; essential?: boolean } | { name: 'misbaha' } | { name: 'stats' } | { name: 'qibla' } | { name: 'calendar' } | { name: 'settings'; back?: Route };

interface Props {
  onRequestLocation: () => Promise<DeviceLocation | null>;
  onPreviewAdhan: (id: MuezzinId) => void;
  onStopPreview: () => void;
  exactAlarms?: ExactAlarmControl;
  heading?: HeadingSource;
  tilt?: TiltSource;
  /** Tapped azkar reminders open the matching session. */
  azkarOpens?: AzkarOpenSource;
}

export function AppShell({ onRequestLocation, onPreviewAdhan, onStopPreview, exactAlarms, heading, tilt, azkarOpens }: Props) {
  const { snapshot, settings, updateSettings } = useApp();
  const { t, rtl, tokens } = useUi();
  const [route, setRoute] = useState<Route>({ name: 'home' });
  const [langSheet, setLangSheet] = useState(false);
  const insets = useSafeAreaInsets();
  const openAzkar = (kind: SessionKind, essential = false) => setRoute({ name: 'azkar', kind, essential });
  useEffect(() => azkarOpens?.subscribe((kind) => setRoute({ name: 'azkar', kind, essential: false })), [azkarOpens]);
  // Android back from settings opened elsewhere returns there.
  useEffect(() => {
    if (route.name !== 'settings' || !route.back) return undefined;
    const back = route.back;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setRoute(back);
      return true;
    });
    return () => sub.remove();
  }, [route]);

  const tabs: TabItem<TabKey>[] = [
    { key: 'home', label: t.tabs.home, icon: 'home' },
    { key: 'azkar', label: t.tabs.azkar, icon: 'azkar' },
    { key: 'misbaha', label: t.tabs.misbaha, icon: 'misbaha' },
    { key: 'qibla', label: t.tabs.qibla, icon: 'qibla' },
    { key: 'calendar', label: t.tabs.calendar, icon: 'calendar' },
    // Stats sit last, after the calendar (Mohamed, 28 Nov).
    { key: 'stats', label: t.tabs.stats, icon: 'stats' },
  ];
  const activeTab: TabKey = route.name === 'settings' ? 'home' : route.name;
  const onTab = (key: TabKey) => (key === 'azkar' ? openAzkar(snapshot.session.kind) : setRoute({ name: key } as Route));
  const title =
    route.name === 'settings' ? t.settings.title : route.name === 'home' ? t.appName : route.name === 'azkar' ? t.tabs.azkar : t.tabs[route.name];

  return (
    <SparkleProvider>
      <View style={[styles.root, { paddingTop: insets.top, backgroundColor: tokens.bg, direction: rtl ? 'rtl' : 'ltr' }]}>
        <StatusBar style={tokens.mode === 'dark' ? 'light' : 'dark'} />
        {route.name !== 'azkar' ? (
          <TopBar
            title={title}
            tokens={tokens}
            languageLabel={languageName(settings.language)}
            languageA11y={t.topBar.languageLabel}
            darkA11y={tokens.mode === 'dark' ? t.topBar.light : t.topBar.dark}
            onToggleLanguage={() => setLangSheet(true)}
            onToggleDark={() => updateSettings((s) => ({ ...s, appearance: s.appearance === 'dark' ? 'light' : 'dark' }))}
            onOpenSettings={route.name === 'settings' ? undefined : () => setRoute({ name: 'settings' })}
            settingsA11y={t.topBar.settings}
            onBack={route.name === 'settings' && route.back ? () => setRoute(route.back!) : undefined}
            backA11y={t.common.back}
            rtl={rtl}
          />
        ) : null}
        <View style={styles.body}>
          {route.name === 'home' && <HomeScreen onOpenAzkar={openAzkar} exactAlarms={exactAlarms} />}
          {route.name === 'azkar' && (
            <AzkarScreen
              key={`${route.kind}-${route.essential ? 'e' : 'a'}`}
              initialKind={route.kind}
              initialEssential={route.essential}
              onBack={() => setRoute({ name: 'home' })}
              onOpenSettings={(kind) => setRoute({ name: 'settings', back: { name: 'azkar', kind, essential: route.essential } })}
            />
          )}
          {route.name === 'misbaha' && <MisbahaScreen />}
          {route.name === 'stats' && <StatsScreen />}
          {route.name === 'qibla' && <QiblaScreen heading={heading} tilt={tilt} onRequestLocation={onRequestLocation} />}
          {route.name === 'calendar' && <CalendarScreen />}
          {route.name === 'settings' && (
            <SettingsScreen onRequestLocation={onRequestLocation} onPreviewAdhan={onPreviewAdhan} onStopPreview={onStopPreview} exactAlarms={exactAlarms} />
          )}
        </View>
        <LanguageSheet
          visible={langSheet}
          value={settings.language}
          title={t.settings.language}
          onPick={(language) => updateSettings((s) => ({ ...s, language }))}
          onClose={() => setLangSheet(false)}
          tokens={tokens}
          rtl={rtl}
        />
        <TabBar items={tabs} active={activeTab} onChange={onTab} tokens={tokens} rtl={rtl} bottomInset={insets.bottom} />
      </View>
    </SparkleProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { flex: 1 },
});
