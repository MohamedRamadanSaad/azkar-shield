/** Grid of medallions — one per zikr — that light up as they are said. */
import { StyleSheet, View } from 'react-native';
import { AZKAR } from '../../data/azkar';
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
  /** Show only these azkar (e.g. the essentials); defaults to all. */
  indices?: readonly number[];
  /** Spoken summary, e.g. «أُنجز ٥ من ٣٢ ذكرًا». */
  a11yLabel: (done: number, total: number) => string;
  essentialHint?: string;
  /** Let the sapphires spin and shine in turn. */
  sparkle?: boolean;
  testID?: string;
}

export function MedallionBoard({ lit, kind, palette, columns, size, gap = 4, currentIndex, indices, a11yLabel, essentialHint, sparkle = false, testID }: Props) {
  const shown = indices ?? AZKAR.map((_, i) => i);
  const done = shown.filter((i) => lit[i]).length;
  const gems = shown.filter((i) => AZKAR[i].essential);
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={a11yLabel(done, shown.length)}
      style={[styles.grid, { gap, rowGap: gap + Math.round(size * 0.3), maxWidth: columns * size + (columns - 1) * gap, paddingTop: Math.round(size * 0.3) }]}
    >
      {shown.map((i) => {
        const z = AZKAR[i];
        return (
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
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignSelf: 'center' },
});
