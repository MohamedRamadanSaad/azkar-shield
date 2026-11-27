/**
 * Settings card that moves the user's data between the earlier test install
 * and the published app. The new app asks the old one for its data; the
 * legacy build sends its data to the new app.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LEGACY_TRANSFER } from '../../config';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useDataTransfer } from '../useDataTransfer';
import { useUi } from '../useUi';
import { SectionTitle, SettingsCard } from './SettingsKit';

export function TransferCard({ legacy = LEGACY_TRANSFER }: { legacy?: boolean }) {
  const { t, tokens: c } = useUi();
  const tr = t.transfer;
  const { sendToNewApp, requestFromOldApp } = useDataTransfer();
  const [missing, setMissing] = useState(false);

  const run = async () => {
    setMissing(false);
    const ok = legacy ? await sendToNewApp() : await requestFromOldApp();
    if (!ok) setMissing(true);
  };

  return (
    <>
      <SectionTitle tokens={c}>{tr.section}</SectionTitle>
      <SettingsCard tokens={c} testID="transfer-card">
        <View style={styles.body}>
          <Text style={[styles.hint, { color: c.muted }]}>{legacy ? tr.toNewHint : tr.fromOldHint}</Text>
          <Pressable
            testID="transfer-button"
            accessibilityRole="button"
            onPress={() => void run()}
            style={({ pressed }) => [styles.btn, { backgroundColor: c.accent, opacity: pressed ? 0.85 : 1 }]}
          >
            <Text style={[styles.btnText, { color: c.onAccent }]}>{legacy ? tr.toNew : tr.fromOld}</Text>
          </Pressable>
          {missing ? (
            <Text testID="transfer-missing" style={styles.error}>
              {legacy ? tr.newMissing : tr.oldMissing}
            </Text>
          ) : null}
        </View>
      </SettingsCard>
    </>
  );
}

const styles = StyleSheet.create({
  body: { paddingVertical: 12, gap: 10 },
  hint: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
  btn: { minHeight: MIN_TOUCH, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnText: { fontFamily: FONTS.semibold, fontSize: 15 },
  error: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 19, color: '#B3261E' },
});
