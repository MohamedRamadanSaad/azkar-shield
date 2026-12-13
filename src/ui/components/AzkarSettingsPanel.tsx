/**
 * Azkar reminder settings, shared by the settings screen and the sheet opened
 * from the azkar screen: per session, on/off, "after" the start (Fajr/Asr) or
 * "before" the end (sunrise/Maghrib), and the minutes; then the widget alert
 * and the button that opens each zikr's count; last, the vibrating reminder
 * that keeps tapping until the azkar are opened.
 */
import { DEFAULT_HIDDEN } from '../../domain/azkarCounts';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { KAHF_AFTER_ASR, KAHF_MINUTES, REMINDER_MINUTES } from '../../domain/settings';
import type { AzkarReminder, ReminderAnchor, SessionKind } from '../../domain/types';
import { useApp } from '../../state/AppState';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { CountsEditor } from './CountsEditor';
import { Segmented } from './Segmented';
import { SectionTitle, SettingRow, SettingsCard, Stepper, SwitchRow } from './SettingsKit';

const STEP = 5;

export function AzkarSettingsPanel({ withKahf = false }: { withKahf?: boolean }) {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c } = useUi();
  const seg = { track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.muted };
  const [editing, setEditing] = useState(false);
  const changed = Object.keys(settings.counts).length;

  const setReminder = (kind: SessionKind, patch: Partial<AzkarReminder>) =>
    updateSettings((s) => ({ ...s, reminders: { ...s.reminders, [kind]: { ...s.reminders[kind], ...patch } } }));
  const shift = (kind: SessionKind, delta: number) =>
    setReminder(kind, {
      minutes: Math.max(REMINDER_MINUTES.min, Math.min(REMINDER_MINUTES.max, settings.reminders[kind].minutes + delta)),
    });

  return (
    <View style={styles.wrap}>
      <SectionTitle tokens={c}>{t.settings.reminders}</SectionTitle>
      {(['m', 'e'] as const).map((kind) => {
        const r = settings.reminders[kind];
        return (
          <SettingsCard key={kind} tokens={c} testID={`reminder-${kind}`}>
            <SwitchRow
              tokens={c}
              title={t.azkarTitle[kind]}
              hint={t.settings.reminderWhen(kind, r.anchor, r.minutes)}
              hintTestID={`reminder-${kind}-when`}
              value={r.on}
              onChange={(on) => setReminder(kind, { on })}
              testID={`reminder-${kind}-on`}
              last={!r.on}
            />
            {r.on ? (
              <View style={styles.whenRow}>
                <Segmented
                  testID={`reminder-${kind}-anchor`}
                  label={t.settings.reminderWhen(kind, r.anchor, r.minutes)}
                  compact
                  value={r.anchor}
                  onChange={(anchor: ReminderAnchor) => setReminder(kind, { anchor })}
                  options={(['after', 'before'] as const).map((a) => ({ value: a, label: t.settings.anchors[a] }))}
                  colors={seg}
                />
                <Stepper
                  tokens={c}
                  testID={`reminder-${kind}-minutes`}
                  value={f.num(r.minutes)}
                  onDown={() => shift(kind, -STEP)}
                  onUp={() => shift(kind, STEP)}
                  downLabel={t.settings.fewerMinutes}
                  upLabel={t.settings.moreMinutes}
                />
              </View>
            ) : null}
          </SettingsCard>
        );
      })}
      <SettingsCard tokens={c}>
        <SwitchRow
          tokens={c}
          title={t.settings.azkarAlert}
          hint={t.settings.azkarAlertHint}
          value={settings.azkarAlertInWidget}
          onChange={(v) => updateSettings((s) => ({ ...s, azkarAlertInWidget: v }))}
          testID="azkar-alert"
        />
        {/* While saying the azkar: a light tick on each count, one firm pulse when a dhikr is complete. */}
        <SwitchRow
          tokens={c}
          title={t.settings.vibrateCount}
          hint={t.settings.vibrateCountHint}
          value={settings.vibration.zikrCount}
          onChange={(v) => updateSettings((s) => ({ ...s, vibration: { ...s.vibration, zikrCount: v } }))}
          testID="vibrate-count"
        />
        <SwitchRow
          tokens={c}
          title={t.settings.vibrateZikr}
          hint={t.settings.vibrateZikrHint}
          value={settings.vibration.zikrDone}
          onChange={(v) => updateSettings((s) => ({ ...s, vibration: { ...s.vibration, zikrDone: v } }))}
          testID="vibrate-zikr"
          last
        />
      </SettingsCard>
      {/* The reminder keeps tapping until the azkar are opened. */}
      <SettingsCard tokens={c}>
        <SwitchRow
          tokens={c}
          title={t.settings.azkarNudge}
          hint={t.settings.azkarNudgeHint}
          value={settings.azkarNudge}
          onChange={(v) => updateSettings((s) => ({ ...s, azkarNudge: v }))}
          testID="azkar-nudge"
          last
        />
      </SettingsCard>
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
          <SettingRow tokens={c} title={t.counts.open} hint={changed ? t.counts.hintSome(f.num(changed)) : settings.order.length > 0 || settings.essentials || settings.hidden.length !== DEFAULT_HIDDEN.length || settings.hidden.some((id) => !DEFAULT_HIDDEN.includes(id)) ? t.counts.hintCustom : t.counts.hintNone} hintTestID="counts-open-hint" last>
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
  // Before/after and the minutes: side by side, or the minutes on a second line when narrow.
  whenRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 60, paddingVertical: 6 },
  chevron: { fontFamily: FONTS.semibold, fontSize: 14 },
});
