/** Grid of medallions — one per zikr — that light up as they are said. */
import { StyleSheet, View } from 'react-native';
import { AZKAR } from '../../data/azkar';
import { toArabicDigits } from '../../domain/arabic';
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
  testID?: string;
}

export function MedallionBoard({ lit, kind, palette, columns, size, gap = 4, currentIndex, indices, testID }: Props) {
  const shown = indices ?? AZKAR.map((_, i) => i);
  const done = shown.filter((i) => lit[i]).length;
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={`أُنجز ${toArabicDigits(done)} من ${toArabicDigits(shown.length)} ذكرًا`}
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
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignSelf: 'center' },
});
