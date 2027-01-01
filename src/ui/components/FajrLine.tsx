/** The gold line with «أذان الفجر» in its middle: between the voices of every prayer and the adhans that are Fajr's alone (Mohamed, 1 Jan). */
import { StyleSheet, Text, View } from 'react-native';
import { FAJR_SECTION } from '../../data/muezzins';
import { FONTS, GOLD } from '../theme';
import { useUi } from '../useUi';
import { Icon } from './Icon';

export function FajrLine({ testID }: { testID: string }) {
  const { lang, tokens: c } = useUi();
  const name = FAJR_SECTION.title[lang];
  // A darker gold on the light page, where the bright one is hard to read.
  const gold = c.mode === 'dark' ? GOLD.base : GOLD.deep;
  return (
    <View testID={testID} style={styles.line} accessible accessibilityRole="header" accessibilityLabel={name}>
      <View style={[styles.rule, { backgroundColor: gold }]} />
      <View style={[styles.knot, { borderColor: gold, backgroundColor: c.card }]}>
        <Icon name="moonStars" size={15} color={gold} strokeWidth={2} />
        <Text style={[styles.name, { color: c.ink }]}>{name}</Text>
      </View>
      <View style={[styles.rule, { backgroundColor: gold }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, marginBottom: 2, paddingHorizontal: 6 },
  rule: { flex: 1, height: 1.5, borderRadius: 1, opacity: 0.7 },
  knot: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 3, minHeight: 30, borderRadius: 18, borderWidth: 1.5 },
  name: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 14, lineHeight: 22 },
});
