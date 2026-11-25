/**
 * Our own Kaaba mark: the Kaaba seen from the front, a black block under its
 * kiswa with the gold band of calligraphy across the top and the gold door
 * near its corner. Drawn in a 24×24 box.
 */
import Svg, { G, Path, Rect } from 'react-native-svg';
import { GOLD } from '../theme';

export function KaabaMark({ size = 24, testID }: { size?: number; testID?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" testID={testID}>
      {/* soft base so it reads on any background */}
      <Rect x={1.5} y={2.5} width={21} height={19} rx={3.5} fill="#FFFFFF" opacity={0.85} />
      <Rect x={3} y={4} width={18} height={16} rx={2.2} fill="#151515" />
      {/* hizam: the gold band, with a row of calligraphy-like marks */}
      <Rect x={3} y={7.2} width={18} height={2.6} fill={GOLD.base} />
      <G fill="#151515">
        {[5.2, 7.6, 10, 12.4, 14.8, 17.2].map((x) => (
          <Rect key={x} x={x} y={7.9} width={1.4} height={1.2} rx={0.4} />
        ))}
      </G>
      {/* the door, raised and arched, toward the corner */}
      <Path d="M13.6 20v-6.2a1.9 1.9 0 0 1 3.8 0V20z" fill={GOLD.base} />
      <Path d="M15.5 12.8V20" stroke="#151515" strokeWidth={0.6} />
    </Svg>
  );
}
