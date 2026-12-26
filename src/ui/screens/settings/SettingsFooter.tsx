/** Settings, the end: the adhan check, test tools, the note, the links and the version. */
import { Linking, Pressable, Text, View } from 'react-native';
import { AdhanCheckCard, type AdhanCheckDeps } from '../../components/AdhanCheckCard';
import { TestToolsCard, type TestToolsDeps } from '../../components/TestToolsCard';
import { useTestBuild } from '../../useTestBuild';
import { installedBuild } from '../../../services/appUpdate';
import VERSION from '../../../../version.json';
import { PRIVACY_POLICY_URL, WEBSITE_URL } from '../../links';
import { styles, useSettingsLook } from './look';
import { isRtl } from '../../../domain/types';

export function SettingsFooter({ adhanCheck, testTools }: { adhanCheck?: AdhanCheckDeps; testTools?: TestToolsDeps }) {
  const { settings, updateSettings, t, f, lang, c } = useSettingsLook();
  const testBuild = useTestBuild();
  return (
    <>
      {/* At the end, small and folded (Mohamed, 16 Dec): the details open on a tap. */}
      <AdhanCheckCard settings={settings} reschedule={() => updateSettings((s) => ({ ...s }))} deps={adhanCheck} />
      {testBuild || testTools ? <TestToolsCard deps={testTools} /> : null}
      <Text style={[styles.hint, { color: c.muted }]}>{t.settings.note}</Text>
      <View style={styles.links}>
        <Pressable testID="official-website" accessibilityRole="link" onPress={() => Linking.openURL(WEBSITE_URL).catch(() => undefined)} style={styles.privacyLink}>
          <Text style={[styles.privacyText, { color: c.accent }]}>{t.settings.website}</Text>
        </Pressable>
        {/* No dot between the links in Arabic: «·» reads like the digit zero there. */}
        {isRtl(lang) ? null : <Text style={[styles.linkDot, { color: c.muted }]}>·</Text>}
        <Pressable testID="privacy-policy" accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_POLICY_URL).catch(() => undefined)} style={styles.privacyLink}>
          <Text style={[styles.privacyText, { color: c.accent }]}>{t.settings.privacy}</Text>
        </Pressable>
      </View>
      {/* Which build this is (Mohamed, 16 Dec: the store shows only «1.2.7» for every test build). */}
      <Text testID="app-version" style={[styles.version, { color: c.muted }]}>
        {t.settings.version(VERSION.name.split('.').map((n) => f.num(Number(n))).join(lang === 'ar' ? '٫' : '.'), installedBuild() === null ? null : f.num(installedBuild()!))}
      </Text>
    </>
  );
}
