/**
 * «تحديث متاح» (Mohamed, 16 Dec): a calm notice at the top of home when Google Play offers this
 * phone a newer build. «حدّث الآن» opens Play's own update; the cross hides it until the next
 * build. A forced update (update.json's minBuild) shows its full screen instead.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';
import { Icon } from './Icon';

interface Props {
  readonly onUpdate: () => void;
  readonly onClose: () => void;
}

export function UpdateBanner({ onUpdate, onClose }: Props) {
  const { t, tokens: c } = useUi();
  const dark = c.mode === 'dark';
  const bg = dark ? '#12291F' : '#E8F5EC';
  const ink = dark ? '#CDEBD7' : '#14532D';
  // Two rows, so the words keep their width on the smallest phones and in long languages:
  // the notice and its cross, then «حدِّث الآن» across the card.
  return (
    <View testID="update-banner" style={[styles.wrap, { backgroundColor: bg, borderColor: dark ? '#2E6B4A' : '#86C69E' }]}>
      <View style={styles.row}>
        <View style={[styles.mark, { backgroundColor: dark ? '#1F4D36' : '#C9EBD4' }]}>
          <Icon name="down" size={18} color={ink} strokeWidth={2.4} />
        </View>
        <View style={styles.grow}>
          <Text style={[styles.title, { color: ink }]}>{t.update.available}</Text>
          <Text style={[styles.detail, { color: ink }]}>{t.update.availableHint}</Text>
        </View>
        <Pressable testID="update-banner-close" accessibilityRole="button" accessibilityLabel={t.update.later} onPress={onClose} hitSlop={8} style={styles.close}>
          <Icon name="close" size={16} color={ink} />
        </Pressable>
      </View>
      <Pressable testID="update-banner-go" accessibilityRole="button" onPress={onUpdate} style={[styles.go, { backgroundColor: dark ? '#3FA36B' : '#1F7A4A' }]}>
        <Text style={styles.goText}>{t.update.now}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8, borderWidth: 1.5, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1, minWidth: 0 },
  title: { fontFamily: FONTS.bold, fontSize: 14.5, lineHeight: 22 },
  detail: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 18 },
  go: { minHeight: MIN_TOUCH, borderRadius: 14, paddingHorizontal: 12, justifyContent: 'center' },
  goText: { fontFamily: FONTS.bold, fontSize: 13.5, color: '#FFFFFF', textAlign: 'center' },
  close: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
});
