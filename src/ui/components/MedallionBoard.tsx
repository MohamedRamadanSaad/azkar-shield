/** Grid of medallions — one per zikr — that light up as they are said. */
import { Pressable, StyleSheet, View } from 'react-native';
import { AZKAR } from '../../data/azkar';
import type { Zikr } from '../../domain/types';
import type { SessionKind } from '../../domain/types';
import type { Palette } from '../theme';
import { Medallion } from './Medallion';

interface Props {
  lit: readonly boolean[];
  kind: SessionKind;
  palette: Palette;
  columns: number;
  size: number;
  gap?: number;
  currentIndex?: number;
  /** The user's azkar (their essentials marked); defaults to the book's. */
  azkar?: readonly Zikr[];
  /** Show only these azkar (e.g. the essentials); defaults to all. */
  indices?: readonly number[];
  /** Spoken summary, e.g. «أُنجز ٥ من ٣٢ ذكرًا». */
  a11yLabel: (done: number, total: number) => string;
  essentialHint?: string;
  /** Let the sapphires spin and shine in turn. */
  sparkle?: boolean;
  /** Width the board may use (dp): medals shrink so `columns` always fit in one row each. */
  available?: number;
  testID?: string;
  /** Each medal opens its own zikr (home, 8 Dec); without it the board is one picture. */
  onPressMedal?: (index: number) => void;
  /** Spoken name of a medal's button, e.g. «افتح ذكر آية الكرسي». */
  medalLabel?: (index: number) => string;
}

/** The medal size that fits `columns` in `available` width (never larger than `size`, never under 12). */
export function fitMedal(size: number, columns: number, gap: number, available?: number): number {
  if (!available || available <= 0) return size;
  return Math.max(12, Math.min(size, Math.floor((available - (columns - 1) * gap) / columns)));
}

export function MedallionBoard({ lit, kind, palette, columns, size: wanted, gap = 4, currentIndex, indices, a11yLabel, essentialHint, sparkle = false, available, azkar = AZKAR, testID, onPressMedal, medalLabel }: Props) {
  const size = fitMedal(wanted, columns, gap, available);
  const shown = indices ?? AZKAR.map((_, i) => i);
  const done = shown.filter((i) => lit[i]).length;
  const gems = shown.filter((i) => azkar[i].essential);
  return (
    <View
      testID={testID}
      accessible={!onPressMedal}
      accessibilityLabel={a11yLabel(done, shown.length)}
      style={[styles.grid, { gap, rowGap: gap + Math.round(size * 0.3), maxWidth: columns * size + (columns - 1) * gap, paddingTop: Math.round(size * 0.3) }]}
    >
      {shown.map((i) => {
        const z = azkar[i];
        const medal = (
          <Medallion
            key={z.id}
            testID={`medal-${i}`}
            icon={z.icon}
            essential={z.essential}
            kind={kind}
            lit={lit[i] ?? false}
            palette={palette}
            size={size}
            current={i === currentIndex}
            hint={essentialHint}
            sparkleOffset={sparkle && z.essential ? gems.indexOf(i) / Math.max(1, gems.length) : undefined}
          />
        );
        if (!onPressMedal) return medal;
        // The touch area reaches into the gaps around the medal, so small medals stay easy to hit.
        return (
          <Pressable key={z.id} testID={`medal-press-${i}`} accessibilityRole="button" accessibilityLabel={medalLabel?.(i)} onPress={() => onPressMedal(i)} hitSlop={Math.max(4, Math.round((44 - size) / 2))}>
            {medal}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignSelf: 'center' },
});
