/** A clip's own wave (board «clips», design ب): what has been heard of it is coloured, and a touch goes to any moment of it. */
import { memo, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { CLIP_PLAYER_TEXT } from '../../i18n/clipPlayer';
import { minSec } from '../../i18n/format';
import { clipPlaces } from '../../services/clipPlaces';
import { clipPlayer } from '../../services/clipPlayer';
import { FONTS } from '../theme';
import { useUi } from '../useUi';

const HEIGHT = 44;
/** One not measured yet: a plain low line, not a made-up wave. */
const PLAIN = '1'.repeat(64);

/** The bars as one line, for a room this wide. */
export function wavePath(wave: string, width: number): string {
  const step = width / wave.length;
  return [...wave]
    .map((x, i) => {
      const half = Math.max(0.5, (parseInt(x, 16) / 15) * (HEIGHT / 2 - 3));
      return `M${((i + 0.5) * step).toFixed(1)} ${(HEIGHT / 2 - half).toFixed(1)}v${(half * 2).toFixed(1)}`;
    })
    .join('');
}
const Bars = memo(function Bars({ d, width, color }: { d: string; width: number; color: string }) {
  return (
    <Svg width={width} height={HEIGHT}>
      <Path d={d} stroke={color} strokeWidth={Math.min(4, (width / 64) * 0.6)} strokeLinecap="round" fill="none" />
    </Svg>
  );
});

interface Props {
  readonly id: string;
  readonly name: string;
  readonly secs: number;
  readonly wave: string | undefined;
  /** To this place of it, 0 to 1. */
  readonly onSeek: (to: number) => void;
  /** What stands beside its length, under the wave. */
  readonly children: ReactNode;
  /** What stays on the line of its length, however narrow the card is: the heart, and sending it to others. */
  readonly heart: ReactNode;
}

/** Its place in the clip, in whole seconds: heard now, or where he stopped in it; -1 when neither, so the other cards are not drawn again. */
const placeOf = (id: string) => () => {
  const s = clipPlayer.state();
  return s.track?.id === id ? Math.floor(s.at) : clipPlaces.of(id) || -1;
};
const subscribe = (fn: () => void) => {
  const off = [clipPlayer.subscribe(fn), clipPlaces.subscribe(fn)];
  return () => off.forEach((x) => x());
};
const lengthOf = (id: string, secs: number) => () => {
  const s = clipPlayer.state();
  return s.track?.id === id && s.length > 0 ? s.length : secs;
};

export function ClipWave({ id, name, secs, wave = PLAIN, onSeek, heart, children }: Props) {
  const { f, lang, tokens: c } = useUi();
  const w = CLIP_PLAYER_TEXT[lang];
  const at = useSyncExternalStore(subscribe, placeOf(id));
  const length = useSyncExternalStore(clipPlayer.subscribe, lengthOf(id, secs));
  const [width, setWidth] = useState(0);
  /** Where the finger is, 0 to 1, while it is held. */
  const [held, setHeld] = useState<number | null>(null);
  const d = useMemo(() => (width ? wavePath(wave, width) : ''), [wave, width]);
  const part = held ?? (at >= 0 && length > 0 ? Math.min(1, at / length) : 0);
  const under = (e: GestureResponderEvent) => (width ? Math.max(0, Math.min(1, e.nativeEvent.locationX / width)) : 0);
  const heard = at >= 0 || held !== null;
  const time = (x: number) => minSec(x, f.num);
  return (
    <>
      <View
        testID={`clip-wave-${id}`}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`${w.place} ${name}`}
        accessibilityValue={{ text: w.at(time(part * length), time(length)) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => length > 0 && onSeek(Math.max(0, Math.min(1, part + (e.nativeEvent.actionName === 'increment' ? 10 : -10) / length)))}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => setHeld(under(e))}
        onResponderMove={(e) => setHeld(under(e))}
        onResponderRelease={(e) => {
          onSeek(under(e));
          setHeld(null);
        }}
        // The page was scrolled from here: nothing moves in the clip.
        onResponderTerminate={() => setHeld(null)}
        style={styles.wave}
      >
        {/* Nothing in it takes the finger, so the place is measured from the wave itself. */}
        <View pointerEvents="none" style={styles.bars}>
          {d ? <Bars d={d} width={width} color={`${c.muted}80`} /> : null}
          {d && part > 0 ? (
            <View testID={`clip-heard-${id}`} style={[styles.heard, { width: part * width }]}>
              <Bars d={d} width={width} color={c.accent} />
            </View>
          ) : null}
        </View>
      </View>
      <View style={styles.meta}>
        <View style={styles.first}>
          <Text testID={`clip-time-${id}`} style={[styles.time, { color: c.muted }]}>{heard ? w.at(time(part * length), time(length)) : length ? time(length) : ''}</Text>
          {heart}
        </View>
        <View style={styles.beside}>{children}</View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  wave: { direction: 'ltr', height: HEIGHT, marginHorizontal: 12, marginTop: 8 },
  bars: StyleSheet.absoluteFill,
  heard: { position: 'absolute', left: 0, top: 0, height: HEIGHT, overflow: 'hidden' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingStart: 14, paddingEnd: 6, paddingBottom: 4 },
  first: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  beside: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  time: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 21 },
});
