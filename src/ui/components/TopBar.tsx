/**
 * Screen header: title on the reading side, and on the opposite side the
 * general app controls (language, light/dark, and settings when it is not a tab).
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FONTS, MIN_TOUCH, type Tokens } from '../theme';
import { Chevron } from './Chevron';
import { useScreenSize } from '../useScreen';
import { Icon } from './Icon';

interface Props {
  title: string;
  tokens: Tokens;
  languageLabel: string;
  languageA11y: string;
  darkA11y: string;
  onToggleLanguage: () => void;
  onToggleDark: () => void;
  onOpenSettings?: () => void;
  settingsA11y?: string;
  /** Shown when the screen was opened from another one (e.g. settings from the azkar). */
  onBack?: () => void;
  backA11y?: string;
  rtl?: boolean;
}

export function TopBar(p: Props) {
  const t = p.tokens;
  const btn = [styles.btn, { backgroundColor: t.card }];
  const { width, fontScale } = useScreenSize();
  const roomy = width >= 380 * Math.max(1, fontScale);
  return (
    <View style={styles.row}>
      <View style={styles.titleRow}>
        {p.onBack ? (
          <Pressable testID="top-back" accessibilityRole="button" accessibilityLabel={p.backA11y} onPress={p.onBack} style={[btn, styles.square]}>
            <Chevron direction={p.rtl ? 'right' : 'left'} color={t.ink} />
          </Pressable>
        ) : null}
        {/* Long names (French, German, Portuguese) shrink, then take a second line. */}
        <Text accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6} style={[styles.title, { color: t.ink }]}>
          {p.title}
        </Text>
      </View>
      <View style={styles.actions}>
        <Pressable testID="toggle-language" accessibilityRole="button" accessibilityLabel={p.languageA11y} onPress={p.onToggleLanguage} style={btn}>
          <Icon name="globe" size={18} color={t.ink} />
          {/* On narrow phones the globe alone (the label stays for screen readers). */}
          {roomy ? <Text style={[styles.lang, { color: t.ink }]}>{p.languageLabel}</Text> : null}
        </Pressable>
        <Pressable testID="toggle-dark" accessibilityRole="button" accessibilityLabel={p.darkA11y} onPress={p.onToggleDark} style={[btn, styles.square]}>
          <Icon name={t.mode === 'dark' ? 'sun' : 'moon'} size={20} color={t.ink} />
        </Pressable>
        {p.onOpenSettings ? (
          <Pressable testID="open-settings" accessibilityRole="button" accessibilityLabel={p.settingsA11y} onPress={p.onOpenSettings} style={[btn, styles.square]}>
            <Icon name="settings" size={20} color={t.ink} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  title: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 24 },
  actions: { flexDirection: 'row', gap: 8 },
  btn: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: 'center', borderRadius: 14, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  square: { width: MIN_TOUCH, paddingHorizontal: 0, justifyContent: 'center' },
  lang: { fontFamily: FONTS.semibold, fontSize: 13 },
});
