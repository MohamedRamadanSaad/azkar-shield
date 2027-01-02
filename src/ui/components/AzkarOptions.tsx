/**
 * The pieces of the azkar settings, shared by the settings screen (AzkarSettingsPanel) and the
 * azkar page's own settings (CountsEditor's second tab, Mohamed, 25 Dec): the text size, the
 * morning and evening reminders, and the vibrations.
 */
import { IPHONE } from '../../phone';
import { StyleSheet, Text, View } from 'react-native';
import { AZKAR } from '../../data/azkar';
import { FONT_SIZE, REMINDER_MINUTES, stepFontSize } from '../../domain/settings';
import type { AzkarReminder, ReminderAnchor, SessionKind } from '../../domain/types';
import { useApp } from '../../state/AppState';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { Segmented } from './Segmented';
import { SectionTitle, SettingRow, SettingsCard, Stepper, SwitchRow } from './SettingsKit';

const STEP = 5;

/** The morning and evening reminders: on or off, after the start or before the end, and the minutes. */
export function AzkarReminderCards() {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c } = useUi();
  const seg = { track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.muted };

  const setReminder = (kind: SessionKind, patch: Partial<AzkarReminder>) =>
    updateSettings((s) => ({ ...s, reminders: { ...s.reminders, [kind]: { ...s.reminders[kind], ...patch } } }));
  const shift = (kind: SessionKind, delta: number) =>
    setReminder(kind, {
      minutes: Math.max(REMINDER_MINUTES.min, Math.min(REMINDER_MINUTES.max, settings.reminders[kind].minutes + delta)),
    });

  return (
    <>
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
    </>
  );
}

/** While saying the azkar: a light tick on each count, one firm pulse when a dhikr is complete. */
export function AzkarVibrationRows() {
  const { settings, updateSettings } = useApp();
  const { t, tokens: c } = useUi();
  return (
    <>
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
    </>
  );
}

/** The reminder keeps tapping until the azkar are opened. */
export function AzkarNudgeCard() {
  const { settings, updateSettings } = useApp();
  const { t, tokens: c } = useUi();
  // An iPhone lets no app tap by itself while it is closed.
  if (IPHONE) return null;
  return (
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
  );
}

/** A short dhikr, to see the size on: the page itself is behind the sheet. */
const SAMPLE = AZKAR.find((z) => z.id === 'z31')?.text.m ?? '';

/** The size of the azkar's text, with a dhikr written in it. */
export function AzkarFontCard() {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c } = useUi();
  const step = (by: -1 | 1) => updateSettings((s) => ({ ...s, fontSize: stepFontSize(s.fontSize, by) }));
  return (
    <SettingsCard tokens={c}>
      <SettingRow tokens={c} title={t.settings.fontSize}>
        <Stepper
          tokens={c}
          testID="azkar-font"
          value={f.num(settings.fontSize)}
          onDown={() => step(-1)}
          onUp={() => step(1)}
          downLabel={t.settings.smaller}
          upLabel={t.settings.larger}
        />
      </SettingRow>
      {/* Its box fits the largest size, so the sheet does not jump at every step. */}
      <View style={[styles.sample, { minHeight: Math.round(FONT_SIZE.max * 1.85) }]}>
        <Text testID="azkar-font-arabic" style={[styles.sampleText, { color: c.ink, fontSize: settings.fontSize, lineHeight: Math.round(settings.fontSize * 1.85) }]}>{SAMPLE}</Text>
      </View>
    </SettingsCard>
  );
}

/** The second tab of the azkar page's settings: the text size, the reminders and the vibrations. */
export function AzkarOptions() {
  const { t, tokens: c } = useUi();
  return (
    <View testID="azkar-options" style={styles.wrap}>
      <AzkarFontCard />
      <SectionTitle tokens={c}>{t.settings.reminders}</SectionTitle>
      <AzkarReminderCards />
      <AzkarNudgeCard />
      <SectionTitle tokens={c}>{t.settings.vibration}</SectionTitle>
      <SettingsCard tokens={c}>
        <AzkarVibrationRows />
      </SettingsCard>
    </View>
  );
}

const styles = StyleSheet.create({
  // A little room at the sides and the foot for the cards' soft shadow.
  wrap: { gap: 10, paddingHorizontal: 2, paddingBottom: 12 },
  // Before/after and the minutes: side by side, or the minutes on a second line when narrow.
  whenRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 60, paddingVertical: 6 },
  sample: { justifyContent: 'center', paddingBottom: 8 },
  sampleText: { fontFamily: FONTS.quran, textAlign: 'center', writingDirection: 'rtl' },
});
