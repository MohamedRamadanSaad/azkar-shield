/**
 * The app's background, design أ «زخرفة هندسية» (Mohamed's pick on the board, 16 Dec): linked
 * eight-pointed stars, very faint, at the top of the screen, fading out under the cards so they
 * never disturb the text. Pale gold by day, blue-grey by night. Still: no motion. Drawn in code,
 * so the app grows by nothing.
 */
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

/** An eight-pointed star (sixteen corners) around (x, y). */
export function star8(x: number, y: number, r: number): string {
  let p = '';
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const rr = i % 2 ? r * 0.62 : r;
    p += `${i ? 'L' : 'M'}${(x + rr * Math.sin(a)).toFixed(1)} ${(y - rr * Math.cos(a)).toFixed(1)} `;
  }
  return `${p}Z`;
}

const TILE = 64;
const CENTRE = star8(32, 32, 14);
const CORNERS = [star8(0, 0, 7), star8(64, 0, 7), star8(0, 64, 7), star8(64, 64, 7)].join(' ');
const LINKS = 'M0 32 L18 32 M46 32 L64 32 M32 0 L32 18 M32 46 L32 64';

export function AppBackground({ dark, bg, height }: { dark: boolean; bg: string; height: number }) {
  const line = dark ? '#3B4A5E' : '#C9B98E';
  return (
    <View testID="app-background" pointerEvents="none" style={[styles.layer, { height }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="bgStars" width={TILE} height={TILE} patternUnits="userSpaceOnUse">
            <Path d={CENTRE} fill="none" stroke={line} strokeWidth={1} />
            <Path d={LINKS} stroke={line} strokeWidth={1} />
            {dark ? null : <Path d={CORNERS} fill="none" stroke={line} strokeWidth={1} />}
          </Pattern>
          <LinearGradient id="bgFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={bg} stopOpacity={0} />
            <Stop offset="0.45" stopColor={bg} stopOpacity={0.35} />
            <Stop offset="0.8" stopColor={bg} stopOpacity={0.85} />
            <Stop offset="1" stopColor={bg} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#bgStars)" opacity={dark ? 0.55 : 0.38} />
        <Rect width="100%" height="100%" fill="url(#bgFade)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0, right: 0 },
});
