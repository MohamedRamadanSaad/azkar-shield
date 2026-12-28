/**
 * How long before the prayer its alarm rings: 10, 15, or «تخصيص», a stepper with a typed number (Mohamed, 13 Dec).
 * In the alarm's own sheet, and where a chosen clip is put on an alarm (28 Dec).
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { PRE_ALARM_MINUTES, PRE_ALARM_RANGE, clampPreMinutes } from '../../domain/settings';
import { inLangDigits } from '../../i18n/format';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';
import { Segmented } from './Segmented';

export function PreMinutes({ minutes, onChange }: { minutes: number; onChange: (minutes: number) => void }) {
  const { t, f, tokens: c } = useUi();
  /** «تخصيص» chosen: the stepper shows, and `typed` holds the field's text while it is edited. */
  const [custom, setCustom] = useState(() => !PRE_ALARM_MINUTES.includes(minutes));
  const [typed, setTyped] = useState<string | null>(null);
  const seg = { track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.muted };
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: c.muted }]}>{t.settings.preAlarm.before}</Text>
      <Segmented
        testID="pre-alarm-minutes"
        label={t.settings.preAlarm.before}
        value={custom ? 'custom' : String(minutes)}
        onChange={(v) => {
          setTyped(null);
          if (v === 'custom') setCustom(true);
          else {
            setCustom(false);
            onChange(Number(v));
          }
        }}
        options={[...PRE_ALARM_MINUTES.map((m) => ({ value: String(m), label: t.settings.preAlarm.minutes(f.num(m)) })), { value: 'custom', label: t.settings.preAlarm.custom }]}
        colors={seg}
        fill
      />
      {custom ? (
        <View style={styles.customRow}>
          <Pressable
            testID="pre-alarm-custom-down"
            accessibilityRole="button"
            accessibilityLabel={t.settings.preAlarm.less}
            disabled={minutes <= PRE_ALARM_RANGE.min}
            onPress={() => {
              setTyped(null);
              onChange(clampPreMinutes(minutes - 1));
            }}
            style={[styles.step, { backgroundColor: c.bg, opacity: minutes <= PRE_ALARM_RANGE.min ? 0.4 : 1 }]}
          >
            <Text style={[styles.stepText, { color: c.ink }]}>−</Text>
          </Pressable>
          <View style={styles.grow}>
            <TextInput
              testID="pre-alarm-custom"
              accessibilityLabel={t.settings.preAlarm.customHint}
              keyboardType="number-pad"
              maxLength={3}
              selectTextOnFocus
              value={typed ?? f.num(minutes)}
              onChangeText={(text) => {
                const shown = inLangDigits(text, (n) => f.num(Number(n)));
                setTyped(shown);
                const n = Number(inLangDigits(text, (x) => x));
                if (n >= PRE_ALARM_RANGE.min) onChange(clampPreMinutes(n));
              }}
              onBlur={() => setTyped(null)}
              style={[styles.input, { color: c.accent, borderColor: c.accent, backgroundColor: c.card }]}
            />
            <Text style={[styles.hint, styles.center, { color: c.muted }]}>{t.settings.preAlarm.customHint}</Text>
          </View>
          <Pressable
            testID="pre-alarm-custom-up"
            accessibilityRole="button"
            accessibilityLabel={t.settings.preAlarm.more}
            disabled={minutes >= PRE_ALARM_RANGE.max}
            onPress={() => {
              setTyped(null);
              onChange(clampPreMinutes(minutes + 1));
            }}
            style={[styles.step, { backgroundColor: c.bg, opacity: minutes >= PRE_ALARM_RANGE.max ? 0.4 : 1 }]}
          >
            <Text style={[styles.stepText, { color: c.ink }]}>+</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  label: { fontFamily: FONTS.semibold, fontSize: 13.5, marginTop: 4 },
  grow: { flex: 1, minWidth: 0 },
  hint: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 18 },
  customRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  step: { width: MIN_TOUCH + 4, height: MIN_TOUCH + 4, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: FONTS.bold, fontSize: 22 },
  input: { height: MIN_TOUCH + 4, borderWidth: 1.5, borderRadius: RADIUS.control, fontFamily: FONTS.bold, fontSize: 20, textAlign: 'center', paddingVertical: 0 },
  center: { textAlign: 'center', marginTop: 4 },
});
