/**
 * «المزيد»: a small panel that opens just above the tab bar with the pages
 * that don't fit in it (calendar, stats), laid out like the More sheet of the
 * dream platform: a three-column grid of icon tiles over a dimmed screen.
 * Tapping outside, or Android back, closes it.
 */
import { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { FONTS, type Tokens } from '../theme';
import { Icon, type IconName } from './Icon';

export interface MoreItem {
  key: string;
  label: string;
  icon: IconName;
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
            style={[styles.tile, it.selected && { backgroundColor: c.accentSoft }]}
          >
            <Icon name={it.icon} size={24} color={it.selected ? c.accent : c.muted} strokeWidth={it.selected ? 2.3 : 1.9} />
            <Text numberOfLines={2} style={[styles.label, { color: it.selected ? c.ink : c.muted }]}>
              {it.label}
            </Text>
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
  label: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 16, textAlign: 'center' },
});
