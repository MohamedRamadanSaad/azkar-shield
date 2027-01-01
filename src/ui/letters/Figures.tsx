/** «عدد مرات الفتح ومتوسط القراءة» (Mohamed, 1 Jan): an eye with the number, and a clock with the time it is read on average. */
import { StyleSheet, Text, View } from 'react-native';
import type { Letter } from '../../domain/letters';
import { minSec } from '../../i18n/format';
import { Icon } from '../components/Icon';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { useLetters } from './useLetters';

export function Figures({ letter: l, color, most, testID }: { letter: Letter; color: string; most?: number; testID: string }) {
  const { f } = useUi();
  const { w } = useLetters('no');
  if (!l.opens && !l.avg) return null;
  const text = (x: string) => <Text maxFontSizeMultiplier={most} style={[styles.text, { color }]}>{x}</Text>;
  return (
    <View testID={testID} style={styles.row}>
      {l.opens ? <View accessible accessibilityLabel={w.opens(f.num(l.opens))} style={styles.one}><Icon name="eye" size={16} color={color} />{text(f.num(l.opens))}</View> : null}
      {l.avg ? <View style={styles.one}><Icon name="clock" size={15} color={color} />{text(w.average(minSec(l.avg, f.num)))}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 2 },
  one: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  text: { fontFamily: FONTS.medium, fontSize: 13.5, lineHeight: 22 },
});
