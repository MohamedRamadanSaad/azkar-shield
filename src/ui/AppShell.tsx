/** Screen switching and the bottom navigation. Kept separate from App.tsx so it is testable. */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { DeviceLocation, MuezzinId, SessionKind } from '../domain/types';
import { useApp } from '../state/AppState';
import { AzkarScreen } from './screens/AzkarScreen';
import { HomeScreen } from './screens/HomeScreen';
import { SettingsScreen, type ExactAlarmControl } from './screens/SettingsScreen';
import { FONTS, PALETTES } from './theme';

export type Route = { name: 'home' } | { name: 'azkar'; kind: SessionKind; essential?: boolean } | { name: 'settings' };

interface Props {
  onRequestLocation: () => Promise<DeviceLocation | null>;
  onPreviewAdhan: (id: MuezzinId) => void;
  onStopPreview: () => void;
  exactAlarms?: ExactAlarmControl;
}

export function AppShell({ onRequestLocation, onPreviewAdhan, onStopPreview, exactAlarms }: Props) {
  const { snapshot } = useApp();
  const [route, setRoute] = useState<Route>({ name: 'home' });
  const insets = useSafeAreaInsets();
  const openAzkar = (kind: SessionKind, essential = false) => setRoute({ name: 'azkar', kind, essential });

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.body}>
        {route.name === 'home' && <HomeScreen onOpenAzkar={openAzkar} />}
        {route.name === 'azkar' && <AzkarScreen key={`${route.kind}-${route.essential ? 'e' : 'a'}`} initialKind={route.kind} initialEssential={route.essential} onBack={() => setRoute({ name: 'home' })} />}
        {route.name === 'settings' && <SettingsScreen onRequestLocation={onRequestLocation} onPreviewAdhan={onPreviewAdhan} onStopPreview={onStopPreview} exactAlarms={exactAlarms} />}
      </View>
      <View style={[styles.nav, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
        <Tab label="الرئيسية" active={route.name === 'home'} onPress={() => setRoute({ name: 'home' })} testID="tab-home" />
        <Tab label="الأذكار" active={route.name === 'azkar'} onPress={() => openAzkar(snapshot.session.kind)} testID="tab-azkar" />
        <Tab label="التنبيهات" active={route.name === 'settings'} onPress={() => setRoute({ name: 'settings' })} testID="tab-settings" />
      </View>
    </View>
  );
}

function Tab({ label, active, onPress, testID }: { label: string; active: boolean; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={onPress} style={styles.tab}>
      <Text style={[styles.tabText, active && styles.tabActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PALETTES.m.bg },
  body: { flex: 1 },
  nav: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E3E9E6', paddingTop: 6 },
  tab: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: FONTS.medium, fontSize: 13, color: PALETTES.m.muted },
  tabActive: { color: PALETTES.m.accent, fontFamily: FONTS.bold },
});
