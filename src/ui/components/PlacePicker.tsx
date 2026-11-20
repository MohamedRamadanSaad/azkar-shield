/**
 * Manual location: search a Riyadh district, a Saudi city or an Egyptian city.
 * Picking a place also picks its calculation method.
 */
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PLACE_GROUP_NAMES, searchPlaces, type Place, type PlaceGroup } from '../../data/places';
import { FONTS, MIN_TOUCH, PALETTES } from '../theme';

const P = PALETTES.m;
const GROUPS: readonly PlaceGroup[] = ['riyadh', 'saudi', 'egypt'];

interface Props {
  visible: boolean;
  selectedId?: string;
  onPick: (place: Place) => void;
  onUseGps: () => void;
  onClose: () => void;
}

export function PlacePicker({ visible, selectedId, onPick, onUseGps, onClose }: Props) {
  const [query, setQuery] = useState('');
  const results = useMemo(() => searchPlaces(query), [query]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
      <View style={styles.backdrop}>
        <View style={styles.sheet} testID="place-picker">
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>اختر المدينة أو الحي</Text>
            <Pressable testID="place-close" accessibilityRole="button" accessibilityLabel="إغلاق" onPress={onClose} style={styles.close}>
              <Text style={styles.closeText}>إغلاق</Text>
            </Pressable>
          </View>
          <TextInput
            testID="place-search"
            value={query}
            onChangeText={setQuery}
            placeholder="ابحث: إشبيلية، جدة، القاهرة…"
            placeholderTextColor={P.muted}
            style={styles.search}
            accessibilityLabel="بحث عن مدينة أو حي"
          />
          <Pressable testID="place-gps" accessibilityRole="button" onPress={onUseGps} style={styles.gps}>
            <Text style={styles.gpsText}>استخدم موقعي الحالي (GPS)</Text>
          </Pressable>
          <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
            {results.length === 0 ? <Text testID="place-empty" style={styles.empty}>لا توجد نتائج</Text> : null}
            {GROUPS.map((g) => {
              const items = results.filter((p) => p.group === g);
              if (items.length === 0) return null;
              return (
                <View key={g}>
                  <Text style={styles.group}>{PLACE_GROUP_NAMES[g]}</Text>
                  {items.map((p) => {
                    const selected = p.id === selectedId;
                    return (
                      <Pressable
                        key={p.id}
                        testID={`place-${p.id}`}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        onPress={() => onPick(p)}
                        style={[styles.item, selected && styles.itemOn]}
                      >
                        <Text style={[styles.itemText, selected && styles.itemTextOn]}>{p.name}</Text>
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
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: P.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, maxHeight: '85%', gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: FONTS.bold, fontSize: 18, color: P.ink },
  close: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 8 },
  closeText: { fontFamily: FONTS.semibold, fontSize: 14, color: P.accent },
  search: { fontFamily: FONTS.regular, fontSize: 15, backgroundColor: P.card, borderRadius: 14, paddingHorizontal: 14, minHeight: MIN_TOUCH, color: P.ink, textAlign: 'right' },
  gps: { minHeight: MIN_TOUCH, borderRadius: 14, borderWidth: 1, borderColor: P.accent, alignItems: 'center', justifyContent: 'center' },
  gpsText: { fontFamily: FONTS.semibold, fontSize: 14, color: P.accent },
  list: { flexGrow: 0 },
  group: { fontFamily: FONTS.semibold, fontSize: 13, color: P.muted, marginTop: 10, marginBottom: 4 },
  item: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12 },
  itemOn: { backgroundColor: P.accent },
  itemText: { fontFamily: FONTS.regular, fontSize: 15, color: P.ink },
  itemTextOn: { color: P.onAccent, fontFamily: FONTS.semibold },
  empty: { fontFamily: FONTS.regular, fontSize: 14, color: P.muted, textAlign: 'center', marginTop: 16 },
});
