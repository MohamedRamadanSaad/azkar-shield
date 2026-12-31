/**
 * The three ways the dark comes (Mohamed, 31 Dec), each moved by one number from 0 (the page as it was) to 1 (dark),
 * on the phone's own thread: the light withdrawing to where the lamp is, a curtain coming down, a lantern's warm dark.
 * The same piece draws the screen and the small pictures the choice is made from.
 */
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { farthest, type FocusMode } from '../../domain/focus';

const NIGHT = '#03050A';
/** The lit circle is drawn once at this size and only scaled. */
const HOLE = 320;
/** How much of it is clear before it softens into the dark. */
const CLEAR = 0.5;
const FAR = 8000;
/** The circle's last size: there the plain dark has already covered it. */
const LAST = 0.2;

interface Props {
  readonly mode: FocusMode;
  readonly dark: Animated.Value;
  readonly width: number;
  readonly height: number;
  /** Where the light goes back to. */
  readonly x: number;
  readonly y: number;
}

export function FocusDark({ mode, dark, width, height, x, y }: Props) {
  if (mode === 'curtain') {
    const soft = Math.round(height * 0.2);
    return (
      <Animated.View pointerEvents="none" testID="dark-curtain" style={[styles.at, { width, height: height + soft, transform: [{ translateY: dark.interpolate({ inputRange: [0, 1], outputRange: [-(height + soft), 0] }) }] }]}>
        <View style={{ height, backgroundColor: NIGHT }} />
        <Svg width={width} height={soft}>
          <Defs>
            <LinearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={NIGHT} stopOpacity={1} />
              <Stop offset="1" stopColor={NIGHT} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width={width} height={soft} fill="url(#edge)" />
        </Svg>
      </Animated.View>
    );
  }
  if (mode === 'lantern') {
    return (
      <Animated.View pointerEvents="none" testID="dark-lantern" style={[styles.at, { width, height, opacity: dark }]}>
        <Svg width={width} height={height}>
          <Defs>
            <RadialGradient id="warm" gradientUnits="userSpaceOnUse" cx={width / 2} cy={height * 0.42} r={height * 0.62}>
              <Stop offset="0" stopColor="#3B2408" />
              <Stop offset="0.42" stopColor="#170D04" />
              <Stop offset="1" stopColor="#030303" />
            </RadialGradient>
          </Defs>
          <Rect width={width} height={height} fill="url(#warm)" />
        </Svg>
      </Animated.View>
    );
  }
  const whole = farthest(x, y, width, height) / ((HOLE / 2) * CLEAR);
  return (
    <View pointerEvents="none" testID="dark-light" style={[styles.at, styles.cut, { width, height }]}>
      <Animated.View
        style={{
          position: 'absolute', left: x - HOLE / 2, top: y - HOLE / 2, width: HOLE, height: HOLE,
          // It withdraws fast from the edges and slows as it nears the lamp.
          transform: [{ scale: dark.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: [whole, whole * 0.5, whole * 0.18, LAST] }) }],
        }}
      >
        <Svg width={HOLE} height={HOLE}>
          <Defs>
            <RadialGradient id="hole" gradientUnits="userSpaceOnUse" cx={HOLE / 2} cy={HOLE / 2} r={HOLE / 2}>
              <Stop offset={CLEAR} stopColor={NIGHT} stopOpacity={0} />
              <Stop offset="0.98" stopColor={NIGHT} stopOpacity={1} />
            </RadialGradient>
          </Defs>
          <Rect width={HOLE} height={HOLE} fill="url(#hole)" />
        </Svg>
        {/* The dark around the circle, however small it gets; a point over it, so no line of light shows between them. */}
        <View style={[styles.around, { left: -FAR, top: -FAR, width: 2 * FAR + HOLE, height: FAR + 1 }]} />
        <View style={[styles.around, { left: -FAR, top: HOLE - 1, width: 2 * FAR + HOLE, height: FAR }]} />
        <View style={[styles.around, { left: -FAR, top: 0, width: FAR + 1, height: HOLE }]} />
        <View style={[styles.around, { left: HOLE - 1, top: 0, width: FAR, height: HOLE }]} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: NIGHT, opacity: dark.interpolate({ inputRange: [0, 0.78, 1], outputRange: [0, 0, 1] }) }]} />
    </View>
  );
}

/** The spot of light under a finger. */
export function TouchLight({ warm, size }: { warm: boolean; size: number }) {
  const ink = warm ? '#FFC56B' : '#A9C6FF';
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id="touch" gradientUnits="userSpaceOnUse" cx={size / 2} cy={size / 2} r={size / 2}>
          <Stop offset="0" stopColor={ink} stopOpacity={0.68} />
          <Stop offset="0.3" stopColor={ink} stopOpacity={0.5} />
          <Stop offset="0.6" stopColor={ink} stopOpacity={0.22} />
          <Stop offset="1" stopColor={ink} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={size} height={size} fill="url(#touch)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  at: { position: 'absolute', left: 0, top: 0 },
  cut: { overflow: 'hidden' },
  around: { position: 'absolute', backgroundColor: NIGHT },
});
