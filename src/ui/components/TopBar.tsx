/**
 * Screen header: title on the reading side, and the light/dark switch on the
 * opposite side, at the same place on every screen (HEADER_PAD; the azkar screen,
 * which draws its own header, uses it too). Settings live in «المزيد».
 */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { FONTS, MIN_TOUCH, type Tokens } from '../theme';
import { Chevron } from './Chevron';
import { ColorTile, SECTION_COLORS } from './ColorTile';

/** The header's side and top padding, shared by every screen header so the light/dark switch never moves. */
export const HEADER_PAD = { x: 20, top: 6 } as const;

interface Props {
  title: string;
  tokens: Tokens;
  darkA11y: string;
  onToggleDark: () => void;
  /** Shown when the screen was opened from another one (e.g. settings from the azkar). */
  onBack?: () => void;
  backA11y?: string;
  rtl?: boolean;
  /** A screen's own menu (رياض الصالحين's contents), beside the light/dark switch. */
  menu?: { onPress: () => void; a11y: string; testID: string; color: string };
  /** A screen's own controls in the header row, before the light/dark switch (the calendar's views). */
  extra?: ReactNode;
}

export function TopBar(p: Props) {
  const t = p.tokens;
  const btn = [styles.btn, { backgroundColor: t.card }];
  const { width, fontScale } = useWindowDimensions();
  // A screen's own controls share the title row on wide phones; on narrow ones (or with large
  // system text) they take one short row of their own under it, so the title is never squeezed.
  const extraBelow = !!p.extra && (width < 380 || (width < 430 && fontScale > 1.15));
  return (
    <View>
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
        {extraBelow ? null : p.extra}
        {p.menu ? (
          <Pressable testID={p.menu.testID} accessibilityRole="button" accessibilityLabel={p.menu.a11y} onPress={p.menu.onPress} style={styles.tileBtn}>
            <ColorTile icon="contents" color={p.menu.color} size={44} iconSize={21} background={t.card} />
          </Pressable>
        ) : null}
        <Pressable testID="toggle-dark" accessibilityRole="button" accessibilityLabel={p.darkA11y} onPress={p.onToggleDark} style={styles.tileBtn}>
          <ColorTile icon={t.mode === 'dark' ? 'sun' : 'moon'} color={t.mode === 'dark' ? SECTION_COLORS.sun : SECTION_COLORS.moon} size={44} iconSize={21} background={t.card} />
        </Pressable>
      </View>
    </View>
    {extraBelow ? <View style={styles.extraRow}>{p.extra}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tileBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: HEADER_PAD.x, paddingTop: HEADER_PAD.top, paddingBottom: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  title: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 24 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  extraRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: HEADER_PAD.x, paddingBottom: 6 },
  btn: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: 'center', borderRadius: 14, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  square: { width: MIN_TOUCH, paddingHorizontal: 0, justifyContent: 'center' },
});
