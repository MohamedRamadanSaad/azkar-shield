/**
 * «استمع» beside the dhikr's name (Mohamed, 28 Dec, design أ): a small round button whose ring fills as
 * the dhikr is read. It holds its own state, so the card is not drawn again while it plays.
 */
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { pauseZikr, playZikr, SILENT, stopZikr } from '../../services/zikrVoice';
import type { Palette } from '../theme';
import { useUi } from '../useUi';
import { Icon } from './Icon';

const SIZE = 44;
const R = 20;
const ROUND = 2 * Math.PI * R;

/** Give it the dhikr as its `key`: another dhikr is another button. */
export function ZikrListen({ source, palette }: { readonly source: number; readonly palette: Palette }) {
  const { t } = useUi();
  const [v, setV] = useState(SILENT);
  const [open, setOpen] = useState(false);
  // Another dhikr on the card, or the page left: the voice stops with it.
  useEffect(() => stopZikr, []);
  const press = () => {
    if (open) {
      pauseZikr(v.playing);
      return;
    }
    setOpen(true);
    void playZikr(source, (s) => {
      setV(s);
      if (s === SILENT) setOpen(false);
    });
  };
  return (
    <Pressable
      testID="zikr-listen"
      accessibilityRole="button"
      accessibilityLabel={v.playing ? t.azkar.listenStop : t.azkar.listen}
      onPress={press}
      style={({ pressed }) => [styles.box, pressed && styles.pressed]}
    >
      <Svg width={SIZE} height={SIZE} style={styles.ring}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={palette.track} strokeWidth={3} />
        <Circle
          testID="zikr-listen-ring"
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          fill="none"
          stroke={palette.accent}
          strokeWidth={3}
          strokeLinecap="round"
          strokeOpacity={v.read > 0 ? 1 : 0}
          strokeDasharray={`${ROUND} ${ROUND}`}
          strokeDashoffset={ROUND * (1 - v.read)}
        />
      </Svg>
      <View style={[styles.disc, { backgroundColor: palette.accent }]}>
        <Icon name={v.playing ? 'pause' : 'play'} size={15} color={palette.onAccent} fill={palette.onAccent} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  // From the top of the circle, the way a clock goes.
  ring: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
  disc: { width: 33, height: 33, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
