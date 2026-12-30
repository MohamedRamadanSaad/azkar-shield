/**
 * The recording on its way to the phone (Mohamed, 30 Dec: «يظهر تحميل لما يضغط عليه»): a ring that fills and turns
 * around the button, and how much of it came, written inside. It draws itself alone, not the page.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { zikrVoice } from '../../services/zikrVoice';
import { FONTS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';

const SIZE = 44;
const R = 20;
const ROUND = 2 * Math.PI * R;
/** An arc from the first moment, so the press is seen to work before anything came. */
const LEAST = 0.12;
const got = () => Math.floor(zikrVoice.state().got * 100);

export function ZikrGetting({ color, track, disc, ink }: { readonly color: string; readonly track: string; readonly disc: string; readonly ink: string }) {
  const { f } = useUi();
  const share = useSyncExternalStore(zikrVoice.subscribe, got);
  const still = useReducedMotion();
  const turn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return undefined;
    const loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [still, turn]);
  return (
    <View testID="zikr-getting" style={styles.box}>
      <Animated.View style={[styles.ring, { transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '270deg'] }) }] }]}>
        <Svg width={SIZE} height={SIZE}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={track} strokeWidth={3} />
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke={color}
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={`${ROUND} ${ROUND}`}
            strokeDashoffset={ROUND * (1 - Math.max(LEAST, share / 100))}
          />
        </Svg>
      </Animated.View>
      <View style={[styles.disc, { backgroundColor: disc }]}>
        <Text testID="zikr-got" allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[styles.share, { color: ink }]}>{f.percent(share)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: SIZE, height: SIZE },
  disc: { width: 33, height: 33, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  share: { fontFamily: FONTS.bold, fontSize: 11, lineHeight: 16, textAlign: 'center' },
});
