/**
 * Settings → «الودجتات» (Mohamed, 20 Dec 23:14 and 23:24): everything about the home-screen widgets in
 * one place, with a live preview. Every choice here applies to all the widgets at once, and they are
 * redrawn on the home screen as soon as it changes (AppState → updateWidgets).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { WidgetPreview } from 'react-native-android-widget';
import { WIDGET_FONT, WIDGET_OPACITY, cleanWidgetFont, cleanWidgetOpacity } from '../../../domain/settings';
import { withWeather } from '../../../domain/snapshot';
import { LOOK_COLOURS, type LookId } from '../../../domain/widgetLook';
import { WIDGET_STYLES, type WidgetShow, type WidgetStyle, type WidgetTheme } from '../../../domain/types';
import type { Weather } from '../../../domain/weather';
import { fmt } from '../../../i18n/format';
import { WIDGET_SETTINGS_TEXT } from '../../../i18n/widgetSettings';
import { loadWeather } from '../../../services/weather';
import { TimesWidget } from '../../../widget/ShieldWidgets';
import { PrayerWide } from '../../../widget/PrayerWidgets';
import { SwitchRow } from '../../components/SettingsKit';
import { Segmented } from '../../components/Segmented';
import { FONTS, MIN_TOUCH } from '../../theme';
import { styles, useSettingsLook } from './look';

/** The colours a chip shows: one for a single look, two or three for «الافتراضي» and «تلقائي». */
const SWATCH: Record<WidgetStyle, readonly LookId[]> = {
  default: ['base-dark', 'sky'],
  base: ['base-dark'],
  navy: ['navy'],
  sky: ['sky'],
  dawn: ['dawn'],
  emerald: ['emerald'],
  auto: ['sky', 'dawn', 'night'],
};

function Swatch({ style }: { style: WidgetStyle }) {
  return (
    <View style={local.swatch}>
      {SWATCH[style].map((id) => (
        <View key={id} style={{ flex: 1, backgroundColor: LOOK_COLOURS[id].b }} />
      ))}
    </View>
  );
}

