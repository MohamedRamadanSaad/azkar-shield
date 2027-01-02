/**
 * Amber flash laid over a piece of the screen while the azkar time runs out:
 * 'wash' tints a row softly, 'ring' outlines a card. It never takes touches.
 */
import { Animated, StyleSheet } from 'react-native';
import type { Moving } from '../cycle';
import { AMBER } from './AzkarAlertBanner';

export function FlashGlow({ breath, variant, radius, testID }: { breath: Moving; variant: 'wash' | 'ring'; radius: number; testID?: string }) {
  const opacity = breath.interpolate({ inputRange: [0, 1], outputRange: variant === 'wash' ? [0.08, 0.3] : [0.25, 1] });
  return (
    <Animated.View
      testID={testID}
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { borderRadius: radius, opacity },
        variant === 'wash' ? { backgroundColor: AMBER.glow } : { borderWidth: 2, borderColor: AMBER.glow },
      ]}
    />
  );
}
