/**
 * Star medallion with the zikr's reward icon. Lit = gold with a glow.
 * Essential azkar carry a blue sapphire on top that shines once said.
 */
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { STAR_PATH, iconPath } from '../../data/icons';
import type { IconKey, SessionKind } from '../../domain/types';
import { GOLD, type Palette } from '../theme';
import { Sapphire } from './Sapphire';

interface Props {
  icon: IconKey;
  kind: SessionKind;
  lit: boolean;
  palette: Palette;
  size?: number;
  current?: boolean;
  essential?: boolean;
  /** Spoken hint for essential azkar (localized). */
  hint?: string;
  /** Position in the shared gem sparkle cycle. */
  sparkleOffset?: number;
  testID?: string;
}

export function Medallion({ icon, kind, lit, palette, size = 36, current = false, essential = false, hint, sparkleOffset, testID }: Props) {
  const off = palette.medalOff;
  const gem = Math.max(9, Math.round(size * 0.42));
  return (
    <View
      testID={testID}
      accessibilityState={{ checked: lit }}
      accessibilityHint={essential ? hint : undefined}
      style={[lit && styles.glow, { width: size, height: size }]}
    >
      <Svg width={size} height={size} viewBox="0 0 40 40">
        <Path
          d={STAR_PATH}
          fill={lit ? GOLD.base : off.fill}
          stroke={current ? palette.accent : lit ? GOLD.deep : off.stroke}
          strokeWidth={current ? 2.6 : 1.2}
          strokeLinejoin="round"
        />
        <G transform="translate(10 10) scale(0.8333)">
          <Path
            d={iconPath(icon, kind)}
            fill="none"
            stroke={lit ? GOLD.ink : off.ink}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </G>
      </Svg>
      {essential ? (
        <View pointerEvents="none" style={[styles.gem, { top: -gem * 0.45, left: (size - gem) / 2 }]}>
          <Sapphire size={gem} radiant={lit} sparkleOffset={sparkleOffset} testID={testID ? `${testID}-gem` : undefined} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  glow: {
    shadowColor: GOLD.base,
    shadowOpacity: 0.7,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 3,
    borderRadius: 999,
  },
  gem: { position: 'absolute' },
});