export function WidgetSection() {
  const { settings, snapshot, updateSettings, t, lang, c, card, row, divider, title, hint, h2, seg, stepBtn, stepText, screenW } = useSettingsLook();
  const W = WIDGET_SETTINGS_TEXT[lang];
  const [kept, setKept] = useState<Weather | null>(null);
  useEffect(() => {
    let live = true;
    loadWeather()
      .then((w) => live && setKept(w))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  const shown = useMemo(() => withWeather(snapshot, kept, Date.now()), [snapshot, kept]);
  const pw = Math.min(380, Math.round(screenW - 60));
  const ph = Math.round(pw * 0.5);
  const dash = useCallback(() => <TimesWidget snapshot={shown} size={{ width: pw, height: ph }} />, [shown, pw, ph]);
  const wide = useCallback(() => <PrayerWide snapshot={shown} size={{ width: pw, height: ph }} />, [shown, pw, ph]);
  const show = settings.widgetShow;
  const setShow = (patch: Partial<WidgetShow>) => updateSettings((s) => ({ ...s, widgetShow: { ...s.widgetShow, ...patch } }));
  const style = settings.widgetStyle;
  const stepper = (testID: string, value: string, down: () => void, up: () => void, downOff: boolean, upOff: boolean, downLabel: string, upLabel: string) => (
    <View style={styles.stepper}>
      <Pressable testID={`${testID}-down`} accessibilityRole="button" accessibilityLabel={downLabel} disabled={downOff} onPress={down} style={[stepBtn, downOff && styles.stepOff]}>
        <Text style={stepText}>−</Text>
      </Pressable>
      <Text testID={testID} style={[styles.value, styles.offsetValue, { color: c.accent }]}>
        {value}
      </Text>
      <Pressable testID={`${testID}-up`} accessibilityRole="button" accessibilityLabel={upLabel} disabled={upOff} onPress={up} style={[stepBtn, upOff && styles.stepOff]}>
        <Text style={stepText}>+</Text>
      </Pressable>
    </View>
  );
  return (
    <>
      <Text style={h2}>{W.title}</Text>
      {Platform.OS === 'android' ? (
        <View testID="widget-preview" accessibilityLabel={W.preview} style={local.preview}>
          <WidgetPreview renderWidget={dash} width={pw} height={ph} />
          <WidgetPreview renderWidget={wide} width={pw} height={ph} />
        </View>
      ) : null}
      <View style={card}>
        <View style={[local.block, divider]}>
          <Text style={title}>{W.look}</Text>
          <View style={local.chips} accessibilityRole="radiogroup" accessibilityLabel={W.look}>
            {WIDGET_STYLES.map((v) => {
              const on = v === style;
              return (
                <Pressable
                  key={v}
                  testID={`widget-style-${v}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={W.styles[v]}
                  onPress={() => updateSettings((s) => ({ ...s, widgetStyle: v }))}
                  style={[local.chip, { borderColor: on ? c.accent : c.line, backgroundColor: on ? c.accentSoft : 'transparent' }]}
                >
                  <Swatch style={v} />
                  <Text style={[local.chipText, { color: c.ink, fontFamily: on ? FONTS.semibold : FONTS.regular }]}>{W.styles[v]}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text testID="widget-style-hint" style={hint}>
            {W.styleHint[style]}
          </Text>
        </View>
        {style === 'default' || style === 'base' ? (
          <View style={[row, divider]}>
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
        ) : null}
        <View style={[row, divider]}>
          <View style={styles.grow}>
            <Text style={title}>{t.settings.widgetFont}</Text>
            <Text style={hint}>{t.settings.widgetFontHint}</Text>
          </View>
          {stepper(
            'widget-font',
            fmt(lang).percent(Math.round(settings.widgetFont * 100)),
            () => updateSettings((s) => ({ ...s, widgetFont: cleanWidgetFont(s.widgetFont - WIDGET_FONT.step) })),
            () => updateSettings((s) => ({ ...s, widgetFont: cleanWidgetFont(s.widgetFont + WIDGET_FONT.step) })),
            settings.widgetFont <= WIDGET_FONT.min,
            settings.widgetFont >= WIDGET_FONT.max,
            t.settings.widgetFontDown,
            t.settings.widgetFontUp,
          )}
        </View>
        <View style={row}>
          <View style={styles.grow}>
            <Text style={title}>{W.opacity}</Text>
          </View>
          {stepper(
            'widget-opacity',
            fmt(lang).percent(Math.round(settings.widgetOpacity * 100)),
            () => updateSettings((s) => ({ ...s, widgetOpacity: cleanWidgetOpacity(s.widgetOpacity - WIDGET_OPACITY.step) })),
            () => updateSettings((s) => ({ ...s, widgetOpacity: cleanWidgetOpacity(s.widgetOpacity + WIDGET_OPACITY.step) })),
            settings.widgetOpacity <= WIDGET_OPACITY.min,
            settings.widgetOpacity >= WIDGET_OPACITY.max,
            W.opacityDown,
            W.opacityUp,
          )}
        </View>
      </View>
      <Text style={h2}>{W.shows}</Text>
      <View style={card}>
        <SwitchRow tokens={c} title={W.temp} value={show.temp} onChange={(v) => setShow({ temp: v })} testID="widget-show-temp" />
        <SwitchRow tokens={c} title={W.seconds} hint={show.seconds ? undefined : W.secondsHint} value={show.seconds} onChange={(v) => setShow({ seconds: v })} testID="widget-show-seconds" />
        <SwitchRow tokens={c} title={W.azkar} value={show.azkar} onChange={(v) => setShow({ azkar: v })} testID="widget-show-azkar" />
        <SwitchRow
          tokens={c}
          title={W.sunrise}
          value={settings.sunrise.showInWidget}
          onChange={(v) => updateSettings((s) => ({ ...s, sunrise: { ...s.sunrise, showInWidget: v } }))}
          testID="sunrise-in-widget"
        />
        <SwitchRow tokens={c} title={W.date} value={show.date} onChange={(v) => setShow({ date: v })} testID="widget-show-date" />
        <SwitchRow tokens={c} title={W.next} value={show.next} onChange={(v) => setShow({ next: v })} testID="widget-show-next" last />
      </View>
    </>
  );
}

const local = StyleSheet.create({
  preview: { alignItems: 'center', gap: 10, marginVertical: 6 },
  block: { paddingVertical: 12, gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1.5 },
  chipText: { fontSize: 13 },
  swatch: { width: 18, height: 18, borderRadius: 9, overflow: 'hidden', flexDirection: 'row' },
});
