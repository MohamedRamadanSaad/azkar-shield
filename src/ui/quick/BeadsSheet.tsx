/** «ذكر من الحصن»: the dhikr he chooses opens on the misbaha with the count the book gives it (Mohamed, 30 Dec). */
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { hisnTitle } from '../../data/hisnI18n';
import { findBeads, flipPin, MAX_PINS, type BeadsDhikr } from '../../domain/beads';
import { bookLine } from '../../domain/dhikrBlocks';
import { useApp } from '../../state/AppState';
import { plainName } from '../../domain/quick';
import { QUICK_TEXT } from '../../i18n/quick';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useScreenSize } from '../useScreen';
import { useUi } from '../useUi';

/** The star of what he keeps, as in Hisn. */
const PIN = '#E0A106';

export function BeadsSheet({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (d: BeadsDhikr) => void }) {
  const { tokens: c, rtl } = useUi();
  const { height } = useScreenSize();
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} testID="beads-sheet" gap={0}>
      <View style={{ height: Math.round(height * 0.76) }}>{visible ? <Body onClose={onClose} onPick={onPick} /> : null}</View>
    </BottomSheet>
  );
}

function Body({ onClose, onPick }: { onClose: () => void; onPick: (d: BeadsDhikr) => void }) {
  const { t, f, tokens: c, lang } = useUi();
  const { settings, updateSettings } = useApp();
  const pins = settings.beadsPins;
  const [full, setFull] = useState(false);
  const w = QUICK_TEXT[lang];
  const flip = (key: string) => {
    setFull(!pins.includes(key) && pins.length >= MAX_PINS);
    updateSettings((s) => ({ ...s, beadsPins: flipPin(s.beadsPins, key) }));
  };
  const [query, setQuery] = useState('');
  const list = useMemo(() => findBeads(query), [query]);
  return (
    <>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{w.beads}</Text>
        <Pressable testID="beads-close" accessibilityRole="button" accessibilityLabel={t.common.close} onPress={onClose} style={[styles.close, { backgroundColor: c.card }]}>
          <Icon name="close" size={22} color={c.ink} />
        </Pressable>
      </View>
      <Text style={[styles.sub, { color: c.muted }]}>{w.beadsSub}</Text>
      <View style={styles.pins}>
        <Icon name="star" size={16} color={PIN} fill={PIN} />
        <Text testID="beads-pins" accessibilityLiveRegion="polite" style={[styles.pinsText, { color: full ? c.accent : c.muted }]}>{full ? w.pinsFull : w.pins(f.num(pins.length), f.num(MAX_PINS))}</Text>
      </View>
      <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
        <Icon name="search" size={20} color={c.muted} />
        <TextInput testID="beads-search" value={query} onChangeText={setQuery} placeholder={w.beadsSearch} placeholderTextColor={c.muted} accessibilityLabel={w.beadsSearch} style={[styles.input, { color: c.ink }]} />
      </View>
      <FlatList
        testID="beads-list"
        data={list}
        keyExtractor={(d) => d.key}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        style={styles.fill}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={[styles.none, { color: c.muted }]}>{w.none}</Text>}
        extraData={pins}
        renderItem={({ item: d }) => (
          <View style={[styles.row, { backgroundColor: c.card }]}>
          <Pressable testID={`beads-${d.key}`} accessibilityRole="button" accessibilityLabel={`${d.text}. ${f.times(d.count)}`} onPress={() => onPick(d)} style={({ pressed }) => [styles.open, pressed && styles.pressed]}>
            <View style={styles.words}>
              <Text testID="beads-arabic" numberOfLines={3} style={[styles.dhikr, { color: c.ink }]}>{bookLine(d.text)}</Text>
              <Text testID="beads-arabic" style={[styles.from, { color: c.muted }]}>{plainName(hisnTitle(d.chapter, lang))}</Text>
            </View>
            <View style={[styles.count, { backgroundColor: c.accentSoft }]}>
              <Text style={[styles.countText, { color: c.accent }]}>{f.num(d.count)}</Text>
            </View>
          </Pressable>
            <Pressable testID={`beads-pin-${d.key}`} accessibilityRole="button" accessibilityState={{ selected: pins.includes(d.key) }} accessibilityLabel={pins.includes(d.key) ? w.unpin : w.pin} onPress={() => flip(d.key)} style={styles.star}>
              <Icon name="star" size={24} color={pins.includes(d.key) ? PIN : c.muted} fill={pins.includes(d.key) ? PIN : 'none'} strokeWidth={1.8} />
            </Pressable>
          </View>
        )}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, fontFamily: FONTS.bold, fontSize: 19, lineHeight: 31 },
  close: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  sub: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 23, paddingTop: 4 },
  search: { minHeight: 50, marginTop: 12, borderRadius: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  input: { flex: 1, minWidth: 0, minHeight: 48, padding: 0, fontFamily: FONTS.regular, fontSize: 15 },
  list: { gap: 8, paddingTop: 12, paddingBottom: 12 },
  none: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 26, textAlign: 'center', padding: 24 },
  pins: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingTop: 6 },
  pinsText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 13.5, lineHeight: 22 },
  row: { borderRadius: 18, flexDirection: 'row', alignItems: 'center' },
  open: { flex: 1, minWidth: 0, minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 },
  star: { width: MIN_TOUCH, minHeight: 70, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  words: { flex: 1, minWidth: 0 },
  dhikr: { fontFamily: FONTS.quran, fontSize: 19, lineHeight: 35, writingDirection: 'rtl' },
  from: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 20 },
  count: { minWidth: 52, height: 38, borderRadius: 19, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: FONTS.bold, fontSize: 16 },
});
