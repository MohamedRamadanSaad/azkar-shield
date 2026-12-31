/**
 * «استمع» beside the dhikr's name (Mohamed, 28 Dec, design أ): a small round button whose ring fills as
 * the dhikr is read. It holds its own state, so the card is not drawn again while it plays.
 * A recording not on the phone yet shows a download mark; pressed, it comes, then is read (30 Dec).
 */
import { useEffect, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { voiceHere } from '../../services/azkarVoiceFiles';
import { pauseZikr, playZikr, stopZikr, zikrVoice } from '../../services/zikrVoice';
import type { Palette } from '../theme';
import { useUi } from '../useUi';
import { Icon } from './Icon';
import { ZikrGetting } from './ZikrGetting';

const SIZE = 44;
const R = 20;
const ROUND = 2 * Math.PI * R;

/** Give it the dhikr as its `key`: another dhikr is another button. */
export function ZikrListen({ name, palette, onFailed }: { readonly name: string; readonly palette: Palette; readonly onFailed: () => void }) {
  const { t } = useUi();
  const v = useSyncExternalStore(zikrVoice.subscribe, zikrVoice.state);
  // Another dhikr on the card, or the page left: its voice stops with it. The list read on is the page's (AzkarScreen).
  useEffect(
    () => () => {
      const { mode, getting } = zikrVoice.state();
      if (mode === 'one' || getting === 'one') stopZikr();
    },
    [],
  );
  const getting = v.getting === 'one';
  const here = voiceHere(name) !== null;
  const press = () => {
    if (getting) stopZikr();
    else if (v.mode) pauseZikr();
    else void playZikr(name).then((r) => (r === 'failed' ? onFailed() : undefined));
  };
  return (
    <Pressable
      testID="zikr-listen"
      accessibilityRole="button"
      accessibilityLabel={getting ? t.azkar.getting : v.playing ? t.azkar.listenStop : here ? t.azkar.listen : t.azkar.listenGet}
      onPress={press}
      style={({ pressed }) => [styles.box, pressed && styles.pressed]}
    >
      {getting ? (
        <ZikrGetting color={palette.accent} track={palette.track} disc={palette.accent} ink={palette.onAccent} />
      ) : (
        <>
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
        {here || v.mode ? <Icon name={v.playing ? 'pause' : 'play'} size={15} color={palette.onAccent} fill={palette.onAccent} /> : <Icon name="download" size={18} color={palette.onAccent} />}
      </View>
        </>
      )}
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
