/**
 * A floating bubble with a small arrow that points at an anchor inside its
 * container. The caller says where the anchor is (its centre x and the y edge
 * to attach to) and the bubble clamps itself so it never leaves the container.
 * Positions are logical: `anchorX` is measured from the container's start
 * edge (right in Arabic, left in English) and placed with `start`, so the
 * bubble lands on the same day whichever way the layout runs. The arrow lives
 * inside the bubble so it shares the bubble's surface and shadow.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

export type TooltipPlacement = 'below' | 'above';

const ARROW = 8;
const EDGE = 4;

/** Left of a bubble of `width` centred on `anchorX`, kept inside `[EDGE, containerWidth - EDGE]`. */
export function clampBubble(anchorX: number, width: number, containerWidth: number): number {
  const w = Math.min(width, containerWidth - EDGE * 2);
  return Math.max(EDGE, Math.min(containerWidth - EDGE - w, anchorX - w / 2));
}

type Props = {
  /** Centre of the anchor, measured from the container's start edge. */
  anchorX: number;
  /** Y of the anchor edge: the bottom of the anchor for 'below', its top for 'above'. */
  anchorY: number;
  containerWidth: number;
  containerHeight: number;
  placement: TooltipPlacement;
  width?: number;
  background: string;
  border: string;
  onDismiss: () => void;
  testID?: string;
  accessibilityLabel?: string;
  children: ReactNode;
};

export function Tooltip({ anchorX, anchorY, containerWidth, containerHeight, placement, width = 250, background, border, onDismiss, testID, accessibilityLabel, children }: Props) {
  const appear = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    appear.setValue(0);
    Animated.spring(appear, { toValue: 1, useNativeDriver: true, speed: 22, bounciness: 6 }).start();
  }, [anchorX, anchorY, appear]);

  const w = Math.min(width, containerWidth - EDGE * 2);
  const start = clampBubble(anchorX, w, containerWidth);
  const arrowStart = Math.max(16, Math.min(w - 16, anchorX - start)) - ARROW;
  const vertical = placement === 'below' ? { top: anchorY + ARROW } : { bottom: containerHeight - anchorY + ARROW };
  const shift = appear.interpolate({ inputRange: [0, 1], outputRange: [placement === 'below' ? -6 : 6, 0] });

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.wrap, vertical, { start, width: w, opacity: appear, transform: [{ translateY: shift }] }]}
    >
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onDismiss}
        style={[styles.bubble, { backgroundColor: background, borderColor: border }]}
      >
        <View
          testID={testID ? `${testID}-arrow` : undefined}
          style={[
            styles.arrow,
            placement === 'below'
              ? { top: -ARROW, borderBottomColor: background, borderBottomWidth: ARROW }
              : { bottom: -ARROW, borderTopColor: background, borderTopWidth: ARROW },
            { start: arrowStart },
          ]}
        />
        {children}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', zIndex: 20 },
  bubble: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 12,
  },
  arrow: {
    position: 'absolute',
    width: 0,
    height: 0,
    borderLeftWidth: ARROW,
    borderRightWidth: ARROW,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
});
