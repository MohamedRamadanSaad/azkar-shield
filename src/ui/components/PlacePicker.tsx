/**
 * Manual location: search a Riyadh district, a Saudi city or an Egyptian city
 * (Arabic or English). Picking a place also picks its calculation method.
 */
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { placeName, searchPlaces, type Place, type PlaceGroup } from '../../data/places';
import type { Lang } from '../../domain/types';
import type { Strings } from '../../i18n/strings';
import { FONTS, MIN_TOUCH, type Tokens } from '../theme';

const GROUPS: readonly PlaceGroup[] = ['riyadh', 'saudi', 'egypt'];

interface Props {
  visible: boolean;
  selectedId?: string;
  onPick: (place: Place) => void;
  onUseGps: () => void;
  onClose: () => void;
  tokens: Tokens;
  t: Strings;
  lang: Lang;
}

export function PlacePicker({ visible, selectedId, onPick, onUseGps, onClose, tokens: c, t, lang }: Props) {
  const [query, setQuery] = useState('');
  const results = useMemo(() => searchPlaces(query), [query]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: c.bg, direction: lang === 'ar' ? 'rtl' : 'ltr' }]} testID="place-picker">
          <View style={styles.header}>
            <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{t.places.title}</Text>
            <Pressable testID="place-close" accessibilityRole="button" accessibilityLabel={t.common.close} onPress={onClose} style={styles.close}>
              <Text style={[styles.closeText, { color: c.accent }]}>{t.common.close}</Text>
            </Pressable>
          </View>
          <TextInput
            testID="place-search"
            value={query}
            onChangeText={setQuery}
            placeholder={t.places.search}
            placeholderTextColor={c.muted}
            style={[styles.search, { backgroundColor: c.card, color: c.ink }]}
            accessibilityLabel={t.places.searchA11y}
          />
          <Pressable testID="place-gps" accessibilityRole="button" onPress={onUseGps} style={[styles.gps, { borderColor: c.accent }]}>
            <Text style={[styles.gpsText, { color: c.accent }]}>{t.places.useGps}</Text>
          </Pressable>
          <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
            {results.length === 0 ? <Text testID="place-empty" style={[styles.empty, { color: c.muted }]}>{t.places.empty}</Text> : null}
            {GROUPS.map((g) => {
              const items = results.filter((p) => p.group === g);
              if (items.length === 0) return null;
              return (
                <View key={g}>
                  <Text style={[styles.group, { color: c.muted }]}>{t.places.groups[g]}</Text>
                  {items.map((p) => {
                    const selected = p.id === selectedId;
                    return (
                      <Pressable
                        key={p.id}
                        testID={`place-${p.id}`}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        onPress={() => onPick(p)}
                        style={[styles.item, selected && { backgroundColor: c.accent }]}
                      >
                        <Text style={[styles.itemText, { color: selected ? c.onAccent : c.ink }, selected && styles.itemTextOn]}>{placeName(p, lang)}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, maxHeight: '85%', gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: FONTS.bold, fontSize: 18 },
  close: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 8 },
  closeText: { fontFamily: FONTS.semibold, fontSize: 14 },
  search: { fontFamily: FONTS.regular, fontSize: 15, borderRadius: 14, paddingHorizontal: 14, minHeight: MIN_TOUCH },
  gps: { minHeight: MIN_TOUCH, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  gpsText: { fontFamily: FONTS.semibold, fontSize: 14 },
  list: { flexGrow: 0 },
  group: { fontFamily: FONTS.semibold, fontSize: 13, marginTop: 10, marginBottom: 4 },
  item: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12 },
  itemText: { fontFamily: FONTS.regular, fontSize: 15 },
  itemTextOn: { fontFamily: FONTS.semibold },
  empty: { fontFamily: FONTS.regular, fontSize: 14, textAlign: 'center', marginTop: 16 },
});
