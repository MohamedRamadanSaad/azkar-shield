/** Settings, general: language, light or dark, colour theme and background pattern. */
import { Pressable, Text, View } from 'react-native';
import type { Appearance } from '../../../domain/types';
import { TONE_LINES, star8 } from '../../components/AppBackground';
import Svg, { Path } from 'react-native-svg';
import { inLanguage } from '../../../domain/settings';
import { BACKGROUND_TONES } from '../../../domain/types';
import { LanguageTiles } from '../../components/LanguageTiles';
import { Segmented } from '../../components/Segmented';
import { SwitchRow } from '../../components/SettingsKit';
import { DECOR_TEXT } from '../../../i18n/decor';
import { THEMES, themeName } from '../../themes';
import { styles, useSettingsLook } from './look';

export function GeneralSection() {
  const { settings, updateSettings, t, lang, c, screenW, card, row, divider, title, h2, seg } = useSettingsLook();
  // Three theme cards a row, two on narrow phones so the names keep one line.
  const themeW = screenW < 340 ? '48%' : '31%';
  return (
    <>
      <Text style={h2}>{t.settings.general}</Text>
      <View style={card}>
        {/* The language: one tile per language, its flag above its own name. */}
        <View style={[styles.langBlock, divider]}>
          <Text style={title}>{t.settings.language}</Text>
          <LanguageTiles value={settings.language} onPick={(language) => updateSettings((s) => inLanguage(s, language))} tokens={c} label={t.settings.language} />
        </View>
        <View style={[row, divider]}>
          <Text style={title}>{t.settings.appearance}</Text>
          <Segmented
            testID="appearance"
            label={t.settings.appearance}
            compact
            value={settings.appearance}
            onChange={(v: Appearance) => updateSettings((s) => ({ ...s, appearance: v }))}
            options={[{ value: 'light', label: t.settings.light }, { value: 'dark', label: t.settings.dark }]}
            colors={seg}
          />
        </View>
        <View style={styles.themeBlock}>
          <Text style={title}>{t.settings.theme}</Text>
          <View style={styles.themes} accessibilityRole="radiogroup" accessibilityLabel={t.settings.theme}>
            {THEMES.map((th) => {
              const selected = settings.themeId === th.id;
              return (
                <Pressable
                  key={th.id}
                  testID={`theme-${th.id}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={themeName(th, lang)}
                  onPress={() => updateSettings((s) => ({ ...s, themeId: th.id }))}
                  style={[styles.theme, { width: themeW, borderColor: selected ? c.accent : c.line, backgroundColor: selected ? c.accentSoft : 'transparent' }]}
                >
                  <View style={styles.swatches}>
                    {th.swatch.map((col) => (
                      <View key={col} style={[styles.swatch, { backgroundColor: col }]} />
                    ))}
                  </View>
                  <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.15} style={[styles.themeName, { color: c.ink }]}>{themeName(th, lang)}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        {/* The background pattern's colour (Mohamed, 16 Dec), or none. */}
        <View style={[styles.themeBlock, styles.toneBlock]}>
          <Text style={title}>{t.settings.bgTone}</Text>
          <View style={styles.tones} accessibilityRole="radiogroup" accessibilityLabel={t.settings.bgTone}>
            {BACKGROUND_TONES.map((tone) => {
              const selected = settings.backgroundTone === tone;
              const line = tone === 'off' ? null : c.mode === 'dark' ? TONE_LINES[tone].night : TONE_LINES[tone].day;
              return (
                <Pressable
                  key={tone}
                  testID={`bg-tone-${tone}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={t.settings.bgTones[tone]}
                  onPress={() => updateSettings((s) => ({ ...s, backgroundTone: tone }))}
                  style={[styles.tone, { borderColor: selected ? c.accent : c.line, backgroundColor: c.bg }]}
                >
                  {line ? (
                    <Svg width={26} height={26} viewBox="0 0 64 64">
                      <Path d={star8(32, 32, 22)} fill="none" stroke={line} strokeWidth={4} />
                    </Svg>
                  ) : (
                    <Text style={[styles.toneOff, { color: c.muted }]}>{t.settings.bgTones.off}</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
        {/* «زينة المناسبات» (Mohamed, 1 Jan): whoever does not want it on his pages. */}
        <SwitchRow tokens={c} title={DECOR_TEXT[settings.language].title} hint={DECOR_TEXT[settings.language].hint} value={settings.decor} onChange={(v) => updateSettings((s) => ({ ...s, decor: v }))} testID="decor-on" last />
      </View>
    </>
  );
}
