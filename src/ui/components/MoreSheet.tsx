/**
 * «المزيد»: a small panel that opens just above the tab bar with the pages
 * that don't fit in it (calendar, stats), laid out like the More sheet of the
 * dream platform: a three-column grid of icon tiles over a dimmed screen.
 * Tapping outside, or Android back, closes it.
 */
import { useEffect, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { FONTS, type Tokens } from '../theme';
import { ColorTile, SECTION_COLORS } from './ColorTile';

const SECTION_LOOK = SECTION_COLORS as Record<string, string | undefined>;
import { Icon, type IconName } from './Icon';

export interface MoreItem {
  key: string;
  label: string;
  icon: IconName;
  /** The section's colour: a white icon on a square of it (design ب). */
  color?: string;
  /** A coloured drawing in place of the line icon. */
  art?: ReactNode;
  /** A small label on the tile, e.g. «جديد». */
  badge?: string;
  selected: boolean;
  onPress: () => void;
}

interface Props {
  items: readonly MoreItem[];
  title: string;
  closeLabel: string;
  onClose: () => void;
  tokens: Tokens;
}

export function MoreSheet({ items, title, closeLabel, onClose, tokens: c }: Props) {
  // Three rows since «عن التطبيق» and the share tile (8 Dec): on short phones the tiles sit closer.
  const { height } = useWindowDimensions();
  const tight = height < 700;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  return (
    <View style={StyleSheet.absoluteFill} testID="more-sheet-layer">
      <Pressable testID="more-backdrop" accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={[StyleSheet.absoluteFill, styles.backdrop]} />
      <View testID="more-sheet" accessibilityViewIsModal accessibilityLabel={title} style={[styles.panel, { backgroundColor: c.card, borderColor: c.line }]}>
        {items.map((it) => (
          <Pressable
            key={it.key}
            testID={`more-${it.key}`}
            accessibilityRole="button"
            accessibilityState={{ selected: it.selected }}
            onPress={it.onPress}
            style={[styles.tile, tight && styles.tileTight, it.selected && { backgroundColor: c.accentSoft }]}
          >
            {it.art ??
              ((it.color ?? SECTION_LOOK[it.icon]) ? (
                <ColorTile icon={it.icon} color={(it.color ?? SECTION_LOOK[it.icon])!} size={34} iconSize={26} />
              ) : (
                <Icon name={it.icon} size={24} color={it.selected ? c.accent : c.muted} strokeWidth={2.1} />
              ))}
            <Text numberOfLines={2} maxFontSizeMultiplier={1.15} style={[styles.label, { color: it.selected ? c.ink : c.muted }]}>
              {it.label}
            </Text>
            {it.badge ? (
              <View testID={`more-${it.key}-badge`} style={[styles.badge, { backgroundColor: c.accent }]}>
                <Text style={[styles.badgeText, { color: c.onAccent }]}>{it.badge}</Text>
              </View>
            ) : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(14, 22, 38, 0.4)' },
  panel: {
    position: 'absolute',
    start: 12,
    end: 12,
    bottom: 12,
    borderRadius: 20,
    borderWidth: 1,
    padding: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    shadowColor: '#10241C',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  tile: { width: '33.33%', alignItems: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 6, borderRadius: 14 },
  tileTight: { paddingVertical: 8, gap: 4 },
  label: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 16, textAlign: 'center' },
  badge: { position: 'absolute', top: 6, end: 10, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1 },
  badgeText: { fontFamily: FONTS.bold, fontSize: 10 },
});
