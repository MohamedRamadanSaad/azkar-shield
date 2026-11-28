/**
 * One slim row of dots, one per dhikr in the list: lit when done, a longer
 * dot for the current one, and a sapphire tint on essential azkar not yet
 * done. It replaces the two rows of medallions above the card to leave the
 * card more room; the full medallions still show on the completion card.
 */
import { StyleSheet, View } from 'react-native';
import { SAPPHIRE } from '../../data/icons';
import type { Palette } from '../theme';

interface Props {
  lit: readonly boolean[];
  /** Which azkar the list holds, in order. */
  indices: readonly number[];
  currentIndex: number;
  /** Which azkar are essential (by index in the full list). */
  essential: (index: number) => boolean;
  palette: Palette;
  /** Width the row may use. */
  available: number;
  a11yLabel: string;
  testID?: string;
}

/** The current dot is this many times as long as the others. */
const CURRENT_STRETCH = 2.6;

export function dotLayout(count: number, available: number) {
  // Narrow rows close the gaps first, so the dots never shrink below 3 px.
  let gap = count > 20 ? 2 : count > 10 ? 4 : 6;
  const fit = (g: number) => (available - g * (count - 1)) / (count - 1 + CURRENT_STRETCH);
  while (gap > 1 && fit(gap) < 3.5) gap -= 1;
  const size = Math.max(3, Math.min(14, Math.floor(fit(gap) * 10) / 10));
  const height = count > 20 ? 7 : 10;
  return { gap, size, height };
}

export function ProgressDots({ lit, indices, currentIndex, essential, palette, available, a11yLabel, testID = 'progress-dots' }: Props) {
  const { gap, size, height } = dotLayout(indices.length, available);
  return (
    <View testID={testID} accessible accessibilityRole="progressbar" accessibilityLabel={a11yLabel} style={[styles.row, { gap }]}>
      {indices.map((i) => {
        const current = i === currentIndex;
        const done = lit[i];
        const color = current ? palette.chipInk : done ? palette.accent : essential(i) ? SAPPHIRE.glow : palette.track;
        return (
          <View
            key={i}
            testID={`dot-${i}`}
            accessibilityState={{ checked: done }}
            style={{ width: current ? Math.round(size * CURRENT_STRETCH) : size, height, borderRadius: height / 2, backgroundColor: color }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexShrink: 1 },
});
