/** The gem of the essential azkar as a mark to switch: full when the dhikr is one of them, its outline alone when it is not (Mohamed, 31 Dec). */
import Svg, { Path } from 'react-native-svg';
import { GEM_OUTLINE } from '../../data/icons';
import { Sapphire } from './Sapphire';

export function Gem({ full, size, ink, id }: { full: boolean; size: number; /** The outline's colour when empty. */ ink: string; id: string }) {
  if (full) return <Sapphire size={size} radiant={false} solid idPrefix={id} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={GEM_OUTLINE} fill="none" stroke={ink} strokeWidth={1.7} strokeLinejoin="round" />
    </Svg>
  );
}
