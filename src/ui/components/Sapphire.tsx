/** Glowing blue sapphire that marks the essential azkar. */
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { GEM_FACETS, GEM_OUTLINE, GEM_RAYS, SAPPHIRE } from '../../data/icons';

interface Props {
  size?: number;
  /** Bright with rays once the zikr is said; softer before. */
  radiant?: boolean;
  idPrefix?: string;
  testID?: string;
}

export function Sapphire({ size = 16, radiant = true, idPrefix = 'gem', testID }: Props) {
  const grad = `${idPrefix}-sapphire`;
  return (
    <View testID={testID} style={[radiant && styles.glow, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Defs>
          <LinearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={SAPPHIRE.light} />
            <Stop offset="0.45" stopColor={SAPPHIRE.base} />
            <Stop offset="1" stopColor={SAPPHIRE.deep} />
          </LinearGradient>
        </Defs>
        {radiant ? <Path d={GEM_RAYS} stroke={SAPPHIRE.glow} strokeWidth={1.4} strokeLinecap="round" /> : null}
        <G opacity={radiant ? 1 : 0.75}>
          <Path d={GEM_OUTLINE} fill={`url(#${grad})`} stroke={SAPPHIRE.light} strokeWidth={1} strokeLinejoin="round" />
          <Path d={GEM_FACETS} fill="none" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={0.8} strokeLinejoin="round" />
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: {
    shadowColor: SAPPHIRE.glow,
    shadowOpacity: 0.95,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
});
