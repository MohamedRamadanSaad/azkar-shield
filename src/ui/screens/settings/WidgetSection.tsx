/** Settings, the widgets' look: colour, font size and the sunrise line. */
import { Pressable, Text, View } from 'react-native';
import { WIDGET_FONT, cleanWidgetFont } from '../../../domain/settings';
import { fmt } from '../../../i18n/format';
import type { WidgetTheme } from '../../../domain/types';
import { SwitchRow } from '../../components/SettingsKit';
import { Segmented } from '../../components/Segmented';
import { styles, useSettingsLook } from './look';

export function WidgetSection() {
  const { settings, updateSettings, t, lang, c, card, row, divider, title, hint, h2, seg, stepBtn, stepText } = useSettingsLook();
  return (
    <>
      <Text style={h2}>{t.settings.widget}</Text>
      <View style={card}>
        <View style={row}>
          <View style={styles.grow}>
            <Text style={title}>{t.settings.widgetColor}</Text>
            <Text style={hint}>{t.settings.widgetHint}</Text>
          </View>
          <Segmented
            testID="widget-theme"
            label={t.settings.widgetColor}
            compact
            value={settings.widgetTheme}
            onChange={(v: WidgetTheme) => updateSettings((s) => ({ ...s, widgetTheme: v }))}
            options={[{ value: 'dark', label: t.settings.dark }, { value: 'light', label: t.settings.light }]}
            colors={seg}
          />
        </View>
        <View style={[row, divider]}>
          <View style={styles.grow}>
            <Text style={title}>{t.settings.widgetFont}</Text>
            <Text style={hint}>{t.settings.widgetFontHint}</Text>
          </View>
          <View style={styles.stepper}>
            <Pressable
              testID="widget-font-down"
              accessibilityRole="button"
              accessibilityLabel={t.settings.widgetFontDown}
              disabled={settings.widgetFont <= WIDGET_FONT.min}
              onPress={() => updateSettings((s) => ({ ...s, widgetFont: cleanWidgetFont(s.widgetFont - WIDGET_FONT.step) }))}
              style={[stepBtn, settings.widgetFont <= WIDGET_FONT.min && styles.stepOff]}
            >
              <Text style={stepText}>−</Text>
            </Pressable>
            <Text testID="widget-font" style={[styles.value, styles.offsetValue, { color: c.accent }]}>{fmt(lang).percent(Math.round(settings.widgetFont * 100))}</Text>
            <Pressable
              testID="widget-font-up"
              accessibilityRole="button"
              accessibilityLabel={t.settings.widgetFontUp}
              disabled={settings.widgetFont >= WIDGET_FONT.max}
              onPress={() => updateSettings((s) => ({ ...s, widgetFont: cleanWidgetFont(s.widgetFont + WIDGET_FONT.step) }))}
              style={[stepBtn, settings.widgetFont >= WIDGET_FONT.max && styles.stepOff]}
            >
              <Text style={stepText}>+</Text>
            </Pressable>
          </View>
        </View>
        <SwitchRow
          tokens={c}
          title={t.settings.sunriseInWidget}
          value={settings.sunrise.showInWidget}
          onChange={(v) => updateSettings((s) => ({ ...s, sunrise: { ...s.sunrise, showInWidget: v } }))}
          testID="sunrise-in-widget"
          last
        />
      </View>
    </>
  );
}
