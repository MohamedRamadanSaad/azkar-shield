/**
 * The ticket's line between a dhikr and its reward (Mohamed's pick «ج. وسام على الخط», 27 Dec): a bite
 * out of each side of the card, a few dashes, and the dhikr's own medal in the middle; the reward and
 * its source are read under it, centred.
 */
import { StyleSheet, Text, View } from 'react-native';
import type { IconKey, SessionKind } from '../../domain/types';
import { FONTS, nastaliq, type Palette } from '../theme';
import { Medallion } from './Medallion';

const DASHES = [0, 1, 2];
const BITE = 12;

/**
 * Where the line sits, from the top of the scrolled text: at two thirds of the card above the counter, the
 * same place for every dhikr. On a short card a little higher, so the reward still shows under it. A text
 * longer than that pushes the line down below itself.
 */
export function seamAt(head: number, box: number): number {
  if (box <= 0) return 0;
  return Math.max(0, Math.round((head + box) * (box < 300 ? 0.55 : 2 / 3) - head));
}

export function TicketSeam({ icon, kind, palette, size = 54, label }: { icon: IconKey; kind: SessionKind; palette: Palette; size?: number; label: string }) {
  const dashes = (
    <View style={styles.dashes}>
      {DASHES.map((i) => <View key={i} style={[styles.dash, { backgroundColor: palette.muted }]} />)}
    </View>
  );
  const bite = { backgroundColor: palette.bg, borderColor: palette.track };
  return (
    <View testID="ticket-seam" style={[styles.seam, { height: size }]}>
      <View testID="ticket-bite" style={[styles.bite, styles.biteLeft, bite, { top: size / 2 - BITE }]} />
      <View testID="ticket-bite" style={[styles.bite, styles.biteRight, bite, { top: size / 2 - BITE }]} />
      {dashes}
      <View accessible accessibilityLabel={label}>
        <Medallion testID="ticket-medal" icon={icon} kind={kind} lit palette={palette} size={size} />
      </View>
      {dashes}
    </View>
  );
}

export function TicketReward({ text, source, palette, lang }: { text: string; source: string; palette: Palette; lang: string }) {
  return (
    <>
      <Text testID="virtue-text" style={[styles.text, { color: palette.ink }, nastaliq(lang, 15)]}>{text}</Text>
      <Text testID="virtue-source" style={[styles.source, { color: palette.muted }]}>{source}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  seam: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: BITE + 14 },
  dashes: { flex: 1, flexDirection: 'row', gap: 14 },
  dash: { flex: 1, height: 2, borderRadius: 2, opacity: 0.5 },
  // The card clips what is outside it, so half of each circle is seen: a bite in the page's own colour.
  bite: { position: 'absolute', width: BITE * 2, height: BITE * 2, borderRadius: BITE, borderWidth: 1.5 },
  biteLeft: { left: -BITE },
  biteRight: { right: -BITE },
  text: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 26, textAlign: 'center' },
  source: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20, textAlign: 'center' },
});
