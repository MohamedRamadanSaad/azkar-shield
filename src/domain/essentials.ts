/** The essential azkar (marked with the sapphire) and helpers to list them. */
import { AZKAR } from '../data/azkar';

export const ALL_INDICES: readonly number[] = AZKAR.map((_, i) => i);
export const ESSENTIAL_INDICES: readonly number[] = AZKAR.flatMap((z, i) => (z.essential ? [i] : []));

export function visibleIndices(essentialOnly: boolean): readonly number[] {
  return essentialOnly ? ESSENTIAL_INDICES : ALL_INDICES;
}
