/** Settings, location and calculation: the place, weather, the calculation method and the reading size. */
import { Pressable, Text, View } from 'react-native';
import { METHODS } from '../../../domain/prayerTimes';
import { stepFontSize } from '../../../domain/settings';
import type { AsrSchool, CalcMethod } from '../../../domain/types';
import { Segmented } from '../../components/Segmented';
import { SwitchRow } from '../../components/SettingsKit';
import { locationLabel } from '../../useUi';
import { styles, useSettingsLook } from './look';

export function LocationSection({ locating, locError, onChoose, onGps, onMethod }: { locating: boolean; locError: boolean; onChoose: () => void; onGps: () => void; onMethod: () => void }) {
  const { settings, updateSettings, t, f, c, card, row, divider, title, hint, h2, stepBtn, stepText, seg } = useSettingsLook();
  const methodAngles = (id: CalcMethod) => {
    const m = METHODS.find((x) => x.id === id)!;
    return t.settings.methodAngles(m.fajr, m.isha, m.ishaMinutes);
  };
  return (
    <>
      <Text style={h2}>{t.settings.location}</Text>
      <View style={card}>
        <View style={[row, divider]}>
          <View style={styles.grow}>
            <Text style={title}>{t.settings.location}</Text>
            <Text testID="location-label" style={hint}>{locationLabel(settings)}</Text>
            {locError ? <Text testID="location-error" style={styles.error}>{t.settings.locationError}</Text> : null}
          </View>
          <Pressable testID="choose-place" accessibilityRole="button" onPress={onChoose} style={styles.linkBtn}>
            <Text style={[styles.value, { color: c.accent }]}>{t.settings.choose}</Text>
          </Pressable>
          <Pressable testID="refresh-location" accessibilityRole="button" onPress={onGps} disabled={locating} style={styles.linkBtn}>
            <Text style={[styles.value, { color: c.accent }]}>{locating ? t.settings.locating : t.settings.gps}</Text>
          </Pressable>
        </View>
        <SwitchRow
          tokens={c}
          title={t.settings.weather}
          hint={t.settings.weatherHint}
          value={settings.showWeather}
          onChange={(v) => updateSettings((s) => ({ ...s, showWeather: v }))}
          testID="show-weather"
        />
        <View style={[row, divider, styles.rowTall]}>
          <View style={styles.grow}>
            <Text style={title}>{t.settings.method}</Text>
            <Text testID="method-name" style={hint}>{t.methodsLong[settings.method]}</Text>
            <Text testID="method-angles" style={hint}>{methodAngles(settings.method)}</Text>
          </View>
          <Pressable testID="method" accessibilityRole="button" accessibilityLabel={t.settings.methodPick} onPress={onMethod} style={styles.linkBtn}>
            <Text style={[styles.value, { color: c.accent }]}>{t.settings.choose}</Text>
          </Pressable>
        </View>
        <View style={[styles.langBlock, divider]}>
          <Text style={title}>{t.settings.asr.title}</Text>
          <Text style={hint}>{t.settings.asr.hint}</Text>
          <Segmented
            testID="asr-school"
            label={t.settings.asr.title}
            fill
            value={settings.asr}
            onChange={(asr: AsrSchool) => updateSettings((s) => ({ ...s, asr }))}
            options={[{ value: 'standard', label: t.settings.asr.standard }, { value: 'hanafi', label: t.settings.asr.hanafi }]}
            colors={seg}
          />
        </View>
        <View style={row}>
          <Text style={title}>{t.settings.fontSize}</Text>
          <View style={styles.stepper}>
            <Pressable testID="font-down" accessibilityRole="button" accessibilityLabel={t.settings.smaller} onPress={() => updateSettings((s) => ({ ...s, fontSize: stepFontSize(s.fontSize, -1) }))} style={stepBtn}>
              <Text style={stepText}>−</Text>
            </Pressable>
            <Text testID="font-size" style={[styles.value, { color: c.accent }]}>{f.num(settings.fontSize)}</Text>
            <Pressable testID="font-up" accessibilityRole="button" accessibilityLabel={t.settings.larger} onPress={() => updateSettings((s) => ({ ...s, fontSize: stepFontSize(s.fontSize, 1) }))} style={stepBtn}>
              <Text style={stepText}>+</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </>
  );
}
