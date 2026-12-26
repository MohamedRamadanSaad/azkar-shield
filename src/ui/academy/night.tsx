/** The night sky behind a contest: a crescent, stars and hills, and a lit mosque where no contest is on (Mohamed's board, 26 Dec). */
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';
import { useUi } from '../useUi';
import { styles as k, whole } from './kit';

const star = ([x, y]: readonly [number, number]) => `M${x} ${y - 4}l1.3 2.7 2.7 1.3-2.7 1.3L${x} ${y + 4}l-1.3-2.7-2.7-1.3 2.7-1.3z`;
const STARS = ([[186, 26], [214, 62], [292, 92], [236, 100], [40, 30], [86, 58], [122, 88], [24, 84]] as const).map(star).join('');
const NEAR = ([[12, 12], [20, 62], [76, 68]] as const).map(star).join('');
const CRESCENT = 'M50 8a25 25 0 1 0 17 43 21 21 0 0 1-17-43z';

function Sky({ mosque }: { mosque: boolean }) {
  const { rtl } = useUi();
  return (
    <Svg width="100%" height="100%" viewBox="0 0 306 170" preserveAspectRatio={mosque ? 'xMidYMax slice' : 'none'}>
      <Rect width="306" height="170" fill="#1E3A66" />
      {mosque ? (
        <G transform={rtl ? 'translate(306 0) scale(-1 1)' : undefined}>
          <Path d={CRESCENT} transform="translate(208 12)" fill="#F4D98B" />
          <Path d={STARS} fill="#FFFFFF" opacity={0.55} />
        </G>
      ) : null}
      <Path d="M0 142q40-24 70-8t60-14 70 6 106-14v58H0z" fill="#152B4E" />
      {mosque ? (
        <G fill="#0F2140" transform="translate(98 66)">
          <Path d="M22 104V62q0-32 33-44 33 12 33 44v42z" />
          <Path d="M0 30h12v74H0zM98 30h12v74H98zM-2 30l8-16 8 16zM96 30l8-16 8 16z" />
          <Path d="M44 104V78q0-11 11-15 11 4 11 15v26z" fill="#F4D98B" />
        </G>
      ) : null}
    </Svg>
  );
}

/** The words of a card, and the crescent beside them: it has its own room, so no name runs over it. */
export function UnderMoon({ children }: { children: ReactNode }) {
  const { rtl } = useUi();
  return (
    <View style={l.line}>
      <View style={[k.words, l.words]}>{children}</View>
      <Svg width={76} height={76} viewBox="0 0 84 76">
        <G transform={rtl ? 'translate(84 0) scale(-1 1)' : undefined}>
          <Path d={CRESCENT} fill="#F4D98B" />
          <Path d={NEAR} fill="#FFFFFF" opacity={0.55} />
        </G>
      </Svg>
    </View>
  );
}

export function Night({ children, mosque = false, testID }: { children?: ReactNode; mosque?: boolean; testID?: string }) {
  return (
    <View testID={testID} style={[l.card, mosque && l.tall]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}><Sky mosque={mosque} /></View>
      {children}
    </View>
  );
}

/** «١٢ يومًا، على البداية», side by side. */
export function Boxes({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <View style={l.boxes}>
      {items.map(([n, text]) => (
        <View key={text} style={l.box}>
          <Text style={[k.onColor, l.center]}>{whole(n)}</Text>
          <Text style={[k.onColorSub, l.center]}>{whole(text)}</Text>
        </View>
      ))}
    </View>
  );
}

const l = StyleSheet.create({
  card: { borderRadius: 24, overflow: 'hidden', backgroundColor: '#1E3A66', padding: 16, gap: 8 },
  tall: { aspectRatio: 306 / 170, padding: 0 },
  line: { flexDirection: 'row', gap: 8 },
  words: { gap: 6 },
  boxes: { flexDirection: 'row', gap: 8, marginTop: 6 },
  box: { flex: 1, minWidth: 0, borderRadius: 16, backgroundColor: 'rgba(15,33,64,0.72)', paddingVertical: 10, paddingHorizontal: 6 },
  center: { alignSelf: 'center', textAlign: 'center' },
});
