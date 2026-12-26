/**
 * Calculation method: the conventions differ only in Fajr and Isha, so each
 * row shows its angles (or Isha's fixed time after Maghrib).
 */
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { METHODS } from '../../domain/prayerTimes';
import { isRtl, type CalcMethod, type Lang } from '../../domain/types';
import type { Strings } from '../../i18n/strings';
import { BottomSheet } from './BottomSheet';
import { FONTS, MIN_TOUCH, type Tokens } from '../theme';

interface Props {
  visible: boolean;
  value: CalcMethod;
  onPick: (m: CalcMethod) => void;
  onClose: () => void;
  tokens: Tokens;
  t: Strings;
  lang: Lang;
}

export function MethodPicker({ visible, value, onPick, onClose, tokens: c, t, lang }: Props) {
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={isRtl(lang)} maxHeight="85%" testID="method-picker">
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{t.settings.methodPick}</Text>
        <Pressable testID="method-close" accessibilityRole="button" accessibilityLabel={t.common.close} onPress={onClose} style={styles.close}>
          <Text style={[styles.closeText, { color: c.accent }]}>{t.common.close}</Text>
        </Pressable>
      </View>
      <Text style={[styles.note, { color: c.muted }]}>{t.settings.methodNote}</Text>
      <ScrollView style={styles.list} accessibilityRole="radiogroup">
        {METHODS.map((m) => {
          const selected = m.id === value;
          return (
            <Pressable
              key={m.id}
              testID={`method-${m.id}`}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onPick(m.id)}
              style={[styles.item, selected && { backgroundColor: c.accent }]}
            >
              <Text style={[styles.itemText, { color: selected ? c.onAccent : c.ink }, selected && styles.itemTextOn]}>{t.methodsLong[m.id]}</Text>
              <Text style={[styles.itemHint, { color: selected ? c.onAccent : c.muted }]}>{t.settings.methodAngles(m.fajr, m.isha, m.ishaMinutes)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: FONTS.bold, fontSize: 18, flexShrink: 1 },
  close: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 8 },
  closeText: { fontFamily: FONTS.semibold, fontSize: 14 },
  note: { fontFamily: FONTS.regular, fontSize: 13 },
  list: { flexGrow: 0 },
  item: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, gap: 2 },
  itemText: { fontFamily: FONTS.regular, fontSize: 15 },
  itemTextOn: { fontFamily: FONTS.semibold },
  itemHint: { fontFamily: FONTS.regular, fontSize: 12 },
});
