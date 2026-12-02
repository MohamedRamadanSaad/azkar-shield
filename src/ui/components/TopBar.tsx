/**
 * Screen header: title on the reading side, and on the opposite side the
 * general app controls (light/dark, and settings when it is not a tab). The
 * language is chosen in settings only.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FONTS, MIN_TOUCH, type Tokens } from '../theme';
import { Chevron } from './Chevron';
import { ColorTile, SECTION_COLORS } from './ColorTile';

interface Props {
  title: string;
  tokens: Tokens;
  darkA11y: string;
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
        <Pressable testID="toggle-dark" accessibilityRole="button" accessibilityLabel={p.darkA11y} onPress={p.onToggleDark} style={styles.tileBtn}>
          <ColorTile icon={t.mode === 'dark' ? 'sun' : 'moon'} color={t.mode === 'dark' ? SECTION_COLORS.sun : SECTION_COLORS.moon} size={44} iconSize={21} background={t.card} />
        </Pressable>
        {p.onOpenSettings ? (
          <Pressable testID="open-settings" accessibilityRole="button" accessibilityLabel={p.settingsA11y} onPress={p.onOpenSettings} style={styles.tileBtn}>
            <ColorTile icon="settings" color={SECTION_COLORS.settings} size={44} iconSize={21} background={t.card} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tileBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  title: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 24 },
  actions: { flexDirection: 'row', gap: 8 },
  btn: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: 'center', borderRadius: 14, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  square: { width: MIN_TOUCH, paddingHorizontal: 0, justifyContent: 'center' },
});
