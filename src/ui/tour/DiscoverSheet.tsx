/**
 * «اكتشف درع المسلم» (Mohamed, 1 Jan, design ج): what the app holds, each with a line about it. A press opens the thing
 * itself, and it is ticked from then on; the bar at the top says how much of the app he has opened from here.
 */
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DISCOVERIES, type Discovery } from '../../domain/tour';
import { TOUR_TEXT } from '../../i18n/tour';
import { BottomSheet } from '../components/BottomSheet';
import { ColorTile, tintOf } from '../components/ColorTile';
import { Icon, type IconName } from '../components/Icon';
import { FONTS, GOLD, nastaliq } from '../theme';
import { useUi } from '../useUi';

export interface DiscoverLook {
  readonly title: string;
  readonly icon: IconName;
  readonly color: string;
}

interface Props {
  readonly visible: boolean;
  readonly found: readonly Discovery[];
  readonly looks: Readonly<Record<Discovery, DiscoverLook>>;
  readonly onPick: (d: Discovery) => void;
  readonly onClose: () => void;
}

export function DiscoverSheet({ visible, found, looks, onPick, onClose }: Props) {
  const { tokens: c, lang, rtl, f } = useUi();
  const w = TOUR_TEXT[lang];
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} testID="discover-sheet" maxHeight="86%">
      <View style={styles.head}>
        <Text accessibilityRole="header" style={[styles.title, { color: c.ink }, nastaliq(lang, 18)]}>{w.discover}</Text>
        <Text testID="discover-count" style={[styles.count, { color: c.muted }]}>{w.of(f.num(found.length), f.num(DISCOVERIES.length))}</Text>
      </View>
      <View style={[styles.bar, { backgroundColor: c.line }]}>
        <View testID="discover-bar" style={[styles.fill, { width: `${(found.length / DISCOVERIES.length) * 100}%` }]} />
      </View>
      <ScrollView testID="discover-list" contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {DISCOVERIES.map((d) => {
          const done = found.includes(d);
          return (
            <Pressable
              key={d}
              testID={`discover-${d}`}
              accessibilityRole="button"
              accessibilityLabel={`${looks[d].title}${done ? `. ${w.found}` : ''}. ${w.items[d]}`}
              onPress={() => onPick(d)}
              style={({ pressed }) => [styles.item, { backgroundColor: c.card }, pressed && styles.pressed]}
            >
              <ColorTile icon={looks[d].icon} color={looks[d].color} size={40} iconSize={21} background={tintOf(looks[d].color, c.mode === 'dark')} />
              {/* Urdu's letters rise and fall past their line: a little air between the name and its line. */}
              <View style={[styles.words, lang === 'ur' && styles.urdu]}>
                <Text style={[styles.name, { color: c.ink }, nastaliq(lang, 15)]}>{looks[d].title}</Text>
                <Text style={[styles.line, { color: c.muted }, nastaliq(lang, 13)]}>{w.items[d]}</Text>
              </View>
              <View testID={done ? `discover-${d}-found` : undefined} style={[styles.tick, done ? styles.ticked : { borderColor: c.line }]}>
                {done ? <Icon name="check" size={15} color="#FFFFFF" strokeWidth={3} /> : null}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  title: { flex: 1, fontFamily: FONTS.bold, fontSize: 18, lineHeight: 30 },
  count: { fontFamily: FONTS.medium, fontSize: 13.5, lineHeight: 22 },
  bar: { height: 5, borderRadius: 3, overflow: 'hidden', marginHorizontal: 4 },
  fill: { height: 5, borderRadius: 3, backgroundColor: GOLD.deep },
  list: { gap: 8, paddingTop: 4, paddingBottom: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16 },
  pressed: { opacity: 0.85 },
  words: { flex: 1, minWidth: 0 },
  urdu: { gap: 8 },
  name: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24 },
  line: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
  tick: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  ticked: { backgroundColor: '#1E8A5A', borderColor: '#1E8A5A' },
});
