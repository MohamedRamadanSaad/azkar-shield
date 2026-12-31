/**
 * Glowing blue sapphire that marks the essential azkar. Inside a
 * <SparkleProvider> it turns on its axis and flashes a highlight in turn.
 */
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { GEM_FACETS, GEM_OUTLINE, GEM_RAYS, SAPPHIRE } from '../../data/icons';
import { useSparkle } from './Sparkle';

interface Props {
  size?: number;
  /** Bright with rays once the zikr is said; softer before. */
  radiant?: boolean;
  idPrefix?: string;
  testID?: string;
  /** Its full colour, without the rays. */
  solid?: boolean;
  /** Position in the shared sparkle cycle (0–1); omit to keep the gem still. */
  sparkleOffset?: number;
}

export function Sapphire({ size = 16, radiant = true, solid = radiant, idPrefix = 'gem', testID, sparkleOffset }: Props) {
  const sparkle = useSparkle(sparkleOffset ?? 0, sparkleOffset !== undefined);
  const animated = sparkleOffset !== undefined && sparkle;
  const grad = `${idPrefix}-sapphire`;
  const gem = (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <LinearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={SAPPHIRE.light} />
          <Stop offset="0.45" stopColor={SAPPHIRE.base} />
          <Stop offset="1" stopColor={SAPPHIRE.deep} />
        </LinearGradient>
      </Defs>
      {radiant ? <Path d={GEM_RAYS} stroke={SAPPHIRE.glow} strokeWidth={1.4} strokeLinecap="round" /> : null}
      <G opacity={solid ? 1 : 0.75}>
        <Path d={GEM_OUTLINE} fill={`url(#${grad})`} stroke={SAPPHIRE.light} strokeWidth={1} strokeLinejoin="round" />
        <Path d={GEM_FACETS} fill="none" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={0.8} strokeLinejoin="round" />
        <Path d="M7 3h5l-3.5 5.5H3z" fill="#FFFFFF" fillOpacity={0.35} />
      </G>
    </Svg>
  );
  return (
    <View testID={testID} style={[radiant && styles.glow, { width: size, height: size }]}>
      {animated ? (
        <Animated.View style={{ transform: [{ perspective: 200 }, { rotateY: sparkle.spin }] }}>
          {gem}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: sparkle.shine }]}>
            <Svg width={size} height={size} viewBox="0 0 24 24">
              <Path d="M12 2.5l1.1 3.4 3.4 1.1-3.4 1.1L12 11.5l-1.1-3.4L7.5 7l3.4-1.1z" fill="#FFFFFF" />
            </Svg>
          </Animated.View>
        </Animated.View>
      ) : (
        gem
      )}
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
