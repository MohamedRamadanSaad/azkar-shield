/**
 * The ticket's line between a dhikr and its reward (Mohamed's pick «أ. تذكرة بيضاء», 27 Dec): a bite out
 * of each side of the card and seven quiet dashes; under it «الثواب», the reward and its source.
 */
import { StyleSheet, View } from 'react-native';
import type { Palette } from '../theme';

const DASHES = [0, 1, 2, 3, 4, 5, 6];
const BITE = 12;
/** The room the line takes. */
export const SEAM = BITE * 2;

/**
 * Where the line sits, from the top of the scrolled text: at two thirds of the card above the counter, the
 * same place for every dhikr. On a short card a little higher, so the reward still shows under it. A text
 * longer than that pushes the line down below itself.
 */
export function seamAt(head: number, box: number): number {
  if (box <= 0) return 0;
  return Math.max(0, Math.round((head + box) * (box < 300 ? 0.55 : 2 / 3) - head));
}

export function TicketSeam({ palette }: { palette: Palette }) {
  const bite = { backgroundColor: palette.bg, borderColor: palette.track };
  return (
    <View testID="ticket-seam" style={styles.seam}>
      <View testID="ticket-bite" style={[styles.bite, styles.biteLeft, bite]} />
      <View testID="ticket-bite" style={[styles.bite, styles.biteRight, bite]} />
      {DASHES.map((i) => <View key={i} testID="ticket-dash" style={[styles.dash, { backgroundColor: palette.muted }]} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  seam: { height: SEAM, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: BITE + 14 },
  dash: { flex: 1, height: 2, borderRadius: 2, opacity: 0.5 },
  // The card clips what is outside it, so half of each circle is seen: a bite in the page's own colour.
  bite: { position: 'absolute', top: 0, width: BITE * 2, height: BITE * 2, borderRadius: BITE, borderWidth: 1.5 },
  biteLeft: { left: -BITE },
  biteRight: { right: -BITE },
});
