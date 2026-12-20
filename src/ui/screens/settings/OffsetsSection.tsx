/** Settings, minute adjustments for each prayer. */
import { Pressable, Text, View } from 'react-native';
import { PRAYER_IDS } from '../../../domain/prayerTimes';
import { withOffset } from '../../../domain/settings';
import { styles, useSettingsLook } from './look';

export function OffsetsSection() {
  const { settings, updateSettings, t, c, card, row, divider, title, hint, h2, stepBtn, stepText, timeOf } = useSettingsLook();
  return (
    <>
      <Text style={h2}>{t.settings.offsets}</Text>
      <View style={card} testID="offsets-card">
        {PRAYER_IDS.map((id, i) => (
          <View key={id} style={[row, i < PRAYER_IDS.length - 1 && divider]}>
            <View>
              <Text style={title}>{t.prayers[id]}</Text>
              <Text style={hint}>{timeOf(id)}</Text>
            </View>
            <View style={styles.stepper}>
              <Pressable testID={`offset-${id}-down`} accessibilityRole="button" accessibilityLabel={t.settings.earlier(t.prayers[id])} onPress={() => updateSettings((s) => withOffset(s, id, -1))} style={stepBtn}>
                <Text style={stepText}>−</Text>
              </Pressable>
              <Text testID={`offset-${id}`} style={[styles.value, styles.offsetValue, { color: c.accent }]}>{t.settings.minutes(settings.offsets[id])}</Text>
              <Pressable testID={`offset-${id}-up`} accessibilityRole="button" accessibilityLabel={t.settings.later(t.prayers[id])} onPress={() => updateSettings((s) => withOffset(s, id, 1))} style={stepBtn}>
                <Text style={stepText}>+</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>
      <Text style={[styles.hint, { color: c.muted }]}>{t.settings.offsetsHint}</Text>
    </>
  );
}
