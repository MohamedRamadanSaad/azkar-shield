/**
 * The azkar header's title as a small two-page switch: one capsule with the
 * sun at its right end and the moon at its left, and the open list's name
 * between them. Dragging it to the right brings the morning azkar, to the left
 * the evening azkar; the name follows the finger and the new one slides in.
 * A tap on either end switches too, so it works without the gesture.
 */
import { useEffect, useRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import type { SessionKind } from '../../domain/types';
import { FONTS, MIN_TOUCH, type Palette } from '../theme';
import { Icon } from './Icon';

interface Props {
  kind: SessionKind;
  onChange: (kind: SessionKind) => void;
  palette: Palette;
  labels: { m: string; e: string };
  /** The layout runs right to left (Arabic): flex rows then start on the right. */
  rtl: boolean;
  /** Narrow phones: smaller ends, so the name keeps its room. */
  compact?: boolean;
  testID?: string;
}

/** Drag that commits a switch, in px. */
export const SWITCH_MIN = 36;
/** How far the name moves while dragging, as a share of the finger. */
const FOLLOW = 0.5;

/** Which list a released drag picks: right is the morning, left the evening (on screen, in every language). */
export function switchFor(dx: number): SessionKind | null {
  if (dx >= SWITCH_MIN) return 'm';
  if (dx <= -SWITCH_MIN) return 'e';
  return null;
}

export function SessionSwitcher({ kind, onChange, palette, labels, rtl, compact = false, testID = 'session-switch' }: Props) {
  const x = useRef(new Animated.Value(0)).current;
  const latest = useRef({ kind, onChange });
  latest.current = { kind, onChange };

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // The new name comes in from the side it was pulled from.
    x.setValue(kind === 'm' ? -40 : 40);
    Animated.spring(x, { toValue: 0, useNativeDriver: true, speed: 18, bounciness: 4 }).start();
  }, [kind, x]);

  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_e, g) => x.setValue(g.dx * FOLLOW),
      onPanResponderRelease: (_e, g) => {
        const pick = switchFor(g.dx);
        if (pick && pick !== latest.current.kind) latest.current.onChange(pick);
        else Animated.spring(x, { toValue: 0, useNativeDriver: true, speed: 18, bounciness: 4 }).start();
      },
      onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
    }),
  ).current;

  const end = (k: SessionKind) => {
    const on = kind === k;
    return (
      <Pressable
        key={k}
        testID={`kind-${k}`}
        accessibilityRole="tab"
        accessibilityLabel={labels[k]}
        accessibilityState={{ selected: on }}
        onPress={() => !on && onChange(k)}
        hitSlop={compact ? 4 : 0}
        style={[styles.end, compact && styles.endCompact, on && { backgroundColor: palette.accent }]}
      >
        <Icon name={k === 'm' ? 'sun' : 'moon'} size={18} color={on ? palette.onAccent : palette.muted} />
      </Pressable>
    );
  };

  // Sun on the right, moon on the left, whatever the language.
  const ends = rtl ? [end('m'), end('e')] : [end('e'), end('m')];
  return (
    <View testID={testID} accessibilityRole="tablist" {...responder.panHandlers} style={[styles.capsule, { backgroundColor: palette.chip }]}>
      {ends[0]}
      <View style={styles.middle}>
        <Animated.Text
          testID="azkar-title"
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={[styles.title, { color: palette.ink, transform: [{ translateX: x }], opacity: x.interpolate({ inputRange: [-60, 0, 60], outputRange: [0.35, 1, 0.35], extrapolate: 'clamp' }) }]}
        >
          {labels[kind]}
        </Animated.Text>
        {/* Two dots say there is a second page; the lit one is where you are. */}
        <View style={styles.dots}>
          {(rtl ? (['m', 'e'] as const) : (['e', 'm'] as const)).map((k) => (
            <View key={k} style={[styles.dot, { backgroundColor: kind === k ? palette.chipInk : palette.track, width: kind === k ? 14 : 6 }]} />
          ))}
        </View>
      </View>
      {ends[1]}
    </View>
  );
}

const styles = StyleSheet.create({
  capsule: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH + 4, borderRadius: 26, padding: 2, gap: 2, overflow: 'hidden' },
  end: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, alignItems: 'center', justifyContent: 'center' },
  endCompact: { width: 36, height: 36, borderRadius: 18 },
  middle: { flex: 1, minWidth: 0, alignItems: 'center', gap: 3 },
  title: { fontFamily: FONTS.bold, fontSize: 16, textAlign: 'center', alignSelf: 'stretch' },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { height: 5, borderRadius: 3 },
});
