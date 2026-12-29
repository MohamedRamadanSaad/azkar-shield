/**
 * Screen header: title on the reading side, and the light/dark switch on the
 * opposite side, at the same place on every screen (HEADER_PAD; the azkar screen,
 * which draws its own header, uses it too). Settings live in «المزيد».
 */
import { useState, type ReactNode } from 'react';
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
  /**
   * The extra is one square button (طالب العلم's settings): it always stays at the top beside the
   * light/dark switch, and the title shrinks or wraps instead (Mohamed, 16 Dec: on his phone it
   * had dropped to a row of its own).
   */
  extraFits?: boolean;
  /** Something small under the title (the academies: who is in). */
  under?: ReactNode;
}

export function TopBar(p: Props) {
  const t = p.tokens;
  const btn = [styles.btn, { backgroundColor: t.card }];
  const { width, fontScale } = useWindowDimensions();
  // A screen's own controls share the title row on wide phones; on narrow ones (or with large
  // system text) they take one short row of their own under it, so the title is never squeezed.
  // Beyond those rules the title's own width decides: "Calendar" or "Calendrier" next to the
  // controls on a 393 phone left the word broken over two lines («Calenda / r»).
  const [rowW, setRowW] = useState(0);
  const [titleW, setTitleW] = useState(0);
  const [extraW, setExtraW] = useState(0);
  const [restW, setRestW] = useState(0);
  const room = rowW - extraW - restW - 8 - (p.onBack ? MIN_TOUCH + 10 : 0) - 10;
  // A long word is never broken over two lines («Bibliothèqu / e»): the title is drawn smaller until it fits.
  const longest = Math.max(...p.title.split(' ').map((x) => x.length)) / Math.max(1, p.title.length);
  const word = titleW * longest * 1.12;
  const fit = p.extraFits && rowW > 0 && room > 0 && word > room ? Math.max(0.7, room / word) : 1;
  // On a small phone, or in large text, what stands under the title has the whole width to itself.
  const underBelow = !!p.under && width / fontScale < 375;
  const extraBelow = !!p.extra && !p.extraFits && (width < 380 || (width < 430 && fontScale > 1.15) || (rowW > 0 && titleW > room));
  return (
    <View>
    {p.extra ? (
      <Text
        numberOfLines={1}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.title, styles.measure]}
        onLayout={(e) => setTitleW(e.nativeEvent.layout.width)}
      >
        {p.title}
      </Text>
    ) : null}
    <View style={styles.row} onLayout={(e) => setRowW(e.nativeEvent.layout.width - 2 * HEADER_PAD.x)}>
      <View style={styles.titleRow}>
        {p.onBack ? (
          <Pressable testID="top-back" accessibilityRole="button" accessibilityLabel={p.backA11y} onPress={p.onBack} style={[btn, styles.square]}>
            <Chevron direction={p.rtl ? 'right' : 'left'} color={t.ink} />
          </Pressable>
        ) : null}
        {/* Long names (French, German, Portuguese) shrink, then take a second line. */}
        <View style={styles.words}>
          <Text accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6} style={[styles.title, p.under ? styles.over : null, { color: t.ink }, fit < 1 && { fontSize: 24 * fit }]}>
            {p.title}
          </Text>
          {underBelow ? null : p.under}
        </View>
      </View>
      <View style={styles.actions}>
        {extraBelow ? null : <View onLayout={(e) => setExtraW(e.nativeEvent.layout.width)}>{p.extra}</View>}
        <View style={styles.rest} onLayout={(e) => setRestW(e.nativeEvent.layout.width)}>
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
    </View>
    {underBelow ? <View style={styles.underRow}>{p.under}</View> : null}
    {extraBelow ? <View testID="top-extra-row" style={styles.extraRow} onLayout={(e) => setExtraW(e.nativeEvent.layout.width - 2 * HEADER_PAD.x)}>{p.extra}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tileBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  // Room under every screen's header so tabs and cards never seem to run into it (Mohamed, 21 Dec).
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: HEADER_PAD.x, paddingTop: HEADER_PAD.top, paddingBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  words: { flexShrink: 1 },
  underRow: { paddingHorizontal: HEADER_PAD.x, paddingBottom: 12 },
  // A badge under it: smaller, so the title keeps to one line and the two are no taller than the buttons.
  over: { fontSize: 17, lineHeight: 26 },
  title: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 24 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  rest: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // Same font as the title, laid out at its natural width and never shown.
  measure: { position: 'absolute', top: 0, start: 0, opacity: 0, flexShrink: 0 },
  extraRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: HEADER_PAD.x, paddingBottom: 6 },
  btn: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: 'center', borderRadius: 14, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  square: { width: MIN_TOUCH, paddingHorizontal: 0, justifyContent: 'center' },
});
