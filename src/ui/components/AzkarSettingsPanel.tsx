/**
 * The azkar part of the settings screen (its pieces are in AzkarOptions, shared with the
 * azkar page's own settings): per session, on/off, "after" the start (Fajr/Asr) or
 * "before" the end (sunrise/Maghrib), and the minutes; then the widget alert
 * and the button that opens each zikr's count; last, the vibrating reminder
 * that keeps tapping until the azkar are opened.
 */
import { isDefaultHidden } from '../../domain/azkarCounts';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { KAHF_AFTER_ASR, KAHF_MINUTES } from '../../domain/settings';
import { useApp } from '../../state/AppState';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { AzkarNudgeCard, AzkarReminderCards, AzkarVibrationRows } from './AzkarOptions';
import { CountsEditor } from './CountsEditor';
import { SectionTitle, SettingRow, SettingsCard, SwitchRow } from './SettingsKit';

export function AzkarSettingsPanel({ withKahf = false }: { withKahf?: boolean }) {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c } = useUi();
  const [editing, setEditing] = useState(false);
  const changed = Object.keys(settings.counts).length;

  return (
    <View style={styles.wrap}>
      <SectionTitle tokens={c}>{t.settings.reminders}</SectionTitle>
      <AzkarReminderCards />
      <SettingsCard tokens={c}>
        <SwitchRow
          tokens={c}
          title={t.settings.azkarAlert}
          hint={t.settings.azkarAlertHint}
          value={settings.azkarAlertInWidget}
          onChange={(v) => updateSettings((s) => ({ ...s, azkarAlertInWidget: v }))}
          testID="azkar-alert"
        />
        <AzkarVibrationRows />
      </SettingsCard>
      <AzkarNudgeCard />
      {withKahf ? (
        // Friday: Surat al-Kahf (Mohamed, 12 Dec), on by default at 9 in the morning.
        <SettingsCard tokens={c}>
          <SwitchRow
            tokens={c}
            title={t.settings.kahf}
            hint={t.settings.kahfHint}
            value={settings.kahf.on}
            onChange={(on) => updateSettings((s) => ({ ...s, kahf: { ...s.kahf, on } }))}
            testID="kahf-on"
            last={!settings.kahf.on}
          />
          {settings.kahf.on ? (
            <View style={styles.kahfTimes}>
              {/* Chips that wrap: «بعد العصر» does not fit four across on small phones with large text. */}
              <View testID="kahf-time" accessibilityRole="radiogroup" accessibilityLabel={t.settings.kahf} style={styles.chips}>
                {KAHF_MINUTES.map((m) => {
                  const on = settings.kahf.minute === m;
                  const label = m === KAHF_AFTER_ASR ? t.settings.kahfAfterAsr : f.clock(new Date(2026, 0, 2, Math.floor(m / 60), m % 60)).replace(/:(00|٠٠)/, '');
                  return (
                    <Pressable
                      key={m}
                      testID={`kahf-time-${m}`}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      onPress={() => updateSettings((s) => ({ ...s, kahf: { ...s.kahf, minute: m } }))}
                      style={[styles.chip, { backgroundColor: on ? c.accent : c.bg }]}
                    >
                      <Text style={[styles.chipText, { color: on ? c.onAccent : c.ink }]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </SettingsCard>
      ) : null}
      {/* «إعدادات الأذكار» (Mohamed, 4 Dec): what the azkar are, apart from when they are reminded. */}
      <SectionTitle tokens={c}>{t.settings.azkarSettings}</SectionTitle>
      <SettingsCard tokens={c} testID="azkar-settings">
        <Pressable testID="counts-open" accessibilityRole="button" onPress={() => setEditing(true)}>
          <SettingRow tokens={c} title={t.counts.open} hint={changed ? t.counts.hintSome(f.num(changed)) : settings.order.length > 0 || settings.essentials || !isDefaultHidden(settings.hidden) ? t.counts.hintCustom : t.counts.hintNone} hintTestID="counts-open-hint" last>
            <Text style={[styles.chevron, { color: c.accent }]}>{t.common.edit}</Text>
          </SettingRow>
        </Pressable>
      </SettingsCard>
      <CountsEditor visible={editing} onClose={() => setEditing(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  kahfTimes: { paddingVertical: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, minWidth: 64, paddingHorizontal: 14, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: FONTS.semibold, fontSize: 14 },
  chevron: { fontFamily: FONTS.semibold, fontSize: 14 },
});
