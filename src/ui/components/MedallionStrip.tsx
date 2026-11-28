/**
 * One row of the azkar medallions (their badges), showing the stretch of the
 * list around the current dhikr. It fits as many as the width allows, so the
 * row never scrolls or wraps; tapping a medallion opens that dhikr.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import { MIN_TOUCH } from '../theme';
import { AZKAR } from '../../data/azkar';
import type { SessionKind } from '../../domain/types';
import type { Palette } from '../theme';
import { Medallion } from './Medallion';

interface Props {
  lit: readonly boolean[];
  /** Which azkar the list holds, in order. */
  indices: readonly number[];
  currentIndex: number;
  kind: SessionKind;
  palette: Palette;
  /** Width the row may use. */
  available: number;
  size: number;
  gap: number;
  essentialHint: string;
  a11yLabel: string;
  /** Spoken name of a medallion, for its button. */
  itemLabel: (position: number) => string;
  onPick: (position: number) => void;
  testID?: string;
}

/** Which stretch of the list fits: as many as the width holds, the current one near the middle. */
export function stripWindow(count: number, position: number, available: number, size: number, gap: number) {
  const fits = Math.max(1, Math.floor((available + gap) / (size + gap)));
  const shown = Math.min(count, fits);
  const start = Math.max(0, Math.min(count - shown, position - Math.floor(shown / 2)));
  return { start, shown };
}

export function MedallionStrip({ lit, indices, currentIndex, kind, palette, available, size, gap, essentialHint, a11yLabel, itemLabel, onPick, testID = 'mosaic' }: Props) {
  const position = Math.max(0, indices.indexOf(currentIndex));
  // Each medallion sits in a full touch-size cell, so it is easy to tap.
  const cell = Math.max(MIN_TOUCH, size);
  const { start, shown } = stripWindow(indices.length, position, available, cell, gap);
  return (
    <View testID={testID} accessibilityLabel={a11yLabel} style={[styles.row, { gap }]}>
      {indices.slice(start, start + shown).map((i, k) => {
        const current = i === currentIndex;
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={itemLabel(start + k)}
            accessibilityState={{ selected: current }}
            onPress={() => onPick(start + k)}
            style={[styles.cell, { width: cell, height: cell }]}
          >
            <Medallion
              testID={`medal-${i}`}
              icon={AZKAR[i].icon}
              kind={kind}
              lit={lit[i]}
              current={current}
              essential={AZKAR[i].essential}
              hint={essentialHint}
              palette={palette}
              size={size}
              sparkleOffset={(i % 8) / 8}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  cell: { alignItems: 'center', justifyContent: 'center' },
});
